import type {PoolClient} from 'pg';
import {query,businessTransaction} from './db';
import {audit,assertId,ledger} from './customer';
import {batchSizes,Problem} from './rules';
import {createHmac,timingSafeEqual} from 'node:crypto';
import {finishRun,notify} from './journey';

type Window={kitchen_id:string;node_id:string;day:string;slot:string};
export async function lockDue(actor:string|null=null, kitchen:string|null=null) {
  return businessTransaction(async c=>{
    const windows=await query<Window>(`select distinct kitchen_id,node_id,day::text as "day",slot from meals
      where status='scheduled' and cutoff<=clock_timestamp() and ($1::text is null or kitchen_id=$1)`,[kitchen],c);
    let count=0;
    for(const w of windows)if(await lockWindow(c,actor,w))count++;
    if(!kitchen){
      const states=await query(`with local_date as (select (clock_timestamp() at time zone 'Asia/Kolkata')::date today),
       desired as (select s.id,case when s.ends<=d.today then 'expired'
         when exists(select 1 from pauses p where p.subscription_id=s.id and p.starts<=d.today and p.ends>d.today) then 'paused'
         else 'active' end status from subscriptions s cross join local_date d where s.status in ('active','paused'))
       update subscriptions s set status=d.status from desired d where s.id=d.id and s.status<>d.status returning s.id,s.status`,[],c);
      for(const state of states)await audit(c,actor,'subscription.'+state.status,state.id);
    }
    return count;
  });
}
async function lockWindow(c:PoolClient,actor:string|null,w:Window) {
  const args=[w.kitchen_id,w.node_id,w.day,w.slot];
  const [pending]=await query("select count(*)::int total,count(*) filter(where cutoff>clock_timestamp())::int early from meals where kitchen_id=$1 and node_id=$2 and day=$3 and slot=$4 and status='scheduled'",args,c);
  if(!pending.total||pending.early)return false;
  const rows=await query("update meals set status='locked',revision=revision+1 where kitchen_id=$1 and node_id=$2 and day=$3 and slot=$4 and status='scheduled' returning id,dish,subscription_id",args,c);
  const snapshot:Record<string,number>={};
  for(const m of rows) {
    snapshot[m.dish]=(snapshot[m.dish]??0)+1;
    await ledger(c,m.subscription_id,m.id,m.id+':commit','commit',0,0);
  }
  await query('insert into locks(kitchen_id,node_id,day,slot,snapshot,meal_ids) values($1,$2,$3,$4,$5,$6) on conflict do nothing',[...args,JSON.stringify(snapshot),rows.map(m=>m.id)],c);
  await audit(c,actor,'lock',args.join('/'),{total:rows.length});
  return true;
}
export async function windowAction(actor:string,kitchen:string,node:string,day:string,slot:string,action:string) {
  await businessTransaction(async c=>{
    const w={kitchen_id:kitchen,node_id:node,day,slot};
    const args=[kitchen,node,day,slot];
    const [own]=await query("select 1 from meals where kitchen_id=$1 and node_id=$2 and day=$3 and slot=$4",args,c);
    if(!own)throw new Problem('This window is outside your restaurant.',403);
    if(action==='lock'){
      const [row]=await query("select 1 from meals where kitchen_id=$1 and node_id=$2 and day=$3 and slot=$4 and status='scheduled' and cutoff>clock_timestamp()",args,c);
      if(row)throw new Problem('The published cutoff has not arrived.');
      await lockWindow(c,actor,w);
      return;
    }
    const transition=({prepare:['locked','preparing'],pack:['preparing','packed']} as Record<string,string[]>)[action];
    if(!transition)throw new Problem('Unknown operation.',400);
    const rows=await query('update meals set status=$6,revision=revision+1 where kitchen_id=$1 and node_id=$2 and day=$3 and slot=$4 and status=$5 and not exists(select 1 from batches b where b.id=meals.batch_id and b.run_id is not null) returning id',[...args,...transition],c);
    if(!rows.length)throw new Problem('Complete the previous preparation step first.');
    await audit(c,actor,action,args.join('/'),{count:rows.length});
  });
}
export const windows=(kitchen:string|null,date:string,node:string)=>query(`select m.kitchen_id,m.node_id,m.day::text as "day",m.slot,n.name node,k.name kitchen,cf.capacity,
 min(m.cutoff) cutoff, count(*) filter(where m.status='scheduled')::int scheduled,
 count(*) filter(where m.status in ('locked','preparing','packed','dispatched','ready','collected','no_show','failed'))::int committed,
 count(*) filter(where m.status='skipped')::int skipped, count(*) filter(where m.status='preparing')::int preparing,
 count(*) filter(where m.status='packed')::int packed,
 count(*) filter(where m.status='locked')::int locked, jsonb_agg(m.dish order by m.dish) filter(where m.status in ('scheduled','locked','preparing','packed','dispatched','ready','collected')) dishes
 , l.created locked_at,l.snapshot,r.id run_id
 from meals m join kitchens k on k.id=m.kitchen_id join nodes n on n.id=m.node_id left join coverage cf on cf.kitchen_id=m.kitchen_id and cf.node_id=m.node_id
 left join locks l on (l.kitchen_id,l.node_id,l.day,l.slot)=(m.kitchen_id,m.node_id,m.day,m.slot)
 left join meal_runs r on (r.kitchen_id,r.node_id,r.day,r.slot)=(m.kitchen_id,m.node_id,m.day,m.slot)
 where ($1::text is null or m.kitchen_id=$1) and ($2='' or m.day::text=$2) and ($3='' or m.node_id=$3)
 group by m.kitchen_id,m.node_id,m.day,m.slot,n.name,k.name,cf.capacity,l.created,l.snapshot,r.id
 order by m.day,m.slot,n.name,m.node_id limit (case when $2='' then 70 end)`,[kitchen,date,node]);
export const batches=(kitchen:string|null=null)=>query(`select b.*,b.day::text day_label,k.name kitchen,n.name node,
 count(m.id)::int quantity,count(m.id) filter(where m.status='collected')::int collected,
 count(m.id) filter(where m.status='packed')::int packed,
 coalesce(jsonb_agg(jsonb_build_object('id',m.id,'dish',m.dish,'status',m.status) order by m.dish) filter(where m.id is not null),'[]') manifest
 from batches b join kitchens k on k.id=b.kitchen_id join nodes n on n.id=b.node_id left join meals m on m.batch_id=b.id
 where b.run_id is null and ($1::text is null or b.kitchen_id=$1) group by b.id,k.name,n.name order by b.day desc,b.created desc limit 100`,[kitchen]);
export async function createBatches(actor:string,capacity:number,cost:number) {
  return businessTransaction(async c=>{
    const meals=await query<Window&{id:string}>(`select id,kitchen_id,node_id,day::text as "day",slot from meals
       where batch_id is null and status in ('locked','preparing','packed') order by day,slot,id`,[],c);
    const grouped=Map.groupBy(meals,m=>JSON.stringify([m.kitchen_id,m.node_id,m.day,m.slot]));
    let count=0;
    for(const group of grouped.values()) {
      for(const chunk of batchSizes(group,capacity)){
        const w=chunk[0];
        const [b]=await query('insert into batches(kitchen_id,node_id,day,slot,capacity,cost) values($1,$2,$3,$4,$5,$6) returning id',[w.kitchen_id,w.node_id,w.day,w.slot,capacity,cost],c);
        await query('update meals set batch_id=$1 where id=any($2::uuid[])',[b.id,chunk.map(m=>m.id)],c);
        await audit(c,actor,'batch.create',b.id,{count:chunk.length});
        count++;
      }
    }
    return count;
  });
}
export async function batchAction(actor:string,id:string,kitchen:string|null,action:string,value:string) {
  assertId(id);
  await businessTransaction(async c=>{
    const [b]=await query('select * from batches where id=$1 and ($2::text is null or kitchen_id=$2)',[id,kitchen],c);
    if(!b)throw new Problem('Batch is outside your access.',403);
    if(b.run_id)throw new Problem('Use the packing and dispatch workspace for this run.');
    if(kitchen&&action!=='pickup')throw new Problem('Only dispatch is available to this restaurant.',403);
    const transitions:Record<string,[string[],string]>={assign:[['planned','assigned'],'assigned'],pickup:[['assigned'],'picked_up'],transit:[['picked_up','delayed'],'in_transit'],arrive:[['in_transit','delayed'],'at_node'],close:[['at_node'],'closed'],delay:[['assigned','picked_up','in_transit'],'delayed'],fail:[['planned','assigned','picked_up','in_transit','delayed','at_node'],'failed']};
    const transition=transitions[action];
    if(!transition||!transition[0].includes(b.status))throw new Problem('This batch cannot move to that state.');
    if(action==='assign'&&!value)throw new Problem('Enter a rider name or reference.',400);
    if(['delay','fail'].includes(action)&&!value)throw new Problem('Enter an update for affected customers.',400);
    if(action==='pickup'&&(await query("select 1 from meals where batch_id=$1 and status<>'packed'",[id],c)).length)throw new Problem('Pack all meals before dispatch.');
    await query("update batches set status=$2,rider=case when $3='assign' then $4 else rider end,incident=case when $3 in ('delay','fail') then $4 when $3 in ('arrive','transit') then null else incident end where id=$1",[id,transition[1],action,value],c);
    if(action==='pickup')await query("update meals set status='dispatched' where batch_id=$1 and status='packed'",[id],c);
    if(action==='arrive')await query("update meals set status='ready' where batch_id=$1 and status='dispatched'",[id],c);
    if(action==='close')await query("update meals set status='no_show' where batch_id=$1 and status='ready'",[id],c);
    if(action==='fail'){
      const affected=await query("update meals set status='failed' where batch_id=$1 and status not in ('collected','no_show') returning id,owner,kitchen_id",[id],c);
      for(const m of affected)await query('insert into cases(owner,kitchen_id,meal_id,batch_id,detail) values($1,$2,$3,$4,$5)',[m.owner,m.kitchen_id,m.id,id,value],c);
    }
    await audit(c,actor,'batch.'+action,id,{before:b.status,after:transition[1]});
  });
}
export function pickupCode(meal:string,batch:string) {
  const key=process.env.SESSION_SECRET;
  if(!key||key.length<32)throw new Problem('Pickup is unavailable.',503);
  return createHmac('sha256',key).update('pickup:'+batch+':'+meal).digest('base64url').slice(0,16);
}
export async function collect(actor:string,batch:string,code:string,byRun=false) {
  assertId(batch);
  await businessTransaction(async c=>{
    if(!/^[\w-]{16}$/.test(code))throw new Problem('Invalid pickup code.',400);
    const candidates=await query(`select m.id,m.status,m.owner,b.id batch from meals m join batches b on b.id=m.batch_id
      where (${byRun?'b.run_id':'b.id'})=$1 and b.status='at_node' and clock_timestamp()<((m.day+2)::timestamp at time zone 'Asia/Kolkata')`,[batch],c);
    const meal=candidates.find(m=>timingSafeEqual(Buffer.from(code),Buffer.from(pickupCode(m.id,m.batch))));
    if(!meal||meal.status!=='ready')throw new Problem('Invalid, expired or already collected pickup code.');
    await query('insert into pickups(meal_id,agent) values($1,$2)',[meal.id,actor],c);
    await query("update meals set status='collected' where id=$1",[meal.id],c);
    await audit(c,actor,'pickup.collect',meal.id);
    await notify(c,meal.owner,'collect:'+meal.id,'Your campus pickup was recorded.','/orders/'+meal.id);
    await finishRun(c,meal.batch);
  });
}
export async function resolveCase(actor:string,id:string,decision:string,reason:string) {
  assertId(id);
  await businessTransaction(async c=>{
    const [item]=await query('select * from cases where id=$1',[id],c);
    if(!item)throw new Problem('Case not found.',404);
    if(item.status!=='open')return;
    if(decision!=='note'){
      const [meal]=await query("select * from meals where id=$1 and status='failed'",[item.meal_id],c);
      if(!meal)throw new Problem('Compensation requires a failed meal.');
      await ledger(c,meal.subscription_id,meal.id,meal.id+':compensation',decision,decision==='credit'?1:0,decision==='refund'?-(meal.allowance+meal.upgrade):0);
    }
    await query("update cases set status='resolved',resolution=$2 where id=$1",[id,reason],c);
    await audit(c,actor,'case.'+decision,id,{meal:item.meal_id});
  });
}

