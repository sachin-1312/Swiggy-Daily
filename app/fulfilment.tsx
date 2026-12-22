import Link from 'next/link';
import {notFound} from 'next/navigation';
import {ArrowRight,Check,ChefHat,Clock3,LockKeyhole,MapPin,PackageCheck,ShoppingBag,Truck,Utensils} from 'lucide-react';
import {query} from '@/lib/db';
import {DEMO_KITCHEN,DEMO_NODE,collectionCounts,manifest,runItems,runs} from '@/lib/journey';
import {windows} from '@/lib/operations';
import {formatTime,pickupAt} from '@/lib/rules';
import {Action} from './components';
import {CollectionSummary} from './collection-summary';
import {Badge,Empty,Title} from './ui';
import {PrintSheet,RefreshHandoff} from './workspace-controls';

type Search=Record<string,string|string[]|undefined>;
const str=(s:Search,key:string)=>typeof s[key]==='string'?s[key]:'';
export const dateTitle=(day:string)=>new Intl.DateTimeFormat('en-IN',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(day+'T00:00:00Z'));
const localClock=(date:Date)=>new Intl.DateTimeFormat('en-IN',{hour:'numeric',minute:'2-digit',timeZone:'Asia/Kolkata'}).format(date).toUpperCase();

type Window = Awaited<ReturnType<typeof windows>>[number];
const windowKey=(w:Window)=>[w.day,w.node_id,w.slot].join('/');

function MealWindow({w,now}:{w:Window;now:Date}){
  const details=w.locked_at?{created:w.locked_at,snapshot:w.snapshot as Record<string,number>,run_id:w.run_id}:null;
  const breakdown=details?.snapshot??((w.dishes??[]) as string[]).reduce<Record<string,number>>((counts,dish)=>{
    counts[dish]=(counts[dish]??0)+1;
    return counts;
  },{});
  const expected=details?Object.values(details.snapshot).reduce((a,b)=>a+b,0):w.scheduled;
  const scheduled=expected+w.skipped;
  const actionData={node:w.node_id,day:w.day,slot:w.slot};
  return <article className="service-window" aria-label={w.node+' '+w.slot+' window'}>
    <section className="lock-hero">
      <div className="row spread">
        <div><p className="j-kicker"><LockKeyhole size={15}/> Order lock</p><h2>{w.node}</h2><p>{dateTitle(w.day)} · {w.slot}</p></div>
        <Badge>{details?'Locked':'Scheduled'}</Badge>
      </div>
      <div className="lock-equation" aria-label={scheduled+' scheduled minus '+w.skipped+' skipped equals '+expected+' '+(details?'locked':'expected')}>
        <div><strong>{scheduled}</strong><span>Scheduled</span></div><b aria-hidden="true">−</b>
        <div><strong>{w.skipped}</strong><span>Skipped</span></div><b aria-hidden="true">=</b>
        <div><strong data-locked>{expected}</strong><span>{details?'Locked meals':'Expected meals'}</span></div>
      </div>
      <div className="lock-stamp row spread">
        <p>{details?'Lock recorded '+formatTime(details.created):'Scheduled cutoff '+formatTime(w.cutoff)}</p>
        {details?.run_id?<Link className="button secondary" href={'/restaurant/dispatch?run='+details.run_id}>Open packing & dispatch <ArrowRight size={17}/></Link>:
          details&&w.locked===expected&&expected>0?<Action op="run.start" hidden={actionData} label="Start preparing" quiet/>:
          !details&&w.scheduled>0&&w.cutoff<=now?<details>
            <summary>Lock orders</summary><p>Confirm {w.scheduled} meals for {w.node}.</p>
            <Action op="restaurant.window" hidden={{...actionData,change:'lock'}} label="Confirm order lock"/>
          </details>:null}
      </div>
    </section>
    <div className="journey-columns">
      <section className="panel j-card">
        <h2><Utensils size={20}/> {details?'Confirmed demand':'Dish forecast'}</h2>
        {expected>0?<div className="dish-rows">{Object.entries(breakdown).sort((a,b)=>b[1]-a[1]).map(([dish,count])=><div key={dish}><span>{dish}</span><strong>{count}</strong></div>)}</div>:<p>No portions to prepare for this window.</p>}
      </section>
      <section className="panel j-card collection-window">
        <h2><Clock3 size={20}/> Collection window</h2>
        <div className="window-flow">
          <div><strong>{localClock(w.cutoff)}</strong><span>Kitchen cutoff</span></div><ArrowRight size={19}/>
          <div><strong>{localClock(pickupAt(w.day,w.slot))}</strong><span>Campus pickup</span></div>
        </div>
        <p className="muted">India Standard Time · {dateTitle(w.day)}</p>
      </section>
    </div>
  </article>;
}

export async function RestaurantDashboard({kitchen,search}:{kitchen:string;search:Search}){
  const [{now,today}]=await query<{now:Date;today:string}>("select statement_timestamp() now,(statement_timestamp() at time zone 'Asia/Kolkata')::date::text today");
  const requested=str(search,'day'), node=str(search,'node');
  const explicitDay=/^[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}$/.test(requested)&&Number.isFinite(Date.parse(requested))&&new Date(requested).toISOString().slice(0,10)===requested?requested:'';
  const day=explicitDay||today;
  const [scopes,rows,offerings]=await Promise.all([
    query<{id:string;name:string}>('select n.id,n.name from nodes n join coverage c on c.node_id=n.id where c.kitchen_id=$1 order by n.name',[kitchen]),
    windows(kitchen,day,node),
    query<{dinner:boolean}>(`select distinct v.dinner from plans p
      join coverage c on c.node_id=p.node_id and c.kitchen_id=$1
      join lateral (select dinner,rotation from versions where plan_id=p.id order by version desc limit 1) v on true
      where p.active and ($2='' or p.node_id=$2)
        and exists (select 1 from menu m where m.kitchen_id=$1 and m.active and m.id=any(v.rotation))`,[kitchen,node]),
  ]);
  const slots=(['lunch','dinner'] as const).filter(slot=>rows.some(w=>w.slot===slot)||offerings.some(p=>slot==='lunch'||p.dinner));
  const slot=slots.find(slot=>slot===str(search,'slot'));
  const view=(slot?:string)=>{
    const params=new URLSearchParams();
    if(explicitDay)params.set('day',explicitDay);
    if(node)params.set('node',node);
    if(slot)params.set('slot',slot);
    return params.size?'/restaurant?'+params:'/restaurant';
  };
  return <><RefreshHandoff/><Title eyebrow="Kitchen overview" title="Restaurant dashboard" description="Review demand, cutoffs and pickups for each meal service." actions={<Link href="/restaurant/dispatch" className="button secondary"><Truck size={17}/> Packing & dispatch</Link>}/>
    <form className="panel j-filters service-filters" action="/restaurant" key={day+node}><label>Service date<input type="date" name="day" defaultValue={day}/></label><label>Pickup point<select name="node" defaultValue={node}><option value="">All assigned points</option>{scopes.map(n=><option key={n.id} value={n.id}>{n.name}</option>)}</select></label><button className="button secondary">Apply filters</button></form>
    <div className="row spread service-day"><div><h2>{day===today?'Today · ':''}<time dateTime={day}>{dateTitle(day)}</time></h2><p>Service date · India Standard Time</p></div>{explicitDay&&<Link className="text-link" href={'/restaurant'+(node?'?'+new URLSearchParams({node}):'')}>Back to today</Link>}</div>
    {slots.length>0&&<nav className="filter-chips service-tabs" aria-label="Meal service">
      <Link href={view()} aria-current={!slot?'true':undefined}>All meals</Link>
      {slots.map(service=><Link key={service} href={view(service)} aria-current={slot===service?'true':undefined}><span>{service==='lunch'?'Lunch':'Dinner'}</span><span className="service-tab-count">{rows.filter(w=>w.slot===service).reduce((count,w)=>count+w.scheduled+w.committed,0)}</span></Link>)}
    </nav>}
    <div className="stack service-windows">{(slot?[slot]:slots).map(service=>{
      const mealWindows=rows.filter(w=>w.slot===service);
      const label=service==='lunch'?'Lunch':'Dinner';
      return <section key={service} className="stack" aria-label={label+' service'}><h2>{label}</h2>
        {mealWindows.length?mealWindows.map(w=><MealWindow key={windowKey(w)} w={w} now={now}/>):<Empty>No {service} meals scheduled for this date and pickup selection.</Empty>}
      </section>;
    })}{!slots.length&&<Empty>No meal windows for this date and pickup selection. Choose another service date to see past or upcoming orders.</Empty>}</div>
  </>;
}

export async function RunWorkspace({kitchen,search,mode}:{kitchen:string|null;search:Search;mode:'dispatch'|'pickup'|'admin'}){
  const route=mode==='admin'?'/admin/deliveries':'/restaurant/'+mode;
  const available=await runs(kitchen),requested=str(search,'run');
  const preferred=mode!=='dispatch'&&process.env.APP_MODE==='demo'?available.find(r=>r.node_id==='campus-demo-handoff'):undefined;
  const run=requested?available.find(r=>r.id===requested):preferred??available[0];
  const title=mode==='dispatch'?'Packing & dispatch':mode==='pickup'?'Campus pickup':'Campus handoff';
  if(!run)return <><Title title={title} description={requested?'This run is unavailable in your workspace.':'Your meal runs appear here once preparation begins.'}/><Empty>{mode==='admin'?<Link href="/admin/deliveries?legacy=1">Open existing deliveries</Link>:<div className="stack"><Link href="/restaurant">Open restaurant dashboard</Link>{mode==='dispatch'&&<Link href="/restaurant/dispatch?legacy=1">Open existing drops</Link>}</div>}</Empty></>;
  const [items,[lock],counts]=await Promise.all([
    mode==='dispatch'?runItems(run.id):[],
    query<{created:Date}>('select created from locks where (kitchen_id,node_id,day,slot)=($1,$2,$3,$4)',[run.kitchen_id,run.node_id,run.service_day,run.slot]),
    collectionCounts(run.id,kitchen),
  ]);
  if(!counts)notFound();
  const list=manifest(items).sort((a,b)=>b.count-a.count);
  const {pending}=counts;
  const packed=list.reduce((sum,row)=>sum+row.packed,0);
  const steps=[['Orders locked',lock.created],['Preparing',run.prepared_at],['Packed',run.packed_at],['Dispatched',run.dispatched_at],['At campus',run.arrived_at],['Collected',run.completed_at]] as const;
  const current=steps.findIndex(([,stamp],i)=>stamp&&!steps[i+1]?.[1]);
  return <>{mode!=='pickup'&&<RefreshHandoff/>}<Title eyebrow={mode==='admin'?'ADMIN OPERATIONS':'RESTAURANT OPERATIONS'} title={title} description={run.node+' · '+dateTitle(run.service_day)+' · '+run.slot+' · '+run.kitchen} actions={mode==='dispatch'?<Link className="button secondary" href={'/restaurant/pickup?run='+run.id}><MapPin size={17}/>Campus pickup</Link>:mode==='pickup'?<Link className="button secondary" href={'/restaurant/dispatch?run='+run.id}>Packing & dispatch</Link>:<Link className="button secondary" href="/admin/deliveries?legacy=1">Existing deliveries</Link>}/>
    {available.length>1&&<nav className="filter-chips run-switch" aria-label="Meal runs">{available.map(r=><Link key={r.id} aria-current={r.id===run.id?'true':undefined} href={route+'?run='+r.id}>{dateTitle(r.service_day)} · {r.node} · {r.slot}</Link>)}</nav>}
    <section className="run-timeline panel" aria-label="Meal run progress"><ol>{steps.map(([name,stamp],i)=><li key={name} data-done={!!stamp} aria-current={i===current?'step':undefined}><span>{stamp?<Check size={16}/>:i+1}</span><strong>{name}</strong><small>{stamp?formatTime(stamp):'Pending'}</small></li>)}</ol></section>
    {mode==='dispatch'?<div className="journey-columns"><section className="panel j-card"><div className="row spread"><h2><PackageCheck size={21}/>Packing manifest</h2><Badge>{run.packed_at?'Packed':'Preparing'}</Badge></div><p><strong className="packed-total">{packed}/{items.length} packed</strong><small> · {run.drops} route drops</small></p>
      {!run.packed_at?<Action op="run.advance" hidden={{id:run.id,step:'pack'}} label="Confirm packed totals"><div className="dish-rows">{list.map(row=><label className="pack-row" key={row.id}><span>{row.dish}<small>{row.count} required</small></span><input name={'qty:'+row.id} type="number" min={0} max={row.count} required aria-label={row.dish+' packed quantity'}/></label>)}</div></Action>:<><div className="dish-rows">{list.map(row=><div key={row.id}><span>{row.dish}</span><strong>{row.packed} / {row.count}</strong></div>)}</div>{!run.dispatched_at?<Action op="run.advance" hidden={{id:run.id,step:'dispatch'}} label="Dispatch meal run"/>:<p className="muted">{pending>0&&run.arrived_at?String(pending)+' awaiting collection · ':''}{run.arrived_at?'Arrival recorded.':'The campus operator records arrival.'}</p>}</>}
    </section><section className="panel j-card meal-labels"><div className="row spread"><h2><ShoppingBag size={21}/> Bag labels</h2><PrintSheet/></div><p>Run {run.id.slice(0,8).toUpperCase()} · {run.slot==='lunch'?'12:00 PM':'8:00 PM'} IST pickup</p><div className="bag-stack">{list.map((row,i)=><div className="bag-label" key={row.id}><ShoppingBag size={22}/><div><strong>{row.dish}</strong><small>{run.node} · {dateTitle(run.service_day)}</small></div><span>{String(i+1).padStart(2,'0')} <b>×{row.count}</b></span></div>)}</div></section></div>:
    <div className="journey-columns">
      <section className="panel j-card">
        <h2><MapPin size={22}/> Campus collection</h2><p>{run.node}</p>
        <CollectionSummary key={run.id} initial={counts} runId={mode==='pickup'?run.id:undefined}/>
        <p className="muted">{run.arrived_at?'Arrived '+formatTime(run.arrived_at):'Collection opens when the campus operator records arrival.'}</p>
      </section>
      <section className="panel j-card"><h2><ChefHat size={21}/>{mode==='admin'?'Pickup controls':'Handoff details'}</h2>{mode==='admin'&&run.dispatched_at&&!run.arrived_at?<Action op="run.advance" hidden={{id:run.id,step:'arrive'}} label="Record arrival at campus"/>:mode==='admin'&&run.arrived_at&&!run.completed_at?<><Action op="run.collect" hidden={{id:run.id}} label="Confirm collection"><label>Customer pickup code<input name="code" autoComplete="off" maxLength={16} required/></label></Action>{process.env.APP_MODE==='demo'&&process.env.NODE_ENV==='development'&&run.kitchen_id===DEMO_KITCHEN&&run.node_id===DEMO_NODE&&<details><summary>Complete remaining pickups</summary>{pending>1&&<Action op="run.demo-collect" hidden={{id:run.id,leave:1}} label="Collect all except one meal" quiet/>}<Action op="run.demo-collect" hidden={{id:run.id}} label="Collect remaining meals" quiet/></details>}</>:<p>{run.completed_at?'Completed '+formatTime(run.completed_at):run.arrived_at?'Campus operator verifies individual codes.':'Campus pickup follows dispatch and arrival.'}</p>}</section>
    </div>}
  </>;
}
