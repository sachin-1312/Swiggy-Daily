import type {PoolClient} from 'pg';
import {businessTransaction,query} from './db';
import {audit} from './customer';
import {batchSizes,Problem} from './rules';

export const DEMO_KITCHEN='fork-demo-kitchen';
export const DEMO_NODE='fork-demo-gate';
export const notify=(c:PoolClient,recipient:string,key:string,message:string,href:string)=>query(
  'insert into notifications(recipient,event_key,message,href) values($1,$2,$3,$4) on conflict(recipient,event_key) do nothing',
  [recipient,key,message,href],c);
export async function notifyKitchen(c:PoolClient,kitchen:string,key:string,message:string,href:string){
  await query(`insert into notifications(recipient,event_key,message,href)
    select user_id,$2,$3,$4 from memberships where kitchen_id=$1 and status='approved'
    on conflict(recipient,event_key) do nothing`,[kitchen,key,message,href],c);
}
export async function startRun(actor:string,kitchen:string,node:string,day:string,slot:string){
  return businessTransaction(async c=>{
    const [existing]=await query('select id from meal_runs where kitchen_id=$1 and node_id=$2 and day=$3 and slot=$4',[kitchen,node,day,slot],c);
    if(existing)return existing.id as string;
    const args=[kitchen,node,day,slot];
    const [lock]=await query('select * from locks where kitchen_id=$1 and node_id=$2 and day=$3 and slot=$4',args,c);
    if(!lock)throw new Problem('Finalize the meal window after cutoff before preparing.');
    const meals=await query<{id:string;status:string;batch_id:string|null}>(
      `select id,status,batch_id from meals where kitchen_id=$1 and node_id=$2 and day=$3 and slot=$4
      and (case when cardinality($5::uuid[])>0 then id=any($5::uuid[]) else status in ('locked','preparing','packed','dispatched','ready','collected','failed','no_show') end)
      order by id`,[...args,lock.meal_ids],c);
    const total=Object.values(lock.snapshot as Record<string,number>).reduce((sum,n)=>sum+n,0);
    if(!total||total!==meals.length||meals.some(m=>m.status!=='locked'||m.batch_id))throw new Problem('Some committed meals already belong to a preparation or delivery workflow.');
    const [run]=await query('insert into meal_runs(kitchen_id,node_id,day,slot) values($1,$2,$3,$4) returning id',args,c);
    for(const parcel of batchSizes(meals,24)){
      const [batch]=await query('insert into batches(kitchen_id,node_id,day,slot,capacity,cost,run_id) values($1,$2,$3,$4,24,0,$5) returning id',[...args,run.id],c);
      await query("update meals set batch_id=$1,status='preparing',revision=revision+1 where id=any($2::uuid[])",[batch.id,parcel.map(p=>p.id)],c);
    }
    await audit(c,actor,'run.prepare',run.id,{count:total});
    return run.id as string;
  });
}

export type RunItem={id:string;owner:string;dish:string;menu_id:string;status:string;batch_id:string};
export type Run={id:string;kitchen_id:string;node_id:string;kitchen:string;node:string;service_day:string;slot:string;prepared_at:Date;packed_at:Date|null;dispatched_at:Date|null;arrived_at:Date|null;completed_at:Date|null;drops:number};
export const runs=(kitchen:string|null,id:string|null=null,c?:PoolClient)=>query<Run>(`select r.*,r.day::text service_day,k.name kitchen,n.name node,
  (select count(*)::int from batches where run_id=r.id) drops
  from meal_runs r join kitchens k on k.id=r.kitchen_id join nodes n on n.id=r.node_id
  where ($1::text is null or r.kitchen_id=$1) and ($2::uuid is null or r.id=$2) order by r.day desc,r.prepared_at desc limit 24`,[kitchen,id],c);
export const runItems=(run:string,c?:PoolClient)=>query<RunItem>(`select m.id,m.owner,m.dish,m.menu_id,m.status,m.batch_id from meals m join batches b on b.id=m.batch_id where b.run_id=$1 order by m.dish,m.id`,[run],c);
export type CollectionCounts={total:number;collected:number;pending:number;skipped:number;stage:number};

export async function collectionCounts(run:string,kitchen:string|null):Promise<CollectionCounts|undefined>{
  const [counts]=await query<CollectionCounts>(`
    select totals.*, (
      select count(*)::int from meals m
      where (m.kitchen_id,m.node_id,m.day,m.slot)=(r.kitchen_id,r.node_id,r.day,r.slot) and m.status='skipped'
    ) skipped,
    case when r.completed_at is not null then 4 when r.arrived_at is not null then 3
         when r.dispatched_at is not null then 2 when r.packed_at is not null then 1 else 0 end stage
    from meal_runs r
    cross join lateral (
      select count(*)::int total,
             (count(*) filter (where m.status='collected'))::int collected,
             (count(*) filter (where m.status in ('preparing','packed','dispatched','ready')))::int pending
      from batches b join meals m on m.batch_id=b.id where b.run_id=r.id
    ) totals
    where r.id=$1 and ($2::text is null or r.kitchen_id=$2)
  `,[run,kitchen]);
  return counts;
}

export function manifest(items:RunItem[]){
  return [...Map.groupBy(items,m=>m.menu_id)].map(([id,group])=>({id,dish:group[0].dish,count:group.length,packed:group.filter(m=>['packed','dispatched','ready','collected'].includes(m.status)).length}));
}
export async function advanceRun(actor:string,kitchen:string|null,id:string,step:'pack'|'dispatch'|'arrive',quantities:Record<string,number>={}){
  return businessTransaction(async c=>{
    const [run]=await runs(kitchen,id,c);
    if(!run)throw new Problem('Meal run is outside your access.',403);
    const items=await runItems(id,c);
    const transitions={
      pack:{before:'preparing',after:'packed',timestamp:'packed_at',child:'planned'},
      dispatch:{before:'packed',after:'dispatched',timestamp:'dispatched_at',child:'in_transit'},
      arrive:{before:'dispatched',after:'ready',timestamp:'arrived_at',child:'at_node'},
    } as const;
    const t=transitions[step];
    if((step==='arrive')!==(kitchen===null))throw new Problem('This step is outside your role.',403);
    if(!items.length||items.some(m=>m.status!==t.before)||run[t.timestamp])throw new Problem('Complete the previous step first.');
    if(step==='pack'&&manifest(items).some(row=>quantities[row.id]!==row.count))throw new Problem('Packed counts must match the required quantity for every dish.');
    await query(`update meal_runs set ${t.timestamp}=clock_timestamp() where id=$1`,[id],c);
    await query('update batches set status=$2 where run_id=$1',[id,t.child],c);
    await query('update meals set status=$2,revision=revision+1 where id=any($1::uuid[])',[items.map(m=>m.id),t.after],c);
    if(step==='pack'||step==='arrive'){
      const message=step==='pack'?'Your meal is packed.':'Your meal is ready at '+run.node+'.';
      await query(`insert into notifications(recipient,event_key,message,href)
        select owner,$2||id::text,$3,'/orders/'||id::text from meals where id=any($1::uuid[])
        on conflict(recipient,event_key) do nothing`,[items.map(m=>m.id),step+':',message],c);
    }
    await audit(c,actor,'run.'+step,id,{count:items.length});
  });
}
export async function finishRun(c:PoolClient,batch:string){
  const [record]=await query<{run_id:string|null}>('select run_id from batches where id=$1',[batch],c);
  if(!record?.run_id)return;
  const items=await runItems(record.run_id,c);
  if(!items.length||items.some(m=>m.status!=='collected'))return;
  const [run]=await query('update meal_runs set completed_at=clock_timestamp() where id=$1 and completed_at is null returning kitchen_id,node_id',[record.run_id],c);
  if(!run)return;
  await query("update batches set status='closed' where run_id=$1",[record.run_id],c);
  const [node]=await query('select name from nodes where id=$1',[run.node_id],c);
  await notifyKitchen(c,run.kitchen_id,'complete:'+record.run_id,'All '+items.length+' meals collected at '+node.name+'.','/restaurant/pickup?run='+record.run_id);
}
export async function collectRemainingDemo(actor:string,id:string,leaveOne=false){
  if(process.env.APP_MODE!=='demo'||process.env.NODE_ENV!=='development')throw new Problem('Bulk collection is unavailable.',403);
  return businessTransaction(async c=>{
    const [run]=await runs(DEMO_KITCHEN,id,c);
    if(!run||run.node_id!==DEMO_NODE||!run.arrived_at||run.completed_at)throw new Problem('Choose an eligible run awaiting collection.');
    const ready=(await runItems(id,c)).filter(m=>m.status==='ready');
    const remaining=leaveOne?ready.slice(0,-1):ready;
    if(!remaining.length)throw new Problem('No meals are awaiting collection.');
    const ids=remaining.map(m=>m.id);
    await query('insert into pickups(meal_id,agent) select unnest($1::uuid[]),$2',[ids,actor],c);
    await query("update meals set status='collected' where id=any($1::uuid[])",[ids],c);
    await audit(c,actor,'run.demo-collect',id,{count:ids.length});
    await finishRun(c,remaining[0].batch_id);
  });
}

