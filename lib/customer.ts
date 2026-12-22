import {createHash} from 'node:crypto';
import type {PoolClient} from 'pg';
import {query,businessTransaction} from './db';
import {allocate,compare,cutoffFor,dateInIndia,datePlus,isEditable,Problem} from './rules';
import {demoDelivery,demoDishes,demoPlatformFee,demoRestaurants} from './demo-food';

export type Slot='lunch'|'dinner';
export type Choice={day:string;slot:Slot;menuId:string};
type Replacement={day:string;slot:Slot;name:string;restaurant:string;food:number;delivery:number;platform:number};
type Draft={id:string;owner:string;node_id:string;version_id:string|null;weeks:number;meals:Choice[];replacements:Replacement[];revision:number;quote_hash:string|null;quoted_at:Date|null;schedule_start:string;single_meal:boolean};
type Menu={id:string;name:string;kitchen_id:string;kitchen:string;lead:number;upgrade:number;capacity:number;node_capacity:number};
export type QuoteMeal=Choice & Menu & {allowance:number;cutoff:Date;replacement?:Replacement};
const byId=(rows:Menu[],id:string)=>rows.find(row=>row.id===id);
const assertId=(id:string)=>{if(!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id))throw new Problem('Record not found.',404);};
export {assertId};
export const locations=()=>query('select n.*,z.city,z.name zone,z.active zone_active from nodes n join zones z on z.id=n.zone_id order by n.segment,n.name');
export const catalogue=(node:string)=>query(`select p.*,v.price,v.version,v.weeks,v.dinner,v.rotation,v.id version_id
 from plans p join nodes n on n.id=p.node_id join zones z on z.id=n.zone_id
 join lateral (select * from versions where plan_id=p.id order by version desc limit 1) v on true
 where p.node_id=$1 and p.active and n.active and n.permission and z.active order by v.price`,[node]);
export const eligibleMenu=(node:string,c?:PoolClient)=>query<Menu>(`select m.id,m.name,m.kitchen_id,k.name kitchen,k.lead,m.upgrade,p.capacity,n.capacity node_capacity
 from menu m join kitchens k on k.id=m.kitchen_id join coverage p on p.kitchen_id=k.id
 join nodes n on n.id=p.node_id join zones z on z.id=n.zone_id
 where p.node_id=$1 and m.active and k.active and n.active and n.permission and z.active order by k.name,m.name`,[node],c);
export async function ownedDraft(owner:string,id:string,c?:PoolClient) {
  assertId(id);
  const [draft]=await query<Draft>('select *,schedule_start::text schedule_start from drafts where id=$1 and owner=$2',[id,owner],c);
  if(!draft) throw new Problem('Draft not found.',404);
  return draft;
}
export function nextScheduleStart(now:Date) {
  const tomorrow=datePlus(dateInIndia(now),1);
  const weekDay=new Date(tomorrow+'T00:00Z').getUTCDay();
  return datePlus(tomorrow,(8-weekDay)%7);
}
export async function makeSingleMeal(owner:string,node:string,menuId:string,day:string,slot:Slot) {
  return businessTransaction(async c=>{
    const item=byId(await eligibleMenu(node,c),menuId);
    if(!item)throw new Problem('This dish is unavailable at the selected pickup point.');
    const [{now}]=await query<{now:Date}>('select clock_timestamp() now',[],c);
    const today=dateInIndia(now);
    if(day<today||day>datePlus(today,7)||!isEditable(now,cutoffFor(day,slot,item.lead)))throw new Problem('Choose a pickup in the next seven days before its kitchen cutoff.');
    await checkCapacity(c,node,{...item,day,slot,menuId,allowance:12900,cutoff:cutoffFor(day,slot,item.lead)},owner);
    const [draft]=await query<{id:string}>(
      'insert into drafts(owner,node_id,weeks,meals,schedule_start,single_meal) values($1,$2,1,$3,$4,true) returning id',
      [owner,node,JSON.stringify([{day,slot,menuId}]),day],c);
    return draft.id;
  });
}
export async function makeDraft(owner:string,node:string,planId:string,weeks:number) {
  return businessTransaction(async c=>{
    const menus=await eligibleMenu(node,c);
    if(!menus.length) throw new Problem('This pickup point is currently unavailable.');
    const [plan]=planId?await query(`select v.* from versions v join plans p on p.id=v.plan_id where p.id=$1 and p.node_id=$2 and p.active order by v.version desc limit 1`,[planId,node],c):[];
    if(planId&&!plan) throw new Problem('This plan is unavailable at your pickup point.');
    const length=Number(plan?.weeks??weeks);
    if(length!==1&&length!==4)throw new Problem('Choose one or four weeks.',400);
    const [clock]=await query('select clock_timestamp() now',[],c);
    const starts=nextScheduleStart(clock.now);
    const meals:Choice[]=[];
    for(let i=0;i<length*7;i++) {
      if(i%7>=5) continue;
      const menuId=plan?plan.rotation[i%7]:menus[0].id;
      for(const slot of (plan?.dinner?['lunch','dinner']:['lunch']) as Slot[]) meals.push({day:datePlus(starts,i),slot,menuId});
    }
    const [draft]=await query<Draft>('insert into drafts(owner,node_id,version_id,weeks,meals,schedule_start) values($1,$2,$3,$4,$5,$6) returning *,schedule_start::text schedule_start',[owner,node,plan?.id??null,length,JSON.stringify(meals),starts],c);
    return draft;
  });
}
export async function saveDraft(owner:string,id:string,revision:number,choices:Choice[]) {
  return businessTransaction(async c=>{
    const draft=await ownedDraft(owner,id,c);
    if(draft.single_meal)throw new Problem('Choose a new single meal from the kitchen menu to make changes.');
    if(draft.revision!==revision) throw new Problem('The draft changed. Refresh before saving again.');
    if((await query('select 1 from subscriptions where draft_id=$1',[id],c)).length) throw new Problem('This draft was already purchased.');
    if(choices.length<1||choices.length>draft.weeks*14)throw new Problem('Select at least one meal and at most two per day.');
    const menus=await eligibleMenu(draft.node_id,c);
    const first=draft.schedule_start??draft.meals[0]?.day;
    const allowed=new Set(draft.meals.map(m=>m.day+':'+m.slot));
    if(new Set(choices.map(m=>m.day+':'+m.slot)).size!==choices.length ||
       choices.some(m=>m.day<first||m.day>=datePlus(first,draft.weeks*7)||!byId(menus,m.menuId)||(draft.version_id&&!allowed.has(m.day+':'+m.slot)))) {
      throw new Problem('Choose eligible meals and distinct pickup slots within your plan.');
    }
    if(draft.version_id && choices.length!==draft.meals.length) throw new Problem('A curated plan keeps its published meal count.');
    const replacements=draft.replacements.filter(r=>choices.some(m=>m.day===r.day&&m.slot===r.slot&&draft.meals.some(old=>old.day===m.day&&old.slot===m.slot&&old.menuId===m.menuId)));
    await query('update drafts set meals=$2,replacements=$3,revision=revision+1,quote_hash=null,quoted_at=null where id=$1',[id,JSON.stringify(choices),JSON.stringify(replacements)],c);
  });
}
export async function customizeDraftMeal(owner:string,id:string,revision:number,day:string,slot:Slot,kind:'partner'|'independent',value:string,restaurantId:string){
  return businessTransaction(async c=>{
    const draft=await ownedDraft(owner,id,c);
    if(!draft.version_id||draft.single_meal)throw new Problem('Choose a meal in a curated plan.');
    const meal=draft.meals.find(m=>m.day===day&&m.slot===slot);
    if(!meal||draft.revision!==revision)throw new Problem('This draft changed. Refresh before saving.');
    if((await query('select 1 from subscriptions where draft_id=$1',[id],c)).length)throw new Problem('This draft was already purchased.');
    const replacements=draft.replacements.filter(r=>r.day!==day||r.slot!==slot);
    if(kind==='partner'){
      if(!byId(await eligibleMenu(draft.node_id,c),value))throw new Problem('This dish is unavailable at the pickup point.');
      meal.menuId=value;
    }else{
      const dish=demoDishes(restaurantId).find(item=>item.id===value);
      const restaurant=demoRestaurants.find(item=>item.id===restaurantId);
      if(!dish||!restaurant)throw new Problem('Choose a dish from the preview menu.');
      replacements.push({day,slot,name:dish.name,restaurant:restaurant.name,food:dish.price,delivery:demoDelivery,platform:demoPlatformFee});
    }
    await query('update drafts set meals=$2,replacements=$3,revision=revision+1,quote_hash=null,quoted_at=null where id=$1',[id,JSON.stringify(draft.meals),JSON.stringify(replacements)],c);
  });
}
async function checkCapacity(c:PoolClient, node:string, meal:QuoteMeal, owner:string, exclude?:string) {
  const [row]=await query(`select count(*) filter(where kitchen_id=$4 and node_id=$1)::int kitchen_count,
    count(*) filter(where node_id=$1)::int node_count,count(*) filter(where owner=$5)::int own
    from meals where day=$2 and slot=$3 and status in ('scheduled','locked','preparing','packed','dispatched','ready','collected')
    and ($6::uuid is null or id<>$6)`,[node,meal.day,meal.slot,meal.kitchen_id,owner,exclude??null],c);
  const [lock]=await query('select 1 from locks where node_id=$1 and day=$2 and slot=$3 and kitchen_id=$4',[node,meal.day,meal.slot,meal.kitchen_id],c);
  if(lock||row.kitchen_count>=meal.capacity||row.node_count>=meal.node_capacity) throw new Problem('That pickup window is locked or at capacity. Choose another meal or contact support.');
  if(row.own) throw new Problem('You already have '+meal.slot+' booked for '+meal.day+'. Check your existing orders before trying again.');
}
async function calculate(draft:Draft,c:PoolClient) {
  const menus=await eligibleMenu(draft.node_id,c);
  const [version]=draft.version_id?await query(`select v.*,p.active,(select max(version) from versions where plan_id=p.id) latest
    from versions v join plans p on p.id=v.plan_id where v.id=$1`,[draft.version_id],c):[];
  if(draft.version_id && (!version?.active || version.version!==version.latest))throw new Problem('The plan price or terms changed. Start a draft from the current plan.');
  const base=Number(version?.price??draft.meals.length*12900);
  const allowances=allocate(base,draft.meals.length);
  const [clock]=await query('select clock_timestamp() now',[],c);
  const meals=draft.meals.map((choice,i):QuoteMeal=>{
    const item=byId(menus,choice.menuId);
    if(!item) throw new Problem('A selected kitchen or dish is unavailable.');
    const cutoff=cutoffFor(choice.day,choice.slot,item.lead);
    if(!isEditable(clock.now,cutoff))throw new Problem('A meal cutoff has passed. Start a new draft.');
    const replacement=draft.replacements.find(r=>r.day===choice.day&&r.slot===choice.slot);
    return {...item,...choice,allowance:allowances[i],cutoff,replacement};
  });
  const extras=meals.reduce((total,m)=>total+(m.replacement?0:m.upgrade),0);
  const independent=meals.reduce((t,m)=>{
    const r=m.replacement;
    return r?{food:t.food+r.food,credit:t.credit+Math.min(r.food,m.allowance),platform:t.platform+r.platform,delivery:t.delivery+r.delivery}:t;
  },{food:0,credit:0,platform:0,delivery:0});
  const hash=createHash('sha256').update(JSON.stringify([draft.revision,base,meals])).digest('hex');
  return {meals,base,extras,independent,total:base+extras+independent.food-independent.credit+independent.platform+independent.delivery,hash,now:clock.now as Date,draft};
}
export async function quoteDraft(owner:string,id:string) {
  return businessTransaction(async c=>{
    const draft=await ownedDraft(owner,id,c), quote=await calculate(draft,c);
    const [row]=await query('update drafts set quote_hash=$2,quoted_at=clock_timestamp() where id=$1 returning quoted_at',[id,quote.hash],c);
    return {...quote,expires:new Date(row.quoted_at.getTime()+15*60_000)};
  });
}
export async function buy(owner:string,id:string,hash:string,simulateFailure:boolean) {
  return businessTransaction(async c=>{
    const draft=await ownedDraft(owner,id,c);
    const [existing]=await query('select id from subscriptions where draft_id=$1',[id],c);
    if(existing) return existing.id as string;
    const q=await calculate(draft,c);
    if(!draft.quoted_at||draft.quoted_at.getTime()+15*60_000<=q.now.getTime()||q.hash!==hash||q.hash!==draft.quote_hash)throw new Problem('Quote expired or changed. Review your checkout again.');
    if(simulateFailure) throw new Problem('Checkout could not be completed. Please try again.');
    for(const meal of q.meals)if(!meal.replacement)await checkCapacity(c,draft.node_id,meal,owner);
    const starts=draft.schedule_start??q.meals.map(m=>m.day).sort()[0];
    const [sub]=await query('insert into subscriptions(owner,draft_id,node_id,version_id,price,starts,ends) values($1,$2,$3,$4,$5,$6,$7) returning id',[owner,id,draft.node_id,draft.version_id,q.total,starts,datePlus(starts,draft.single_meal?1:draft.weeks*7)],c);
    await ledger(c,sub.id,null,sub.id+':purchase','purchase',q.meals.length,q.total);
    for(const m of q.meals) {
      const r=m.replacement;
      const [row]=await query(`insert into meals(subscription_id,owner,node_id,kitchen_id,menu_id,dish,day,slot,cutoff,allowance,upgrade,status)
        values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) returning id`,[sub.id,owner,draft.node_id,m.kitchen_id,m.menuId,m.name,m.day,m.slot,m.cutoff,m.allowance,r?0:m.upgrade,r?'replaced':'scheduled'],c);
      await ledger(c,sub.id,row.id,row.id+':reserve','reserve',-1,0);
      if(r)await query(`insert into intents(owner,draft_id,label,food,delivery,platform_fee,allowance,source_meal,state)
        values($1,$2,$3,$4,$5,$6,$7,$8,'confirmed_simulated')`,
        [owner,id,r.name+' · '+r.restaurant,r.food,r.delivery,r.platform,m.allowance,row.id],c);
    }
    await audit(c,owner,'checkout',sub.id,{count:q.meals.length,paise:q.total});
    const [deadline]=await query('select 1 from meals where subscription_id=$1 and cutoff<=clock_timestamp() limit 1',[sub.id],c);
    if(deadline)throw new Problem('A meal cutoff passed during checkout. Review a new schedule.');
    return sub.id as string;
  });
}
export const audit=(c:PoolClient,actor:string|null,action:string,target:string,detail:object={})=>query('insert into audit(actor,action,target,detail) values($1,$2,$3,$4)',[actor,action,target,JSON.stringify(detail)],c);
export const ledger=(c:PoolClient,sub:string,meal:string|null,key:string,kind:string,units:number,paise:number)=>query('insert into ledger(subscription_id,meal_id,key,kind,units,paise) values($1,$2,$3,$4,$5,$6) on conflict(key) do nothing returning id',[sub,meal,key,kind,units,paise],c);
export const subscriptions=(owner:string)=>query(`select s.*,n.name node,p.name plan,p.id plan_id,coalesce((select sum(units)::int from ledger where subscription_id=s.id),0) credits
 from subscriptions s join drafts d on d.id=s.draft_id join nodes n on n.id=s.node_id left join versions v on v.id=s.version_id left join plans p on p.id=v.plan_id where s.owner=$1 and not d.single_meal order by s.created desc`,[owner]);
export const ownMeals=(owner:string)=>query(`select m.*,m.day::text day_label,k.name kitchen,n.name node,n.pickup,b.incident,i.label replacement_label
 from meals m join kitchens k on k.id=m.kitchen_id join nodes n on n.id=m.node_id left join batches b on b.id=m.batch_id
 left join intents i on i.source_meal=m.id and i.owner=m.owner and i.state='confirmed_simulated'
 where m.owner=$1 order by m.day,m.slot`,[owner]);
export async function changeMeal(owner:string,id:string,revision:number,action:'skip'|'restore'|'swap',menuId?:string) {
  assertId(id);
  return businessTransaction(async c=>{
    const [m]=await query(`select m.*,m.day::text day_label,s.status sub_status,clock_timestamp() now
      from meals m join subscriptions s on s.id=m.subscription_id where m.id=$1 and m.owner=$2 for update of m`,[id,owner],c);
    if(!m)throw new Problem('Meal not found.',404);
    if(!isEditable(m.now,m.cutoff))throw new Problem('The published cutoff has passed. This meal is committed.');
    if(m.revision!==revision)throw new Problem('This meal changed. Refresh and try again.');
    if(m.sub_status==='canceled'||m.sub_status==='expired')throw new Problem('This subscription has ended.');
    const expected=action==='restore'?'skipped':'scheduled';
    if(m.status!==expected)throw new Problem('This meal cannot be changed in its current state.');
    if(action==='skip') {
const updated=await query("update meals set status='skipped',revision=revision+1 where id=$1 and cutoff>clock_timestamp() returning id",[id],c);
      if(!updated.length)throw new Problem('The published cutoff has passed.');
      await ledger(c,m.subscription_id,id,id+':skip:'+revision,'release',1,0);
    } else {
      const item=byId(await eligibleMenu(m.node_id,c),menuId??m.menu_id);
      if(!item || (action==='swap' && (item.upgrade!==m.upgrade||item.kitchen_id!==m.kitchen_id)))throw new Problem('Choose an available same-price dish from the scheduled kitchen.');
      await checkCapacity(c,m.node_id,{...item,day:m.day_label,slot:m.slot,menuId:item.id,allowance:m.allowance,cutoff:m.cutoff},owner,id);
const updated=await query("update meals set status='scheduled',menu_id=$2,dish=$3,revision=revision+1 where id=$1 and cutoff>clock_timestamp() returning id",[id,item.id,item.name],c);
      if(!updated.length)throw new Problem('The published cutoff has passed.');
      if(action==='restore') await ledger(c,m.subscription_id,id,id+':restore:'+revision,'reserve',-1,0);
    }
    await audit(c,owner,action,id,{before:m.status});
  });
}
export async function changeSubscription(owner:string,id:string,action:'pause'|'resume'|'cancel',start:string,end:string,preview:boolean) {
  assertId(id);
  return businessTransaction(async c=>{
    const [sub]=await query('select *,starts::text first,ends::text last,clock_timestamp() now from subscriptions where id=$1 and owner=$2',[id,owner],c);
    if(!sub)throw new Problem('Subscription not found.',404);
    if(['canceled','expired'].includes(sub.status)) throw new Problem('This subscription has ended.');
    const today=dateInIndia(sub.now);
    const pauseStart=start||today,pauseEnd=end||datePlus(today,1);
    const days=Math.round((Date.parse(pauseEnd)-Date.parse(pauseStart))/86_400_000);
    if(action==='pause'&&(!Number.isFinite(days)||days<1||days+sub.pause_days>14||pauseStart<today||pauseEnd>sub.last))throw new Problem('Choose a future range within the plan and its 14-day pause allowance.');
    if(action==='pause'&&(await query('select 1 from pauses where subscription_id=$1 and starts<$3 and ends>$2',[id,pauseStart,pauseEnd],c)).length)throw new Problem('This range overlaps an existing pause.');
    const included=await query(`select *,day::text day_label,cutoff>clock_timestamp() editable from meals where subscription_id=$1
      and ($2<>'pause' or (day>=$3 and day<$4)) order by day,slot`,[id,action,pauseStart,pauseEnd],c);
    const rows=included.filter(m=>action==='cancel'
      ? ['paused','skipped'].includes(m.status)||m.editable&&m.status==='scheduled'
      : m.editable&&(action==='resume'?m.status==='paused':m.status==='scheduled'));
    const unchanged=included.filter(m=>!m.editable&&['scheduled','locked','preparing','packed','dispatched','ready'].includes(m.status)).length;
    const refund=action==='cancel'?rows.reduce((sum,m)=>sum+m.allowance+m.upgrade,0):0;
    if(preview) return {action,count:rows.length,unchanged,refund,start:pauseStart,end:pauseEnd};
    if(action==='pause')await query('insert into pauses(subscription_id,starts,ends) values($1,$2,$3)',[id,pauseStart,pauseEnd],c);
    for(const m of rows){
      if(action==='resume'){
        const option=byId(await eligibleMenu(m.node_id,c),m.menu_id);
        if(!option)throw new Problem('Pickup point or meal unavailable. Your released credit remains available. Contact support.');
        await checkCapacity(c,m.node_id,{...option,day:m.day_label,slot:m.slot,menuId:m.menu_id,allowance:m.allowance,cutoff:m.cutoff},owner,m.id);
      }
      const updated=await query("update meals set status=$2,revision=revision+1 where id=$1 and (cutoff>clock_timestamp() or ($2='canceled' and status in ('skipped','paused'))) returning id",[m.id,action==='pause'?'paused':action==='resume'?'scheduled':'canceled'],c);
      if(!updated.length)throw new Problem('A cutoff just passed. Review the updated subscription.');
      const units=action==='resume'?-1:action==='cancel'?(m.status==='scheduled'?0:-1):1;
      await ledger(c,id,m.id,m.id+':'+action+':'+m.revision,action,units,action==='cancel'?-(m.allowance+m.upgrade):0);
    }
    await query("update subscriptions set status=$2,pause_days=pause_days+$3,ends=ends+$3 where id=$1",[id,action==='pause'?(pauseStart<=today?'paused':sub.status):action==='resume'?'active':'canceled',action==='pause'?days:0],c);
    if(action==='resume')await query('delete from pauses where subscription_id=$1 and starts>=$2',[id,today],c);
    await audit(c,owner,action,id,{meals:rows.length,refund});
    return {action,count:rows.length,unchanged,refund,start:pauseStart,end:pauseEnd};
  });
}
export async function reschedule(owner:string,id:string,revision:number,day:string) {
  assertId(id);
  return businessTransaction(async c=>{
    const [meal]=await query(`select m.*,m.day::text original_day,s.ends::text validity,s.status subscription_status,
      clock_timestamp() "now" from meals m join subscriptions s on s.id=m.subscription_id
      where m.id=$1 and m.owner=$2`,[id,owner],c);
    if(!meal)throw new Problem('Meal not found.',404);
    if(meal.revision!==revision||meal.status!=='skipped'||meal.subscription_status!=='active')throw new Problem('Only a skipped meal on an active plan can be rescheduled.');
    const weekday=new Date(day+'T00:00:00Z').getUTCDay();
    if(day<dateInIndia(meal.now)||day>=meal.validity||weekday===0||weekday===6)throw new Problem('Choose a weekday within the remaining plan validity.');
    if((await query('select 1 from pauses where subscription_id=$1 and starts<=$2 and ends>$2',[meal.subscription_id,day],c)).length)throw new Problem('This date falls in a scheduled pause.');
    const item=byId(await eligibleMenu(meal.node_id,c),meal.menu_id);
    if(!item)throw new Problem('The meal or pickup point is unavailable. Contact support to review your credit.');
    const cutoff=cutoffFor(day,meal.slot,item.lead);
    if(!isEditable(meal.now,cutoff))throw new Problem('The new window’s cutoff has passed.');
    await checkCapacity(c,meal.node_id,{...item,day,slot:meal.slot,menuId:item.id,allowance:meal.allowance,cutoff},owner,id);
    const updated=await query("update meals set day=$2,cutoff=$3,status='scheduled',revision=revision+1 where id=$1 and $3::timestamptz>clock_timestamp() returning id",[id,day,cutoff],c);
    if(!updated.length)throw new Problem('The new window’s cutoff has passed.');
    await ledger(c,meal.subscription_id,id,id+':move:'+revision,'reserve',-1,0);
    await audit(c,owner,'meal.reschedule',id,{from:meal.original_day,to:day});
  });
}
export async function independentQuote(owner:string,draftId:string,label:string,food:number,sourceMeal?:string) {
  const delivery=2000;
  let allowance:number;
  let revision:number|null=null;
  if(sourceMeal){
    assertId(sourceMeal);
    const [meal]=await query("select allowance,revision from meals where id=$1 and owner=$2 and status='scheduled' and cutoff>clock_timestamp()",[sourceMeal,owner]);
    if(!meal)throw new Problem('This meal cannot be replaced after its cutoff or current state.');
    allowance=meal.allowance;
    revision=meal.revision;
  }else{
    const q=await quoteDraft(owner,draftId);
    allowance=q.meals[0].allowance;
  }
  const [intent]=await query('insert into intents(owner,draft_id,label,food,delivery,allowance,source_meal,source_revision) values($1,$2,$3,$4,$5,$6,$7,$8) returning id',[owner,draftId||null,label,food,delivery,allowance,sourceMeal??null,revision]);
  return {...compare(food,delivery,allowance),food,delivery,allowance,id:intent.id,replacement:Boolean(sourceMeal)};
}
export async function confirmIntent(owner:string,id:string) {
  assertId(id);
  return businessTransaction(async c=>{
    const [intent]=await query('select *,expires>clock_timestamp() valid from intents where id=$1 and owner=$2',[id,owner],c);
    if(!intent)throw new Problem('Order preview not found.',404);
    if(intent.state==='confirmed_simulated')return;
    if(!intent.valid)throw new Problem('This preview expired. Request a new quote.');
    if(intent.source_meal){
      const [meal]=await query(`update meals set status='replaced',revision=revision+1
        where id=$1 and owner=$2 and revision=$3 and status='scheduled' and cutoff>clock_timestamp()
        returning id,subscription_id`,[intent.source_meal,owner,intent.source_revision],c);
      if(!meal)throw new Problem('The original meal changed or its cutoff passed. Refresh your plan.');
      const {residual}=compare(intent.food,intent.delivery,intent.allowance);
      await ledger(c,meal.subscription_id,meal.id,meal.id+':replacement','replacement',0,residual);
    }
    await query("update intents set state='confirmed_simulated' where id=$1",[id],c);
    await audit(c,owner,'intent.confirm',id,{replacement:Boolean(intent.source_meal)});
  });
}

