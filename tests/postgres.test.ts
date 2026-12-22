import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import {randomUUID} from 'node:crypto';

const url=process.env.DAILY_TEST_DB_URL;
let db:typeof import('../lib/db');
let customer:typeof import('../lib/customer');
let ops:typeof import('../lib/operations');
let owner:string, actor:string, draft:string, subscription:string;
describe.skipIf(!url)('PostgreSQL application workflows',()=>{
 beforeAll(async()=>{
   process.env.DATABASE_URL=url;
   process.env.SESSION_SECRET??='test-runtime-only-key-'.repeat(3);
   db=await import('../lib/db');
   customer=await import('../lib/customer');
   ops=await import('../lib/operations');
   owner=(await db.query("insert into users(role,identity) values('customer',$1) returning id",[randomUUID()]))[0].id;
   actor=(await db.query("insert into users(role,identity) values('admin',$1) returning id",[randomUUID()]))[0].id;
   draft=(await customer.makeDraft(owner,'hostel','hostel-value',1)).id;
 });
 afterAll(async()=>db?.closeDb());
 it('creates an independent draft, rejects other owners and makes checkout atomic and idempotent',async()=>{
   const before=await customer.ownedDraft(owner,draft);
   await expect(customer.ownedDraft(actor,draft)).rejects.toMatchObject({status:404});
   await customer.saveDraft(owner,draft,before.revision,before.meals.map((m,i)=>i===0?{...m,menuId:'a-paneer'}:m));
   const q=await customer.quoteDraft(owner,draft);
   expect(q.total).toBe(q.base+3000);
   await expect(customer.buy(owner,draft,q.hash,true)).rejects.toThrow('Checkout could not be completed');
   expect(await customer.subscriptions(owner)).toHaveLength(0);
   await expect(customer.buy(owner,draft,'invalid',false)).rejects.toThrow('Quote expired or changed');
   [subscription]=await Promise.all([customer.buy(owner,draft,q.hash,false),customer.buy(owner,draft,q.hash,false)]);
   expect(await customer.subscriptions(owner)).toHaveLength(1);
   expect((await db.query('select count(*)::int count from ledger where subscription_id=$1',[subscription]))[0].count).toBe(6);
   expect((await customer.catalogue('hostel')).find(p=>p.id==='hostel-value')?.rotation[0]).toBe('a-dal');
   expect(await customer.catalogue('waitlist')).toHaveLength(0);
 });
 it('synchronizes pre-cutoff skips, reconciles missed locks and blocks cross-kitchen actions',async()=>{
   const [meal]=await customer.ownMeals(owner);
   const before=await ops.windows(meal.kitchen_id,meal.day_label,meal.node_id);
   await customer.changeMeal(owner,meal.id,meal.revision,'skip');
   expect((await ops.windows(meal.kitchen_id,meal.day_label,meal.node_id))[0].scheduled).toBe(before[0].scheduled-1);
   expect((await customer.subscriptions(owner))[0].credits).toBe(1);
   await customer.changeMeal(owner,meal.id,meal.revision+1,'restore');
   await db.query("update meals set cutoff=clock_timestamp()-interval '1 second' where kitchen_id=$1 and node_id=$2 and day=$3 and slot=$4",[meal.kitchen_id,meal.node_id,meal.day_label,meal.slot]);
   await expect(customer.changeMeal(owner,meal.id,meal.revision+2,'skip')).rejects.toThrow('cutoff');
   await ops.lockDue(actor,meal.kitchen_id);
   await ops.lockDue(actor,meal.kitchen_id);
   expect((await db.query('select status from meals where id=$1',[meal.id]))[0].status).toBe('locked');
   await expect(ops.windowAction(actor,'backup',meal.node_id,meal.day_label,meal.slot,'prepare')).rejects.toMatchObject({status:403});
   await customer.changeSubscription(owner,subscription,'pause',meal.day_label,(await customer.ownMeals(owner))[2].day_label,true).then(p=>expect(p.unchanged).toBe(1));
 });
 it('packs, dispatches, collects once and preserves the ledger',async()=>{
   const [meal]=await customer.ownMeals(owner);
   await ops.windowAction(actor,meal.kitchen_id,meal.node_id,meal.day_label,meal.slot,'prepare');
   await ops.windowAction(actor,meal.kitchen_id,meal.node_id,meal.day_label,meal.slot,'pack');
   expect(await ops.createBatches(actor,1,12000)).toBeGreaterThan(0);
   const [row]=await db.query('select batch_id from meals where id=$1',[meal.id]);
   const b=row.batch_id;
   await ops.batchAction(actor,b,null,'assign','Rider demo');
   await ops.batchAction(actor,b,meal.kitchen_id,'pickup','');
   await ops.batchAction(actor,b,null,'transit','');
   await ops.batchAction(actor,b,null,'arrive','');
   const token=ops.pickupCode(meal.id,b);
   await expect(ops.collect(actor,b,'invalidcode12345')).rejects.toThrow();
   const [first,second]=await Promise.allSettled([ops.collect(actor,b,token),ops.collect(actor,b,token)]);
   expect([first.status,second.status].sort()).toEqual(['fulfilled','rejected']);
   expect((await db.query('select count(*)::int count from pickups where meal_id=$1',[meal.id]))[0].count).toBe(1);
   expect((await customer.subscriptions(owner))[0].credits).toBe(0);
 });
 it('preserves a paid snapshot when a price is republished and enforces capacity',async()=>{
   const before=(await customer.catalogue('hostel')).find(p=>p.id==='hostel-value');
   await db.query(`insert into versions(plan_id,version,price,weeks,dinner,rotation)
     select plan_id,version+1,price+1500,weeks,dinner,rotation from versions where id=$1`,[before?.version_id]);
   expect((await customer.catalogue('hostel')).find(p=>p.id==='hostel-value')?.price).toBe(before?.price+1500);
   expect((await customer.subscriptions(owner))[0].price).toBe(52900);
   const second=(await db.query("insert into users(role,identity) values('customer',$1) returning id",[randomUUID()]))[0].id;
   const next=await customer.makeDraft(second,'hostel','hostel-value',1);
   const q=await customer.quoteDraft(second,next.id);
   await db.query("update nodes set capacity=1 where id='hostel'");
   try{
     await expect(customer.buy(second,next.id,q.hash,false)).rejects.toThrow('Quote expired or changed');
     const refreshed=await customer.quoteDraft(second,next.id);
     await expect(customer.buy(second,next.id,refreshed.hash,false)).rejects.toThrow('locked or at capacity');
     expect(await customer.subscriptions(second)).toHaveLength(0);
   }finally{await db.query("update nodes set capacity=120 where id='hostel'");}
 });
 it('previews pause, rejects overlapping pause and resumes only eligible meals',async()=>{
   const meals=await customer.ownMeals(owner), start=meals[1].day_label,end=meals[3].day_label;
   const preview=await customer.changeSubscription(owner,subscription,'pause',start,end,true);
   expect(preview.count).toBe(2);
   expect((await customer.subscriptions(owner))[0].credits).toBe(0);
   await customer.changeSubscription(owner,subscription,'pause',start,end,false);
   expect((await customer.subscriptions(owner))[0].credits).toBe(2);
   await expect(customer.changeSubscription(owner,subscription,'pause',start,end,false)).rejects.toThrow('overlaps');
   await db.query("update nodes set active=false where id='hostel'");
   try{
     await expect(customer.changeSubscription(owner,subscription,'resume','','',false)).rejects.toThrow('unavailable');
     expect((await customer.subscriptions(owner))[0].credits).toBe(2);
   }finally{await db.query("update nodes set active=true where id='hostel'");}
   await customer.changeSubscription(owner,subscription,'resume','','',false);
   expect((await customer.subscriptions(owner))[0].credits).toBe(0);
 });
 it('groups kitchen and pickup scopes and compensates a failed meal once',async()=>{
   const other=(await db.query("insert into users(role,identity) values('customer',$1) returning id",[randomUUID()]))[0].id;
   const next=await customer.makeDraft(other,'office','office-value',1);
   const q=await customer.quoteDraft(other,next.id);
   await customer.buy(other,next.id,q.hash,false);
   const own=(await customer.ownMeals(owner)).filter(m=>m.status==='scheduled');
   const office=await customer.ownMeals(other);
   for(const meal of [own[0],own.at(-1),office[0]])await db.query(
     "update meals set cutoff=clock_timestamp()-interval '1 second' where node_id=$1 and kitchen_id=$2 and day=$3 and slot=$4",
     [meal?.node_id,meal?.kitchen_id,meal?.day_label,meal?.slot]);
   await ops.lockDue(actor);
   await ops.createBatches(actor,1,12000);
   const rows=await db.query(`select m.*,b.node_id destination,b.kitchen_id origin from meals m join batches b on b.id=m.batch_id
     where m.owner in ($1,$2) and m.status='locked'`,[owner,other]);
   expect(new Set(rows.map(r=>r.destination)).size).toBe(2);
   expect(new Set(rows.map(r=>r.origin)).size).toBe(2);
   expect(rows.every(r=>r.node_id===r.destination&&r.kitchen_id===r.origin)).toBe(true);
   const failed=rows.find(r=>r.owner===other);
   await ops.batchAction(actor,failed?.batch_id,null,'fail','Sample kitchen delay');
   const [support]=await db.query('select id from cases where meal_id=$1',[failed?.id]);
   await ops.resolveCase(actor,support.id,'credit','Restore failed meal entitlement');
   await ops.resolveCase(actor,support.id,'refund','Replay');
   expect(await db.query("select kind from ledger where meal_id=$1 and kind in ('credit','refund')",[failed?.id])).toEqual([{kind:'credit'}]);
 });
 it('replaces a future meal with a separate intent without a second reservation',async()=>{
   const meal=(await customer.ownMeals(owner)).find(m=>m.status==='scheduled');
   expect(meal).toBeDefined();
   const quote=await customer.independentQuote(owner,'','Homestyle thali',35000,meal!.id);
   await Promise.all([customer.confirmIntent(owner,quote.id),customer.confirmIntent(owner,quote.id)]);
   const [after]=await db.query('select status,batch_id from meals where id=$1',[meal!.id]);
   expect(after).toEqual({status:'replaced',batch_id:null});
   expect(await db.query("select units from ledger where meal_id=$1 and kind='replacement'",[meal!.id])).toEqual([{units:0}]);
   expect((await db.query('select state from intents where id=$1',[quote.id]))[0].state).toBe('confirmed_simulated');
 });
 it('commits 99 of 100 reservations after one skip, even with concurrent reconciliation',async()=>{
   const key='demand-'+randomUUID().slice(0,8);
   const day=(await db.query("select ((clock_timestamp() at time zone 'Asia/Kolkata')::date+2)::text as service_day"))[0].service_day;
   await db.query(`insert into nodes(id,zone_id,name,segment,active,capacity,pickup,latitude,longitude,permission)
     values($1,'north','Demand test pickup','campus',true,100,'Fixture pickup',12,77,true)`,[key]);
   await db.query("insert into coverage values('a',$1,100)",[key]);
   const created=await db.query(`with customers as (
       insert into users(role,identity) select 'customer',gen_random_uuid()::text from generate_series(1,100) returning id
     ), drafts_created as (
       insert into drafts(owner,node_id,weeks,meals) select id,$1,1,'[]' from customers returning id,owner
     ), plans_created as (
       insert into subscriptions(owner,draft_id,node_id,price,starts,ends)
       select owner,id,$1,10000,$2::date,$2::date+7 from drafts_created returning id,owner
     )
     insert into meals(subscription_id,owner,node_id,kitchen_id,menu_id,dish,day,slot,cutoff,allowance)
     select id,owner,$1,'a','a-dal','Homestyle dal thali',$2::date,'lunch',clock_timestamp()+interval '30 minutes',10000
     from plans_created returning id,owner,revision`,[key,day]);
   const skip=created[0],late=created[1];
   await customer.changeMeal(skip.owner,skip.id,skip.revision,'skip');
   expect((await ops.windows('a',day,key))[0].scheduled).toBe(99);
   expect((await db.query("select units from ledger where meal_id=$1 and kind='release'",[skip.id]))[0].units).toBe(1);
   await db.query("update meals set cutoff=clock_timestamp() where node_id=$1",[key]);
   const result=await Promise.allSettled([ops.lockDue(actor,'a'),customer.changeMeal(late.owner,late.id,late.revision,'skip'),ops.lockDue(actor,'a')]);
   expect(result[1].status).toBe('rejected');
   const window=(await ops.windows('a',day,key))[0];
   expect(window.scheduled).toBe(0);
   expect(window.committed).toBe(99);
   expect((await db.query('select snapshot from locks where node_id=$1',[key]))[0].snapshot).toEqual({'Homestyle dal thali':99});
 });
});

