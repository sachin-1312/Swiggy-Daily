import {loadEnvConfig} from '@next/env';
import {cutoffFor,dateInIndia,datePlus} from '../lib/rules';

loadEnvConfig(process.cwd());

const partners=[
  {phone:'1234567890',fallback:'a',node:'campus-demo-north',side:'North Library',count:97,skips:5},
  {phone:'0000089998',fallback:'campus-demo-south-kitchen',node:'campus-demo-south',side:'South Residence',count:96,skips:4},
];
const dishes=['Homestyle dal thali','Chana rice bowl','Paneer lunch box'];

async function main(){
  if(process.env.APP_MODE!=='demo')throw new Error('Campus seed requires APP_MODE=demo.');
  const {businessTransaction,closeDb,query}=await import('../lib/db');
  const {collect,pickupCode,windowAction}=await import('../lib/operations');
  const {startRun,advanceRun,runItems,manifest,runs}=await import('../lib/journey');
  const handoff=process.argv.includes('--handoff');
  const locations=handoff?[{...partners[0],node:'campus-demo-handoff',side:'Hostel A',count:67,skips:6}]:partners;
  try{
    const windows=await businessTransaction(async c=>{
      const q=async(sql:string,args:unknown[]=[]) => (await c.query(sql,args)).rows;
      const [{now}]=await q('select clock_timestamp() now');
      const today=dateInIndia(now);
      const due:{actor:string;kitchen:string;node:string;day:string;slot:string}[]=[];
      await q("insert into zones values('campus-demo','Bengaluru','Lakeside Campus',true) on conflict do nothing");
      for(const partner of locations){
        const [account]=await q("insert into users(role,identity) values('restaurant',$1) on conflict(role,identity) do update set identity=excluded.identity returning id",[partner.phone]);
        const [assignment]=await q('select kitchen_id from memberships where user_id=$1',[account.id]);
        const kitchen=assignment?.kitchen_id??partner.fallback;
        if(partner.phone!==partners[0].phone&&kitchen!==partner.fallback)throw new Error('The South Residence demo phone already belongs to another kitchen.');
        await q("insert into kitchens(id,name,active,lead,payout) values($1,$2,true,150,6500) on conflict do nothing",[kitchen,partner.side+' Kitchen']);
        await q("insert into memberships(user_id,kitchen_id,status) values($1,$2,'approved') on conflict(user_id) do update set kitchen_id=excluded.kitchen_id,status='approved'",[account.id,kitchen]);
        const [{lead}]=await q('select lead from kitchens where id=$1',[kitchen]);
        await q("insert into nodes(id,zone_id,name,segment,active,capacity,pickup,latitude,longitude,density,permission) values($1,'campus-demo',$2,'campus',true,155,$3,12.97,77.59,100,true) on conflict do nothing",[partner.node,'Lakeside Campus · '+partner.side,'Daily counter at '+partner.side]);
        await q('insert into coverage values($1,$2,145) on conflict do nothing',[kitchen,partner.node]);
        const menuIds=dishes.map((_,i)=>partner.node+'-dish-'+(i+1));
        for(const [i,name] of dishes.entries())await q("insert into menu(id,kitchen_id,name,description,upgrade,active) values($1,$2,$3,'Campus meal prepared by the assigned kitchen.',0,true) on conflict do nothing",[menuIds[i],kitchen,name]);
        const plan=partner.node+'-week';
        await q("insert into plans values($1,$2,$3,'Weekday lunch and dinner at your campus pickup counter.',true) on conflict do nothing",[plan,partner.node,partner.side+' Weekday Plan']);
        await q('insert into versions(plan_id,version,price,weeks,dinner,rotation) values($1,1,109900,1,true,$2) on conflict do nothing',[plan,[0,1,2,0,1,2,0].map(i=>menuIds[i])]);
        const [version]=await q('select id from versions where plan_id=$1 and version=1',[plan]);
        for(const offset of handoff?[-1]:[-1,0,1]){
          const day=datePlus(today,offset);
          const lunch=handoff||offset===0?partner.count:partner.count-12;
          const dinner=offset===0?36:28;
          const slots=handoff?[['lunch',lunch]] as const:[['lunch',lunch],['dinner',dinner]] as const;
          for(const [slot] of slots)if(cutoffFor(day,slot,lead)<=now)due.push({actor:account.id,kitchen,node:partner.node,day,slot});
          const prefix=partner.node+':'+day+':';
          if((await q("select 1 from users where role='customer' and identity=$1",[prefix+'0'])).length)continue;
          for(let index=0;index<lunch;index++){
            const [owner]=await q("insert into users(role,identity) values('customer',$1) returning id",[prefix+index]);
            const entries=slots.filter(([,count])=>index<count).map(([slot])=>({day,slot,menuId:menuIds[(index+(slot==='dinner'?1:0))%dishes.length]}));
            const [draft]=await q('insert into drafts(owner,node_id,version_id,weeks,meals,schedule_start) values($1,$2,$3,1,$4,$5) returning id',[owner.id,partner.node,version.id,JSON.stringify(entries),day]);
            const [sub]=await q('insert into subscriptions(owner,draft_id,node_id,version_id,price,starts,ends) values($1,$2,$3,$4,$5,$6,$7) returning id',[owner.id,draft.id,partner.node,version.id,10990*entries.length,day,datePlus(day,7)]);
            await q("insert into ledger(subscription_id,key,kind,units,paise) values($1,$2,'purchase',$3,$4)",[sub.id,sub.id+':purchase',entries.length,10990*entries.length]);
            for(const entry of entries){
              const skipped=entry.slot==='lunch'&&index>=lunch-partner.skips;
              const [meal]=await q('insert into meals(subscription_id,owner,node_id,kitchen_id,menu_id,dish,day,slot,cutoff,allowance,status) values($1,$2,$3,$4,$5,$6,$7,$8,$9,10990,$10) returning id',[sub.id,owner.id,partner.node,kitchen,entry.menuId,dishes[menuIds.indexOf(entry.menuId)],day,entry.slot,cutoffFor(day,entry.slot,lead),skipped?'skipped':'scheduled']);
              await q("insert into ledger(subscription_id,meal_id,key,kind,units,paise) values($1,$2,$3,'reserve',-1,0)",[sub.id,meal.id,meal.id+':reserve']);
              if(skipped)await q("insert into ledger(subscription_id,meal_id,key,kind,units,paise) values($1,$2,$3,'release',1,0)",[sub.id,meal.id,meal.id+':fixture-skip']);
            }
          }
        }
        console.log(`${partner.phone} · ${partner.side} · ${handoff?datePlus(today,-1):today} lunch · ${partner.count} − ${partner.skips} = ${partner.count-partner.skips}`);
      }
      return due;
    });
    for(const w of windows){
      await windowAction(w.actor,w.kitchen,w.node,w.day,w.slot,'lock');
      if(!handoff)continue;
      const id=await startRun(w.actor,w.kitchen,w.node,w.day,w.slot);
      const [run]=await runs(w.kitchen,id);
      if(!run.packed_at)await advanceRun(w.actor,w.kitchen,id,'pack',Object.fromEntries(manifest(await runItems(id)).map(row=>[row.id,row.count])));
      if(!run.dispatched_at)await advanceRun(w.actor,w.kitchen,id,'dispatch');
      if(!run.arrived_at)await advanceRun(w.actor,null,id,'arrive');
      const items=await runItems(id);
      const target=18;
      const remaining=Math.max(0,target-items.filter(meal=>meal.status==='collected').length);
      if(remaining>0){
        const [admin]=await query<{id:string}>("select id from users where role='admin' order by (identity=$1) desc nulls last,id limit 1",[process.env.ADMIN_BOOTSTRAP_ID??null]);
        if(!admin)throw new Error('An administrator account is required to seed campus collections.');
        const ready=await query<{id:string;batch_id:string}>(`select m.id,m.batch_id from meals m
          join batches b on b.id=m.batch_id join users u on u.id=m.owner
          where b.run_id=$1 and m.status='ready' and u.identity like $2
          order by m.id limit $3`,[id,w.node+':'+w.day+':%',remaining]);
        for(const meal of ready)await collect(admin.id,id,pickupCode(meal.id,meal.batch_id),true);
      }
      const updated=await runItems(id);
      console.log(`Campus collections: ${updated.filter(meal=>meal.status==='collected').length} collected · ${updated.filter(meal=>meal.status==='ready').length} pending`);
      console.log('Campus handoff: /admin/handoff?run='+id);
    }
  }finally{await closeDb();}
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
