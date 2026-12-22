import {loadEnvConfig} from '@next/env';
import {readFile,readdir} from 'node:fs/promises';
import {hash} from 'bcryptjs';

loadEnvConfig(process.cwd());
async function main() {
  if (!process.env.DATABASE_URL) throw new Error('Set DATABASE_URL first.');
  const {query,transaction,closeDb} = await import('../lib/db');
  try {
    const command=process.argv[2];
    if(command==='migrate') {
      await query('create table if not exists migrations(name text primary key)');
      for(const file of (await readdir('db')).filter(x=>x.endsWith('.sql')).sort()) {
        await transaction(async c=>{
          await c.query('select pg_advisory_xact_lock(912040)');
          if((await query('select 1 from migrations where name=$1',[file],c)).length) return;
          await c.query(await readFile('db/'+file,'utf8'));
          await c.query('insert into migrations values($1)',[file]);
          console.log('Applied '+file);
        });
      }
      return;
    }
    if(command==='reconcile') {
      const {lockDue}=await import('../lib/operations');
      console.log('Committed windows:',await lockDue());
      return;
    }
    if(command!=='seed' || process.env.APP_MODE!=='demo') throw new Error('Seed requires APP_MODE=demo.');
    const {cutoffFor,dateInIndia,datePlus}=await import('../lib/rules');
    await transaction(async c=>{
      const run=(sql:string,values:unknown[]=[])=>query(sql,values,c);
      await run("insert into zones values ('north','Bengaluru','Campus North',true),('central','Bengaluru','Central Bengaluru',true) on conflict do nothing");
      const nodes=[
        ['hostel','north','Campus North · Hostel A','campus',true,120,'Pick up at the Hostel A reception.'],
        ['canteen','north','Campus North · Canteen','campus',true,80,'Pick up at the canteen counter.'],
        ['pg','central','PG Central · Gate','pg',true,60,'Collect from the lobby desk.'],
        ['office','central','Office Park · Lobby','office',true,85,'Collect from the lobby lunch desk.'],
        ['waitlist','central','Lakeview Residences','pg',false,40,'Service is being evaluated.']
      ];
      for(const n of nodes) await run('insert into nodes values($1,$2,$3,$4,$5,$6,$7,12.9716,77.5946,10,$5) on conflict do nothing',n);
      for(const [node,pin] of [['hostel','560068'],['canteen','560068'],['pg','560076'],['office','560029'],['waitlist','560078']]) {
        await run('update nodes set postal_code=$2 where id=$1 and postal_code is null',[node,pin]);
      }
      for(const [id,name] of [['a','Marigold Kitchen'],['b','Copper Tiffin'],['c','Little Millet'],['backup','Curry Courtyard']]) {
        await run('insert into kitchens values($1,$2,true,150,6500) on conflict do nothing',[id,name]);
        for(const n of nodes.filter(x=>x[4])) await run('insert into coverage values($1,$2,$3) on conflict do nothing',[id,n[0],n[5]]);
        await run("insert into menu values($1,$2,$3,'Served with seasonal vegetables and steamed rice.',0,true),($4,$2,$5,'Paneer, roti and a seasonal side.',3000,true) on conflict do nothing",[id+'-dal',id,id==='b'?'Chana masala bowl':id==='c'?'Millet and sabzi': 'Homestyle dal thali',id+'-paneer','Paneer lunch box']);
        if(id==='backup')continue;
        for(const n of nodes.filter(x=>x[4])) {
          for(const [suffix,title,price,weeks,dinner] of [['weekly','Weekday lunch',59900,1,false],['monthly','Four-week lunch & dinner',459900,4,true]] as const) {
            const key=n[0]+'-'+id+'-'+suffix;
            await run('insert into plans values($1,$2,$3,$4,true) on conflict do nothing',[key,n[0],name+' · '+title,'Scheduled meals prepared by '+name+'.']);
            await run('insert into versions(plan_id,version,price,weeks,dinner,rotation) values($1,1,$2,$3,$4,array_fill($5::text,array[7])) on conflict do nothing',[key,price,weeks,dinner,id+'-dal']);
          }
        }
      }
      for(const n of nodes.filter(x=>x[4])) {
        const offers=n[3]==='office'?[['office','Office Lunch',399900,4,false],['value','Weekday Lunch',99900,1,false],['shahi','Shahi Plan',799900,4,true],['ghar','Ghar Ka Khana',349900,4,false]]:[['value','Value Pack',49900,1,false],['ghar','Ghar Ka Khana',249900,4,false],['saver','Daily Saver',399900,4,true],['shahi','Shahi Plan',799900,4,true]];
        for(const [slug,name,price,weeks,dinner] of offers) {
          const p=n[0]+'-'+slug;
          await run('insert into plans values($1,$2,$3,$4,true) on conflict do nothing',[p,n[0],name,'Rotating partner kitchens and a scheduled pickup near you.']);
          await run("insert into versions(plan_id,version,price,weeks,dinner,rotation) values($1,1,$2,$3,$4,array['a-dal','a-dal','a-dal','b-dal','b-dal','b-dal','c-dal']) on conflict do nothing",[p,price,weeks,dinner]);
        }
      }
      for(const [role,id] of [['customer','0000000001'],['restaurant','0000000002'],['restaurant','0000000003'],['customer','0000000004']]) {
        await run('insert into users(role,identity) values($1,$2) on conflict do nothing',[role,id]);
      }
      await run("insert into memberships select id,case when identity='0000000002' then 'a' else 'b' end,case when identity='0000000002' then 'approved' else 'pending' end from users where role='restaurant' and identity in ('0000000002','0000000003') on conflict do nothing");
      const admin=process.env.ADMIN_BOOTSTRAP_ID, password=process.env.ADMIN_BOOTSTRAP_PASSWORD;
      if(admin && password) {
        if(password.length<12||Buffer.byteLength(password)>72) throw new Error('Admin password must be at least 12 characters and at most 72 bytes.');
        await run("insert into users(role,identity,password_hash) values('admin',$1,$2) on conflict(role,identity) do update set password_hash=excluded.password_hash",[admin.toLowerCase(),await hash(password,12)]);
      }
      const owner=(await run("select id from users where identity='0000000004' and role='customer'"))[0].id;
      if(!(await run('select 1 from subscriptions where owner=$1',[owner])).length) {
        const draft=(await run("insert into drafts(owner,node_id,weeks,meals) values($1,'hostel',1,'[]') returning id",[owner]))[0].id;
        const previous=datePlus(dateInIndia(),-1), tomorrow=datePlus(dateInIndia(),1);
        const sub=(await run("insert into subscriptions(owner,draft_id,node_id,price,starts,ends) values($1,$2,'hostel',19960,$3,$4) returning id",[owner,draft,previous,datePlus(previous,7)]))[0].id;
        await run("insert into ledger(subscription_id,key,kind,units,paise) values($1,$2,'purchase',2,19960)",[sub,sub+':purchase']);
        for(const day of [previous,tomorrow]){
          const mid=(await run("insert into meals(subscription_id,owner,node_id,kitchen_id,menu_id,dish,day,slot,cutoff,allowance) values($1,$2,'hostel','a','a-dal','Homestyle dal thali',$3,'lunch',$4,9980) returning id",[sub,owner,day,cutoffFor(day,'lunch',150)]))[0].id;
          await run("insert into ledger(subscription_id,meal_id,key,kind,units,paise) values($1,$2,$3,'reserve',-1,0)",[sub,mid,mid+':reserve']);
        }
      }
    });
    console.log('Demo locations, plans, accounts and sample windows ready.');
  } finally { await closeDb(); }
}
main().catch(error=>{ console.error(error instanceof Error?error.message:'Database command failed'); process.exitCode=1; });

