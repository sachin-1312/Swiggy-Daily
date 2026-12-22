import {loadEnvConfig} from '@next/env';
import {cutoffFor,dateInIndia,datePlus} from '../lib/rules';

loadEnvConfig(process.cwd());
const dishes=[['fork-dal','Homestyle dal thali'],['fork-chana','Chana rice bowl'],['fork-paneer','Paneer lunch box']];
async function main(){
  if(process.env.APP_MODE!=='demo'||!process.env.DATABASE_URL)throw new Error('Journey fixtures require a demo database.');
  const {businessTransaction,closeDb}=await import('../lib/db');
  const {DEMO_KITCHEN,DEMO_NODE}=await import('../lib/journey');
  try{
    await businessTransaction(async c=>{
      const q=async(sql:string,values:unknown[]=[]) => (await c.query(sql,values)).rows;
      if((await q('select 1 from nodes where id=$1',[DEMO_NODE])).length){console.log('Journey fixtures already exist.');return;}
      await q("insert into zones values('fork-demo-campus','Bengaluru','Lakeside Campus',true)");
      await q("insert into nodes(id,zone_id,name,segment,active,capacity,pickup,latitude,longitude,density,permission,postal_code) values($1,'fork-demo-campus','Lakeside Campus · North Gate','campus',true,150,'North Gate kiosk, next to the library',12.97,77.59,100,true,'560068')",[DEMO_NODE]);
      await q("insert into kitchens values($1,'Marigold Kitchen · Lakeside',true,150,6500)",[DEMO_KITCHEN]);
      await q('insert into coverage values($1,$2,120)',[DEMO_KITCHEN,DEMO_NODE]);
      const [partner]=await q("insert into users(role,identity) values('restaurant','0000089999') on conflict(role,identity) do update set identity=excluded.identity returning id");
      await q("insert into memberships values($1,$2,'approved') on conflict(user_id) do update set kitchen_id=excluded.kitchen_id,status='approved'",[partner.id,DEMO_KITCHEN]);
      for(const [key,name] of dishes)await q("insert into menu values($1,$2,$3,'Made fresh for the campus lunch window.',0,true)",[key,DEMO_KITCHEN,name]);
      await q("insert into plans values('fork-demo-week',$1,'The Campus Lunch Plan','Five kitchen-made lunches, one familiar pickup point. Choose your dishes before the kitchen cutoff.',true)",[DEMO_NODE]);
      const [version]=await q("insert into versions(plan_id,version,price,weeks,dinner,rotation) values('fork-demo-week',1,59900,1,false,$1) returning id",[[0,1,2,0,1,2,0].map(i=>dishes[i][0])]);
      const today=dateInIndia(), service=datePlus(today,-1);
      const starts=service, ends=datePlus(starts,7);
      for(let i=0;i<100;i++){
        const [owner]=await q("insert into users(role,identity) values('customer',$1) on conflict(role,identity) do update set identity=excluded.identity returning id",[String(90000+i).padStart(10,'0')]);
        const schedule=i===0?[0,2,3,4,5]:[0];
        const entries=schedule.map((offset,j)=>({day:datePlus(starts,offset),slot:'lunch',menuId:dishes[j?j%3:i<48?0:i<76?1:2][0]}));
        const [draft]=await q('insert into drafts(owner,node_id,version_id,weeks,meals,schedule_start) values($1,$2,$3,1,$4,$5) returning id',[owner.id,DEMO_NODE,version.id,JSON.stringify(entries),starts]);
        const [sub]=await q('insert into subscriptions(owner,draft_id,node_id,version_id,price,starts,ends) values($1,$2,$3,$4,$5,$6,$7) returning id',[owner.id,draft.id,DEMO_NODE,version.id,11980*entries.length,starts,ends]);
        await q("insert into ledger(subscription_id,key,kind,units,paise) values($1,$1::uuid::text||':purchase','purchase',$2,$3)",[sub.id,entries.length,11980*entries.length]);
        for(const [j,entry] of entries.entries()){
          const skipped=i>=92||i===0&&j===3;
          const [m]=await q('insert into meals(subscription_id,owner,node_id,kitchen_id,menu_id,dish,day,slot,cutoff,allowance,status) values($1,$2,$3,$4,$5,$6,$7,$8,$9,11980,$10) returning id',[sub.id,owner.id,DEMO_NODE,DEMO_KITCHEN,entry.menuId,dishes.find(d=>d[0]===entry.menuId)![1],entry.day,entry.slot,cutoffFor(entry.day,entry.slot,150),skipped?'skipped':'scheduled']);
          await q("insert into ledger(subscription_id,meal_id,key,kind,units,paise) values($1,$2,$2::uuid::text||':reserve','reserve',-1,0)",[sub.id,m.id]);
          if(skipped)await q("insert into ledger(subscription_id,meal_id,key,kind,units,paise) values($1,$2,$2::uuid::text||':fixture-skip','skip',1,0)",[sub.id,m.id]);
        }
      }
      console.log(`Created the Lakeside demo for ${service} IST.`);
    });
  }finally{await closeDb();}
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
