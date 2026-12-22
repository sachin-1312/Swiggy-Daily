'use server';

import {z} from 'zod';
import {redirect} from 'next/navigation';
import {revalidatePath} from 'next/cache';
import {cookies,headers} from 'next/headers';
import {adminLogin,authorize,logout,sendOtp,verifyOtp,type Role} from '@/lib/auth';
import {query,businessTransaction} from '@/lib/db';
import {audit,buy,changeMeal,changeSubscription,confirmIntent,customizeDraftMeal,independentQuote,makeDraft,makeSingleMeal,reschedule,saveDraft,type Choice} from '@/lib/customer';
import {batchAction,collect,createBatches,lockDue,resolveCase,windowAction} from '@/lib/operations';
import {Problem} from '@/lib/rules';
import {advanceRun,collectRemainingDemo,startRun} from '@/lib/journey';
import {categories,openQuery,replyReview,saveReview,updateQuery} from '@/lib/feedback';

export type Feedback={error?:string;notice?:string;destination?:string;preview?:{action:string;count:number;unchanged:number;refund:number;start:string;end:string};quote?:Awaited<ReturnType<typeof independentQuote>>};
const day=z.iso.date();
const slug=z.string().trim().regex(/^[a-z0-9][a-z0-9-]{0,63}$/);
const id=z.uuid();
function text(f:FormData,key:string,max=240){return z.string().trim().max(max).parse(f.get(key)??'');}
function number(f:FormData,key:string,min:number,max:number){return z.coerce.number().int().min(min).max(max).parse(f.get(key));}
function enumValue<T extends string>(f:FormData,key:string,choices:readonly T[]){const result=text(f,key);if(!choices.includes(result as T))throw new Problem('Invalid selection.',400);return result as T;}
function required(f:FormData,key:string,max=240){return z.string().min(1).parse(text(f,key,max));}
function roleValue(f:FormData):Role {return enumValue(f,'role',['customer','restaurant','admin']);}
export async function checkOrigin(){
  const h=await headers(), origin=h.get('origin');
  if(origin&&origin!==new URL(process.env.APP_BASE_URL??'http://localhost:3000').origin)throw new Problem('This request origin is not permitted.',403);
}
export async function submit(operation:string,_state:Feedback,f:FormData):Promise<Feedback>{
  const result:Feedback={notice:'Saved.'};
  try{
    await checkOrigin();
    switch(operation){
      case 'otp.send': {
        const role=enumValue(f,'role',['customer','restaurant']);
        await sendOtp(role,text(f,'phone',10));
        return {notice:'Verification is ready.'};
      }
      case 'otp.verify': {
        const role=enumValue(f,'role',['customer','restaurant']);
        await verifyOtp(role,text(f,'phone',10),text(f,'code',6));
        if(role==='customer'){
          const customer=await authorize('customer');
          const [saved]=await query('select pickup_node from customer_profiles where user_id=$1',[customer.id]);
          if(saved?.pickup_node)(await cookies()).set('daily_node',saved.pickup_node,{httpOnly:true,sameSite:'lax',secure:process.env.APP_BASE_URL?.startsWith('https:'),path:'/'});
        }
        const next=text(f,'next',240);
        const safeNext=/^(?:\/kitchens(?:\/[a-z0-9-]+){0,2}|\/plans\/[a-z0-9-]+\?node=[a-z0-9-]+)$/.test(next);
        result.destination=role==='customer'?(safeNext?next:'/home'):'/restaurant';break;
      }
      case 'admin.login':
        await adminLogin(text(f,'handle',100).toLowerCase(),z.string().min(1).max(128).parse(f.get('password')));
        result.destination='/admin';break;
      case 'logout':{
        const role=roleValue(f);await logout(role);result.destination=role==='admin'?'/admin':'/login';break;
      }
      case 'account.profile': {
        const customer=await authorize('customer');
        const name=required(f,'name',80), email=text(f,'email',254);
        if(email&&!z.email().safeParse(email).success)throw new Problem('Enter a valid email address.',400);
        await query(`insert into customer_profiles(user_id,display_name,contact_email) values($1,$2,$3)
          on conflict(user_id) do update set display_name=excluded.display_name,contact_email=excluded.contact_email`,[customer.id,name,email]);
        result.notice='Profile saved.';break;
      }
      case 'account.address': {
        const customer=await authorize('customer');
        const address=text(f,'address',200), city=text(f,'city',80), postal=text(f,'postal',6), pickup=text(f,'pickup',64);
        if((address||city||postal)&&(!address||!city||!/^[1-9]\d{5}$/.test(postal)))throw new Problem('Enter an address, city, and six-digit PIN, or clear all three fields.',400);
        if(pickup&&!(await query('select 1 from nodes n join zones z on z.id=n.zone_id where n.id=$1 and n.active and n.permission and z.active',[pickup])).length)throw new Problem('Choose an available pickup point.',400);
        await query(`insert into customer_profiles(user_id,address_line,city,postal_code,pickup_node) values($1,$2,$3,$4,$5)
          on conflict(user_id) do update set address_line=excluded.address_line,city=excluded.city,postal_code=excluded.postal_code,pickup_node=excluded.pickup_node`,[customer.id,address,city,postal,pickup||null]);
        const jar=await cookies();
        if(pickup)jar.set('daily_node',pickup,{httpOnly:true,sameSite:'lax',secure:process.env.APP_BASE_URL?.startsWith('https:'),path:'/'});
        else jar.delete('daily_node');
        result.notice='Saved address updated.';break;
      }
      case 'location': {
        const node=slug.parse(f.get('node'));
        if(!(await query('select 1 from nodes where id=$1',[node])).length)throw new Problem('Pickup point not found.',404);
        (await cookies()).set('daily_node',node,{httpOnly:true,sameSite:'lax',secure:process.env.APP_BASE_URL?.startsWith('https:'),path:'/'});
        result.destination=f.get('destination')==='kitchens'?'/kitchens/'+node:'/plans';break;
      }
      case 'waitlist': {
        const u=await authorize('customer'), node=slug.parse(f.get('node'));
        await query('insert into waitlist values($1,$2) on conflict do nothing',[u.id,node]);
        result.notice='Interest registered. No payment was taken.';break;
      }
      case 'draft.create': {
        const u=await authorize('customer'), draft=await makeDraft(u.id,slug.parse(f.get('node')),text(f,'plan'),number(f,'weeks',1,4));
        result.destination=(f.get('next')==='checkout'?'/checkout/':'/customize/')+draft.id;break;
      }
      case 'coverage.request': {
        const u=await authorize('customer');
        const postal=z.string().regex(/^[1-9]\d{5}$/).parse(f.get('postal'));
        const community=z.string().trim().min(2).max(120).parse(f.get('community'));
        await query('insert into coverage_requests(owner,postal_code,community) values($1,$2,$3) on conflict(owner,postal_code) do update set community=excluded.community',[u.id,postal,community]);
        result.notice='Your community request was saved.';break;
      }
      case 'meal.single': {
        const u=await authorize('customer');
        const draft=await makeSingleMeal(u.id,slug.parse(f.get('node')),slug.parse(f.get('menu')),day.parse(f.get('day')),enumValue(f,'slot',['lunch','dinner']));
        result.destination='/checkout/'+draft;break;
      }
      case 'draft.save': {
        const u=await authorize('customer'), draft=id.parse(f.get('id'));
        const choices:Choice[]=f.getAll('meal').flatMap(entry=>{
          const [d,s,m]=String(entry).split('|');
          if(!m)return [];
          return [{day:day.parse(d),slot:z.enum(['lunch','dinner']).parse(s),menuId:slug.parse(m)}];
        });
        await saveDraft(u.id,draft,number(f,'revision',1,1_000_000),choices);
        if(f.get('next')==='checkout')result.destination='/checkout/'+draft;
        break;
      }
      case 'draft.customize-meal': {
        const u=await authorize('customer');
        await customizeDraftMeal(u.id,id.parse(f.get('id')),number(f,'revision',1,1_000_000),day.parse(f.get('day')),
          enumValue(f,'slot',['lunch','dinner']),enumValue(f,'kind',['partner','independent']),text(f,'item',150),text(f,'restaurant',150));
        result.notice='Meal choice saved.';break;
      }
      case 'checkout': {
        const u=await authorize('customer'), sub=await buy(u.id,id.parse(f.get('id')),text(f,'hash',64),f.get('payment')==='fail');
        const [subscription]=await query<{node_id:string}>('select node_id from subscriptions where id=$1 and owner=$2',[sub,u.id]);
        if(subscription)(await cookies()).set('daily_node',subscription.node_id,{httpOnly:true,sameSite:'lax',secure:process.env.APP_BASE_URL?.startsWith('https:'),path:'/'});
        result.destination='/confirmation/'+sub;break;
      }
      case 'meal': {
        const u=await authorize('customer');
        try{
          await changeMeal(u.id,id.parse(f.get('id')),number(f,'revision',1,1_000_000),enumValue(f,'change',['skip','restore','swap']),text(f,'menu')||undefined);
        }catch(error){
          if(error instanceof Problem&&error.message.includes('cutoff'))await lockDue();
          throw error;
        }
        break;
      }
      case 'subscription': {
        const u=await authorize('customer');
        const start=text(f,'start',10),end=text(f,'end',10);
        if(start)day.parse(start);if(end)day.parse(end);
        const preview=f.get('confirm')!=='yes';
        const info=await changeSubscription(u.id,id.parse(f.get('id')),enumValue(f,'change',['pause','resume','cancel']),start,end,preview);
        if(preview)return {preview:info};
        break;
      }
      case 'meal.reschedule': {
        const u=await authorize('customer');
        await reschedule(u.id,id.parse(f.get('id')),number(f,'revision',1,1_000_000),day.parse(f.get('day')));
        result.notice='Meal reserved for the new pickup date.';
        break;
      }
      case 'intent.quote':{
        const u=await authorize('customer');
        const selections={thali:['Homestyle thali',35000],bowl:['Chana rice bowl',25000]} as const;
        const selected=selections[enumValue(f,'item',['thali','bowl'])];
        const meal=text(f,'meal')||undefined;
        if(meal)id.parse(meal);
        return {quote:await independentQuote(u.id,meal?'':id.parse(f.get('draft')),selected[0],selected[1],meal)};
      }
      case 'intent.confirm':{
        const u=await authorize('customer');
        await confirmIntent(u.id,id.parse(f.get('id')));
        result.notice='Independent order saved.';break;
      }
      case 'restaurant.window': {
        const u=await authorize('restaurant');
        await windowAction(u.id,u.kitchen_id!,slug.parse(f.get('node')),day.parse(f.get('day')),enumValue(f,'slot',['lunch','dinner']),text(f,'change'));
        break;
      }
      case 'run.start': {
        const u=await authorize('restaurant');
        const run=await startRun(u.id,u.kitchen_id!,slug.parse(f.get('node')),day.parse(f.get('day')),enumValue(f,'slot',['lunch','dinner']));
        result.destination='/restaurant/dispatch?run='+run;break;
      }
      case 'run.advance': {
        const step=enumValue(f,'step',['pack','dispatch','arrive']);
        const u=await authorize(step==='arrive'?'admin':'restaurant');
        const counts=Object.fromEntries([...f.keys()].filter(key=>key.startsWith('qty:')).map(key=>[slug.parse(key.slice(4)),number(f,key,0,10000)]));
        await advanceRun(u.id,step==='arrive'?null:u.kitchen_id!,id.parse(f.get('id')),step,counts);
        result.notice={pack:'Manifest verified and packed.',dispatch:'Meal run dispatched.',arrive:'Arrival recorded. Customers can now see their pickup codes.'}[step];break;
      }
      case 'run.collect': {
        const u=await authorize('admin');await collect(u.id,id.parse(f.get('id')),required(f,'code',16),true);result.notice='Pickup recorded.';break;
      }
      case 'run.demo-collect': {
        const u=await authorize('admin');await collectRemainingDemo(u.id,id.parse(f.get('id')),f.get('leave')==='1');result.notice='Pickups recorded.';break;
      }
      case 'query.open': {
        const u=await authorize('customer');await openQuery(u,id.parse(f.get('meal')),enumValue(f,'category',categories),required(f,'detail',500));result.notice='Question sent to the kitchen.';break;
      }
      case 'query.update': {
        const u=await authorize(enumValue(f,'role',['customer','restaurant']));
        const change=enumValue(f,'change',['reply','resolve','reopen']);
        await updateQuery(u,id.parse(f.get('id')),change,change==='reply'?required(f,'body',500):'');break;
      }
      case 'review.save': {
        const u=await authorize('customer');await saveReview(u,id.parse(f.get('meal')),number(f,'rating',1,5),text(f,'comment',500));break;
      }
      case 'review.reply': {
        const u=await authorize('restaurant');await replyReview(u,id.parse(f.get('meal')),required(f,'body',500));break;
      }
      case 'notification.read': {
        const u=await authorize(enumValue(f,'role',['customer','restaurant']));
        const key=f.get('all')==='yes'?null:id.parse(f.get('id'));
        await query('update notifications set read_at=clock_timestamp() where recipient=$1 and read_at is null and ($2::uuid is null or id=$2)',[u.id,key]);break;
      }
      case 'case.report': {
        const role=enumValue(f,'role',['customer','restaurant']), u=await authorize(role);
        const meal=text(f,'meal')?id.parse(f.get('meal')):null;
        await businessTransaction(async c=>{
          if(meal&&!(await query('select 1 from meals where id=$1 and owner=$2',[meal,u.id],c)).length)throw new Problem('Meal not found.',404);
          const [row]=await query('insert into cases(owner,kitchen_id,meal_id,detail) values($1,$2,$3,$4) returning id',[u.id,u.kitchen_id,meal,required(f,'detail',500)],c);
          await audit(c,u.id,'case.report',row.id);
        });
        break;
      }
      case 'admin.lock': {
        const u=await authorize('admin');result.notice=`Committed ${await lockDue(u.id)} due windows.`;break;
      }
      case 'admin.group': {
        const u=await authorize('admin');result.notice=`Created ${await createBatches(u.id,number(f,'capacity',1,100),number(f,'cost',0,100000)*100)} delivery drops.`;break;
      }
      case 'batch.change': {
        const role=enumValue(f,'role',['admin','restaurant']),u=await authorize(role);
        await batchAction(u.id,id.parse(f.get('id')),role==='restaurant'?u.kitchen_id:null,text(f,'change'),text(f,'value'));break;
      }
      case 'batch.collect': {
        const u=await authorize('admin');await collect(u.id,id.parse(f.get('id')),text(f,'code',16));result.notice='Pickup recorded.';break;
      }
      case 'case.resolve': {
        const u=await authorize('admin');await resolveCase(u.id,id.parse(f.get('id')),enumValue(f,'decision',['note','credit','refund']),required(f,'reason',300));break;
      }
      case 'admin.zone': {
        const u=await authorize('admin'),key=slug.parse(f.get('id'));
        await businessTransaction(async c=>{
          await query('insert into zones values($1,$2,$3,$4) on conflict(id) do update set city=excluded.city,name=excluded.name,active=excluded.active',[key,required(f,'city'),required(f,'name'),f.get('active')==='on'],c);
          await audit(c,u.id,'zone.save',key);
        });break;
      }
      case 'admin.node': {
        const u=await authorize('admin'),key=slug.parse(f.get('id'));
        await businessTransaction(async c=>{
          const active=f.get('active')==='on',permission=f.get('permission')==='on';
          if(active&&(!permission||!(await query('select 1 from coverage cv join kitchens k on k.id=cv.kitchen_id where cv.node_id=$1 and k.active',[key],c)).length))throw new Problem('Grant pickup permission and add an active kitchen assignment before activation.');
          const postal=text(f,'postal',6);
          if(postal&&!/^[1-9]\d{5}$/.test(postal))throw new Problem('Enter a valid six-digit PIN code.',400);
          await query(`insert into nodes values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
            on conflict(id) do update set zone_id=excluded.zone_id,name=excluded.name,segment=excluded.segment,active=excluded.active,capacity=excluded.capacity,pickup=excluded.pickup,latitude=excluded.latitude,longitude=excluded.longitude,density=excluded.density,permission=excluded.permission,postal_code=excluded.postal_code`,
          [key,slug.parse(f.get('zone')),required(f,'name'),enumValue(f,'segment',['campus','pg','office']),active,number(f,'capacity',1,10000),required(f,'pickup'),z.coerce.number().min(-90).max(90).parse(f.get('latitude')),z.coerce.number().min(-180).max(180).parse(f.get('longitude')),number(f,'density',1,10000),permission,postal||null],c);
          await audit(c,u.id,'node.save',key,{active,permission});
        });break;
      }
      case 'admin.member': {
        const u=await authorize('admin'),key=id.parse(f.get('id')),status=enumValue(f,'status',['approved','denied','pending']);
        const assignment=text(f,'kitchen',64);
        const kitchen=assignment?slug.parse(assignment):null;
        if(status==='approved'&&!kitchen)throw new Problem('Choose a kitchen before approving this restaurant.',400);
        await businessTransaction(async c=>{
          if(kitchen&&!(await query('select 1 from kitchens where id=$1',[kitchen],c)).length)throw new Problem('Kitchen not found.',404);
          const [m]=await query(`insert into memberships(user_id,kitchen_id,status)
            select id,$2,$3 from users where id=$1 and role='restaurant'
            on conflict(user_id) do update set kitchen_id=excluded.kitchen_id,status=excluded.status
            returning user_id`,[key,kitchen,status],c);
          if(!m)throw new Problem('Restaurant account not found.',404);
          await audit(c,u.id,'membership.'+status,key,{kitchen});
        });
        result.notice=status==='approved'?'Restaurant approved. Kitchen access is now available.':'Restaurant access updated.';
        break;
      }
      case 'admin.kitchen': {
        const u=await authorize('admin'),key=slug.parse(f.get('id'));
        await businessTransaction(async c=>{
          const active=f.get('active')==='on';
          await query('insert into kitchens values($1,$2,$3,$4,$5) on conflict(id) do update set name=excluded.name,active=excluded.active,lead=excluded.lead,payout=excluded.payout',[key,required(f,'name'),active,number(f,'lead',1,720),number(f,'payout',0,100000)*100],c);
          if(!active)await query(`insert into cases(owner,kitchen_id,meal_id,detail)
            select owner,kitchen_id,id,'Kitchen unavailable. Review this upcoming meal.' from meals m where kitchen_id=$1 and status in ('scheduled','locked','preparing','packed')
            and not exists(select 1 from cases x where x.meal_id=m.id and x.status='open')`,[key],c);
          await audit(c,u.id,'kitchen.save',key,{active});
        });break;
      }
      case 'admin.coverage': {
        const u=await authorize('admin'), kitchen=slug.parse(f.get('kitchen')),node=slug.parse(f.get('node'));
        await businessTransaction(async c=>{
          const capacity=number(f,'capacity',1,10000);
          const [reserved]=await query(`select 1 from meals where kitchen_id=$1 and node_id=$2 and cutoff>clock_timestamp()
            and status='scheduled' group by day,slot having count(*)>$3 limit 1`,[kitchen,node,capacity],c);
          if(reserved)throw new Problem('This capacity would fall below existing scheduled demand.');
          await query('insert into coverage values($1,$2,$3) on conflict(kitchen_id,node_id) do update set capacity=excluded.capacity',[kitchen,node,capacity],c);
          await audit(c,u.id,'coverage.save',kitchen+'/'+node,{capacity});
        });break;
      }
      case 'admin.menu': {
        const u=await authorize('admin'),key=slug.parse(f.get('id')),kitchen=slug.parse(f.get('kitchen'));
        await businessTransaction(async c=>{
          await query('insert into menu values($1,$2,$3,$4,$5,$6) on conflict(id) do update set name=excluded.name,description=excluded.description,upgrade=excluded.upgrade,active=excluded.active',[key,kitchen,required(f,'name'),required(f,'description'),number(f,'upgrade',0,100000)*100,f.get('active')==='on'],c);
          await audit(c,u.id,'menu.save',key);
        });break;
      }
      case 'admin.plan': {
        const u=await authorize('admin'),key=slug.parse(f.get('id')),node=slug.parse(f.get('node'));
        const rotation=z.array(slug).length(7).parse(f.getAll('rotation'));
        await businessTransaction(async c=>{
          const [existing]=await query('select node_id from plans where id=$1',[key],c);
          if(existing&&existing.node_id!==node)throw new Problem('A published plan cannot move pickup points.');
          const [valid]=await query(`select count(distinct m.id)::int count from menu m join kitchens k on k.id=m.kitchen_id
             join coverage cv on cv.kitchen_id=k.id where cv.node_id=$1 and k.active and m.active and m.upgrade=0 and m.id=any($2)`,[node,rotation],c);
          if(valid.count!==new Set(rotation).size)throw new Problem('Every rotation entry must be an included dish from an eligible kitchen.');
          await query('insert into plans values($1,$2,$3,$4,$5) on conflict(id) do update set name=excluded.name,description=excluded.description,active=excluded.active',[key,node,required(f,'name'),required(f,'description'),f.get('active')==='on'],c);
          await query(`insert into versions(plan_id,version,price,weeks,dinner,rotation)
             select $1,coalesce(max(version),0)+1,$2,$3,$4,$5 from versions where plan_id=$1`,
            [key,number(f,'price',0,100000)*100,enumValue(f,'weeks',['1','4']),f.get('dinner')==='on',rotation],c);
          await audit(c,u.id,'plan.publish',key);
        });break;
      }
      default: throw new Problem('Unknown action.',400);
    }
  }catch(error){
    if(error instanceof Problem)return {error:error.message};
    if(error instanceof z.ZodError)return {error:'Check the required fields and try again.'};
    if(typeof error==='object'&&error&&'code' in error&&error.code==='23505')return {error:'This operation conflicts with an existing record.'};
    return {error:'The request could not be completed. Check the form and try again.'};
  }
  revalidatePath('/','layout');
  if(result.destination)redirect(result.destination);
  return result;
}

