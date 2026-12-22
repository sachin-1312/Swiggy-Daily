import {notFound} from 'next/navigation';
import Link from 'next/link';
import {Children,cloneElement,isValidElement,type ReactElement,type ReactNode} from 'react';
import {ArrowUpRight,CalendarDays,ChefHat,ClipboardList,Clock3,MapPin,MessagesSquare,PackageCheck,TriangleAlert,Truck,Utensils,type LucideIcon} from 'lucide-react';
import {phoneIdentity,type Principal} from '@/lib/auth';
import {query} from '@/lib/db';
import {locations} from '@/lib/customer';
import {batches,windows} from '@/lib/operations';
import {collectionCost,dateInIndia,datePlus,formatTime,rupees} from '@/lib/rules';
import {Action} from './components';
import {Badge,Empty,Title} from './ui';
import {PrintSheet,RefreshHandoff} from './workspace-controls';

type Search=Record<string,string|string[]|undefined>;
type Row=Record<string, unknown>;
function Table({headers,children}:{headers:string[];children:React.ReactNode}){
  const rows=Children.map(children,row=>{
    if(!isValidElement<{children?:ReactNode}>(row)||row.type!=='tr')return row;
    return cloneElement(row,undefined,Children.map(row.props.children,(cell,i)=>{
      if(!isValidElement(cell)||cell.type!=='td')return cell;
      return cloneElement(cell as ReactElement<{'data-column'?:string}>,{'data-column':headers[i]});
    }));
  });
  return <div className="table-wrap responsive-table"><table role="table"><thead><tr>{headers.map(h=><th key={h} scope="col">{h}</th>)}</tr></thead><tbody>{rows}</tbody></table></div>;
}
function Fields({items}:{items:[string,string,(string|number)?,string?][]}){
  return <div className="form-grid">{items.map(([key,label,value,type])=><label key={key}>{label}<input name={key} defaultValue={value??''} type={type??'text'} required/></label>)}</div>;
}
function Choice({name,label,items,value}:{name:string;label:string;items:{id:string;name:string}[];value?:string}){
  return <label>{label}<select name={name} defaultValue={value} required={!items.some(i=>i.id==='')}>{items.map(i=><option value={i.id} key={i.id}>{i.name}</option>)}</select></label>;
}
function describeDishes(dishes:string[]|null){return Object.entries((dishes??[]).reduce<Record<string,number>>((a,d)=>(a[d]=(a[d]??0)+1,a),{})).map(([dish,n])=>dish+' × '+n).join(', ');}
async function KitchenBoard({kitchen,search}:{kitchen:string;search:Search}){
  const day=typeof search.day==='string'?search.day:'';
  const node=typeof search.node==='string'?search.node:'';
  const selected=typeof search.lane==='string'?search.lane:'';
  const [rows,scopes]=await Promise.all([windows(kitchen,day,node),query<{id:string;name:string}>('select n.id,n.name from coverage c join nodes n on n.id=c.node_id where c.kitchen_id=$1 order by n.name',[kitchen])]);
  const lanes=[
    {id:'scheduled',label:'Scheduled',icon:CalendarDays,rows:rows.filter(r=>r.scheduled>0),empty:'No windows awaiting cutoff.'},
    {id:'kitchen',label:'In kitchen',icon:ChefHat,rows:rows.filter(r=>r.locked>0||r.preparing>0),empty:'No meals in preparation.'},
    {id:'handoff',label:'Handoff',icon:Truck,rows:rows.filter(r=>r.packed>0),empty:'No packed meals awaiting dispatch.'},
  ];
  const first=lanes.find(l=>l.rows.length)?.id??'scheduled';
  const mobile=lanes.some(l=>l.id===selected)?selected:first;
  const laneHref=(lane:string)=>'/restaurant/orders?'+new URLSearchParams({...(day?{day}:{}),...(node?{node}:{}),lane}).toString();
  return <section className="kitchen-board" aria-label="Meal window board">
    <form className="panel board-filters" action="/restaurant/orders">
      <label>Service date<input type="date" name="day" defaultValue={day}/></label>
      <Choice name="node" label="Pickup point" items={[{id:'',name:'All assigned pickup points'},...scopes]} value={node}/>
      <button className="button secondary">Filter</button>{(day||node)&&<Link className="text-link" href="/restaurant/orders">Clear filters</Link>}
      <Link className="text-link board-dispatch" href="/restaurant/dispatch">Dispatch <ArrowUpRight size={16}/></Link>
    </form>
    <nav className="filter-chips lane-tabs" aria-label="Meal window status">{lanes.map(l=><Link key={l.id} href={laneHref(l.id)} aria-current={mobile===l.id?'true':undefined}>{l.label} <span>{l.rows.length}</span></Link>)}</nav>
    <div className="board-columns">{lanes.map(l=><section key={l.id} className="board-lane" data-mobile-selected={mobile===l.id}>
      <div className="lane-heading"><l.icon size={18}/><h2>{l.label}</h2><span>{l.rows.length}</span></div>
      {l.rows.length?l.rows.map(w=>{
        const due=new Date(w.cutoff)<=new Date();
        const action=l.id==='scheduled'?(due?['lock','Lock orders']:null):l.id==='kitchen'?(w.locked>0?['prepare','Start preparing']:['pack','Mark packed']):null;
        return <article key={[w.node_id,w.day,w.slot].join('/')} className="window-card" data-window={l.id}>
          <div className="row spread"><span className="window-date">{w.day} · {w.slot}</span><Badge>{l.id==='scheduled'?(due?'Pending':'Scheduled'):l.id==='handoff'?'Packed':w.preparing?'Preparing':'Locked'}</Badge></div>
          <h3>{w.node}</h3>
          <p className="window-cutoff"><Clock3 size={15}/> Cutoff {formatTime(w.cutoff)}</p>
          <div className="window-counts"><div><strong data-scheduled>{w.scheduled}</strong><span>Scheduled</span></div><div><strong>{w.committed}</strong><span>Committed</span></div><div><strong>{w.skipped}</strong><span>Skipped</span></div></div>
          <details><summary>Dish breakdown</summary><p>{describeDishes(w.dishes)||'No active dishes in this window.'}</p></details>
          <div className="window-actions">{action?<Action op="restaurant.window" hidden={{node:w.node_id,day:w.day,slot:w.slot,change:action[0]}} label={action[1]}/>:l.id==='handoff'?<Link className="button secondary" href="/restaurant/dispatch">Go to dispatch</Link>:<p>Lock opens at the published cutoff.</p>}</div>
        </article>;
      }):<div className="lane-empty">{l.empty}</div>}
    </section>)}</div>
  </section>;
}
async function WindowTable({kitchen,search}:{kitchen:string;search:Search}){
  const date=typeof search.day==='string'?search.day:'',node=typeof search.node==='string'?search.node:'';
  const rows=await windows(kitchen,date,node);
  const scopes=await query<{id:string;name:string}>('select n.id,n.name from coverage c join nodes n on n.id=c.node_id where c.kitchen_id=$1 order by n.name',[kitchen]);
  return <section className="panel stack">
    <div className="row spread"><h2>Meal windows</h2><form className="row filters" action=""><label>Service date<input type="date" name="day" defaultValue={date}/></label><Choice label="Pickup point" name="node" items={[{id:'',name:'All assigned pickup points'},...scopes]} value={node}/><button className="button secondary">Filter</button></form></div>
    {rows.length?<Table headers={['Window','Cutoff','Scheduled','Committed','Skipped','Dishes','Preparation']}>{rows.map(w=><tr key={[w.node_id,w.day,w.slot].join()}><td><strong>{w.node}</strong><br/>{w.day} · {w.slot}</td><td>{formatTime(w.cutoff)}</td><td>{w.scheduled}</td><td>{w.committed}</td><td>{w.skipped}</td><td>{describeDishes(w.dishes)||'—'}</td><td><div className="stack">
      {w.scheduled>0&&new Date(w.cutoff)<=new Date()&&<Action op="restaurant.window" hidden={{node:w.node_id,day:w.day,slot:w.slot,change:'lock'}} label="Lock orders" quiet/>}
      {w.locked>0&&<Action op="restaurant.window" hidden={{node:w.node_id,day:w.day,slot:w.slot,change:'prepare'}} label="Start preparing" quiet/>}
      {w.preparing>0&&<Action op="restaurant.window" hidden={{node:w.node_id,day:w.day,slot:w.slot,change:'pack'}} label="Mark packed" quiet/>}
    </div></td></tr>)}</Table>:<Empty>No matching meal windows.</Empty>}
    <p className="muted">Scheduled quantities are the current forecast. Committed quantities reflect the published lock.</p>
  </section>;
}
async function BatchTable({admin,kitchen}:{admin:boolean;kitchen:string|null}){
  const rows=await batches(kitchen);
  const next:Record<string,[string,string]>={assigned:['pickup','Mark picked up'],picked_up:['transit','Mark in transit'],in_transit:['arrive','Mark at pickup point'],delayed:['transit','Resume transit'],at_node:['close','Close batch']};
  return <div className="stack">
    {admin&&<div className="panel"><h2>Group locked meals</h2><Action op="admin.group" label="Create delivery drops"><Fields items={[[ 'capacity','Maximum packages per drop',20,'number'],['cost','Assumed cost per drop (₹)',120,'number']]}/></Action></div>}
    {!rows.length&&<Empty>No batches have been created.</Empty>}
    {rows.map(b=><section className="panel stack" key={b.id}>
      <div className="row spread"><div><h2>{b.kitchen} → {b.node}</h2><p>{b.day_label} · {b.slot} · {b.quantity} packages · {b.collected} collected</p></div><Badge>{b.status}</Badge></div>
      <p>Rider: {b.rider??'Unassigned'}{b.incident?' · '+b.incident:''}</p>
      <details><summary>Package manifest</summary><Table headers={['Package','Dish','Status']}>{(b.manifest as {id:string;dish:string;status:string}[]).map(m=><tr key={m.id}><td>{m.id.slice(0,8)}</td><td>{m.dish}</td><td><Badge>{m.status}</Badge></td></tr>)}</Table></details>
      {admin&&['planned','assigned'].includes(b.status)&&<Action op="batch.change" hidden={{role:'admin',id:b.id,change:'assign'}} label="Assign rider"><label>Rider label<input name="value" defaultValue={b.rider??''} placeholder="Rider A" required/></label></Action>}
      {next[b.status]&&(admin||b.status==='assigned')&&<Action op="batch.change" hidden={{role:admin?'admin':'restaurant',id:b.id,change:next[b.status][0]}} label={next[b.status][1]} quiet/>}
      {admin&&b.status==='at_node'&&<Action op="batch.collect" hidden={{id:b.id}} label="Confirm collection"><label>Customer pickup code<input name="code" minLength={16} maxLength={16} required/></label></Action>}
      {admin&&['assigned','picked_up','in_transit'].includes(b.status)&&<details><summary>Report a delay</summary><Action op="batch.change" hidden={{role:'admin',id:b.id,change:'delay'}} label="Flag delay" quiet><label>Customer update<input name="value" required maxLength={240}/></label></Action></details>}
      {admin&&!['closed','failed'].includes(b.status)&&<details><summary>Report failed delivery</summary><Action op="batch.change" hidden={{role:'admin',id:b.id,change:'fail'}} label="Flag failed delivery" quiet><label>Reason<input name="value" required maxLength={240}/></label></Action></details>}
    </section>)}
  </div>;
}
async function Cases({user,reference=''}:{user:Principal;reference?:string}){
  const admin=user.role==='admin';
  const cases=await query('select * from cases where ($1::text is null or kitchen_id=$1) and ($2::text is null or id::text=$2) order by created desc limit 100',[admin?null:user.kitchen_id,reference||null]);
  return <div className="stack">{reference&&<Link href="/admin/support" className="text-link back-link">← All support cases</Link>}{!admin&&<section className="panel"><h2>Raise an issue or change request</h2><Action op="case.report" hidden={{role:'restaurant'}} label="Send to administrator"><label>Issue or request<textarea name="detail" maxLength={500} required/></label></Action></section>}
    {cases.length?cases.map(c=><section className="panel stack" key={c.id}><div className="row spread"><strong>Case {c.id.slice(0,8)}</strong><Badge>{c.status}</Badge></div><p>{c.detail}</p>{c.resolution&&<p>{c.resolution}</p>}{admin&&c.status==='open'&&<Action op="case.resolve" hidden={{id:c.id}} label="Resolve case"><label>Resolution<select name="decision"><option value="note">Record resolution</option><option value="credit">Restore a failed meal credit</option><option value="refund">Record a failed meal adjustment</option></select></label><label>Reason<input name="reason" required maxLength={300}/></label></Action>}</section>):<Empty>No cases.</Empty>}
  </div>;
}
function Stat({title,value,icon:Icon,period,href}:{title:string;value:string|number;icon?:LucideIcon;period?:string;href?:string}){
  const body=<><div className="metric-label">{Icon&&<Icon size={17}/>}<span>{title}</span>{href&&<ArrowUpRight size={15} className="metric-arrow"/>}</div><strong>{value}</strong>{period&&<small>{period}</small>}</>;
  return href?<Link href={href} className="panel metric-card metric-link">{body}</Link>:<div className="panel metric-card">{body}</div>;
}
function MealVolume({days}:{days:{day:string;count:number}[]}){
  const peak=Math.max(1,...days.map(d=>d.count));
  const labels=new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',timeZone:'UTC'});
  return <section className="panel volume-panel stack"><div><h2>Meal volume</h2><p>Scheduled and committed · 7 days · IST</p></div>
    <div className="volume-chart" aria-hidden="true">{days.map(d=><div className="volume-column" key={d.day}><strong>{d.count}</strong><div className="volume-track"><span style={{height:Math.max(2,d.count/peak*100)+'%'}}/></div><small>{labels.format(new Date(d.day+'T12:00:00Z'))}</small></div>)}</div>
    <details><summary>View data table</summary><Table headers={['Service date','Meals']}>{days.map(d=><tr key={d.day}><td>{d.day}</td><td>{d.count}</td></tr>)}</Table></details>
  </section>;
}
const headings:Record<string,string>={overview:'Overview',orders:'Meal orders',prep:'Prep sheets',menus:'Contracted menu',capacity:'Kitchen capacity',dispatch:'Dispatch',issues:'Kitchen issues',zones:'Zones and pickup points',restaurants:'Restaurant partners',plans:'Plans and price versions',subscriptions:'Subscriptions',deliveries:'Consolidated deliveries',support:'Support cases',analytics:'Delivery economics',audit:'Audit trail',integrations:'Food MCP integration'};
export async function Operations({user,section,search}:{user:Principal;section:string;search:Search}){
  const admin=user.role==='admin';
  if(!(admin?['overview','zones','restaurants','plans','subscriptions','deliveries','support','analytics','audit','integrations']:['overview','orders','prep','menus','capacity','dispatch','issues']).includes(section))notFound();
  let content:React.ReactNode;
  if(!admin){
    const kitchen=user.kitchen_id!;
    if(section==='orders'){
      content=<KitchenBoard kitchen={kitchen} search={search}/>;
    }else if(section==='prep'){
      const day=typeof search.day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(search.day)?search.day:'';
      const rows=await query(`select n.name node,m.day::text service_day,m.slot,m.dish,m.status,count(*)::int quantity
        from meals m join nodes n on n.id=m.node_id where m.kitchen_id=$1 and ($2='' or m.day::text=$2)
        and m.status in ('locked','preparing','packed') group by n.name,m.day,m.slot,m.dish,m.status
        order by m.day,m.slot,n.name,m.dish,m.status`,[kitchen,day]);
      content=<div className="stack prep-sheet"><form action="/restaurant/prep" className="panel board-filters hide-print"><label>Service date<input type="date" name="day" defaultValue={day}/></label><button className="button secondary">Filter</button><Link className="text-link" href="/restaurant/orders">Order board</Link></form>
        <section className="panel stack"><div className="row spread"><div><h2>Confirmed portions</h2><p>{day||'All listed service dates'} · Locked, preparing, and packed meals</p></div>{rows.length>0&&<PrintSheet/>}</div>
        {rows.length?<Table headers={['Service date','Meal','Pickup point','Dish','Stage','Portions']}>{rows.map(r=><tr key={[r.service_day,r.slot,r.node,r.dish,r.status].join('|')}><td>{r.service_day}</td><td>{r.slot}</td><td>{r.node}</td><td>{r.dish}</td><td><Badge>{r.status}</Badge></td><td>{r.quantity}</td></tr>)}</Table>:<Empty>No confirmed portions for this selection.</Empty>}</section></div>;
    }else if(section==='overview'){
      const rows=await windows(kitchen,'','');
      const today=dateInIndia();
      const next=rows.find(r=>r.scheduled>0&&new Date(r.cutoff)>new Date());
      content=<div className="stack">
        <div className="metrics-grid"><Stat title="Scheduled meals" icon={CalendarDays} value={rows.reduce((s,r)=>s+r.scheduled,0)} period="Across listed windows" href="/restaurant/orders"/><Stat title="Committed meals" icon={ClipboardList} value={rows.reduce((s,r)=>s+r.committed,0)} period="Across listed windows" href="/restaurant/orders"/><Stat title="In preparation" icon={ChefHat} value={rows.reduce((s,r)=>s+r.preparing,0)} period="Across listed windows" href="/restaurant/orders?lane=kitchen"/><Stat title="Packed for handoff" icon={PackageCheck} value={rows.reduce((s,r)=>s+r.packed,0)} period="Across listed windows" href="/restaurant/dispatch"/></div>
        <div className="dashboard-grid"><MealVolume days={Array.from({length:7},(_,i)=>{const day=datePlus(today,i);return {day,count:rows.filter(r=>r.day===day).reduce((sum,r)=>sum+r.scheduled+r.committed,0)};})}/><section className="panel attention-panel stack"><h2>Next cutoff</h2>{next?<><Badge>Scheduled</Badge><strong>{next.node}</strong><p>{formatTime(next.cutoff)}</p></>:<p>No upcoming cutoff in listed windows.</p>}<Link className="text-link" href="/restaurant/orders">View order board <ArrowUpRight size={16}/></Link></section></div>
      </div>;
    }else if(section==='menus'){
      const items=await query('select * from menu where kitchen_id=$1 order by name',[kitchen]);
      content=<div className="inventory-layout"><section className="panel stack"><h2>Kitchen items</h2>{items.length?<Table headers={['Item','Availability','Upgrade']}>{items.map(m=><tr key={m.id}><td><div className="inventory-name"><span className="icon-block"><Utensils size={18}/></span><div><strong>{m.name}</strong><p>{m.description}</p></div></div></td><td><Badge>{m.active?'Available':'Unavailable'}</Badge></td><td>{m.upgrade?rupees(m.upgrade):'Included'}</td></tr>)}</Table>:<Empty>No menu items assigned to this kitchen.</Empty>}</section><section className="panel"><h2>Propose a menu change</h2><Action op="case.report" hidden={{role:'restaurant'}} label="Request review"><label>Proposed change<textarea name="detail" required/></label></Action></section></div>;
    }else if(section==='capacity'){
      const scopes=await query('select n.name,c.capacity,k.lead from coverage c join nodes n on n.id=c.node_id join kitchens k on k.id=c.kitchen_id where c.kitchen_id=$1',[kitchen]);
      content=<div className="stack"><div className="grid three">{scopes.map(s=><div className="panel" key={s.name}><h2>{s.name}</h2><p>{s.capacity} meals per window · {s.lead} minutes lead</p></div>)}</div><WindowTable kitchen={kitchen} search={search}/><div className="panel"><h2>Request a capacity change</h2><Action op="case.report" hidden={{role:'restaurant'}} label="Send request"><label>Proposed capacity<textarea name="detail" required/></label></Action></div></div>;
    }else if(section==='dispatch')content=<BatchTable admin={false} kitchen={kitchen}/>;
    else content=<Cases user={user}/>;
  } else if(section==='overview'){
    const today=dateInIndia();
    const requested=typeof search.day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(search.day)&&Number.isFinite(Date.parse(search.day))?search.day:today;
    const [[k],volume,issues,serviceWindows]=await Promise.all([
      query(`select (select count(*) from subscriptions where status in ('active','paused')) active,
        (select count(*) from meals where day=$1 and status in ('locked','preparing','packed','dispatched','ready','collected')) committed,
        (select count(*) from batches where status in ('delayed','failed')) risk,
        (select count(*) from cases where status='open') cases`,[requested]),
      query<{day:string;count:number}>(`select series.value::date::text as "day",count(m.id)::int as count
        from generate_series($1::date::timestamp,$1::date::timestamp+interval '6 days',interval '1 day') as series(value)
        left join meals m on m.day=series.value::date and m.status in ('scheduled','locked','preparing','packed','dispatched','ready','collected')
        group by series.value order by series.value`,[requested]),
      query<{id:string;detail:string;created:Date}>("select id,detail,created from cases where status='open' order by created desc limit 4"),
      windows(null,requested,''),
    ]);
    content=<div className="stack">
      <form className="panel board-filters" action="/admin"><label>Service date<input type="date" name="day" defaultValue={requested}/></label><button className="button secondary">Apply date</button><span className="muted">All service areas · {formatTime(new Date())}</span></form>
      <div className="metrics-grid"><Stat title="Active subscriptions" icon={ClipboardList} value={k.active} period="Current" href="/admin/subscriptions"/><Stat title="Committed meals" icon={PackageCheck} value={k.committed} period={requested}/><Stat title="At-risk batches" icon={TriangleAlert} value={k.risk} period="Current" href="/admin/deliveries"/><Stat title="Open support cases" icon={MessagesSquare} value={k.cases} period="Current" href="/admin/support"/></div>
      <section className="panel stack"><h2>Orders by kitchen and pickup point</h2>
        {serviceWindows.length?<Table headers={['Kitchen','Pickup point','Meal','Reservations','Skipped','To prepare or committed']}>
          {serviceWindows.map(w=><tr key={[w.kitchen_id,w.node_id,w.slot].join('/')}><td>{w.kitchen}</td><td>{w.node}</td><td>{w.slot==='lunch'?'Lunch':'Dinner'}</td><td>{w.scheduled+w.committed+w.skipped}</td><td>{w.skipped}</td><td><strong>{w.scheduled+w.committed}</strong></td></tr>)}
        </Table>:<Empty>No meal orders on this service date.</Empty>}
      </section>
      <div className="dashboard-grid"><MealVolume days={volume}/><section className="panel attention-panel stack"><div className="row spread"><h2>Needs attention</h2><Link className="text-link" href="/admin/support">View cases <ArrowUpRight size={15}/></Link></div>
        {issues.length?<ul>{issues.map(issue=><li key={issue.id}><Link className="text-link" href={'/admin/support?case='+issue.id}>Case {issue.id.slice(0,8)}</Link><p>{issue.detail}</p><small>{formatTime(issue.created)}</small></li>)}</ul>:<p>No open support cases.</p>}
      </section></div>
      <div className="panel reconcile-panel"><div className="row"><span className="icon-block"><MapPin size={20}/></span><div><h2>Cutoff reconciliation</h2><p>Commit eligible meals whose published cutoff has passed.</p></div></div><Action op="admin.lock" label="Reconcile due windows"/></div>
    </div>;
  } else if(section==='zones'){
    const requests=await query("select postal_code,community,count(*)::int requests from coverage_requests group by postal_code,community order by requests desc,postal_code limit 50");
    const nodes=await locations(),zones=await query<{id:string;name:string;city:string;active:boolean}>('select * from zones order by name');
    content=<div className="stack"><div className="grid two">{[...zones,{id:'',name:'',city:'',active:false}].map(z=><section className="panel" key={z.id}><h2>{z.name||'Add a service zone'}</h2><Action op="admin.zone" label="Save zone"><Fields items={[[ 'id','Zone ID',z.id],['city','City',z.city],['name','Zone name',z.name]]}/><label className="check"><input type="checkbox" name="active" defaultChecked={z.active}/> Active</label></Action></section>)}</div>
      <section className="panel stack"><h2>Coverage requests</h2>{requests.length?<Table headers={['PIN code','Community','Requests']}>{requests.map(r=><tr key={r.postal_code+r.community}><td>{r.postal_code}</td><td>{r.community}</td><td>{r.requests}</td></tr>)}</Table>:<Empty>No community requests yet.</Empty>}</section><h2>Pickup points</h2><div className="grid two">{[...nodes,{id:'',name:'',zone_id:'north',segment:'campus',pickup:'',capacity:40,density:10,latitude:12.9716,longitude:77.5946,active:false,permission:false,postal_code:null}].map(n=><section className="panel" key={n.id}><h3>{n.name||'Add a pickup point'}</h3><Action op="admin.node" label="Save pickup point"><Fields items={[[ 'id','Pickup ID',n.id],['name','Name',n.name],['pickup','Pickup instructions',n.pickup],['capacity','Capacity',n.capacity,'number'],['density','Minimum viable demand',n.density,'number'],['latitude','Approved latitude',n.latitude],['longitude','Approved longitude',n.longitude]]}/><label>PIN code<input name="postal" inputMode="numeric" maxLength={6} pattern="[1-9][0-9]{5}" defaultValue={n.postal_code??''}/></label><Choice name="zone" label="Zone" items={zones} value={n.zone_id}/><Choice name="segment" label="Segment" items={['campus','pg','office'].map(x=>({id:x,name:x}))} value={n.segment}/><label className="check"><input type="checkbox" name="permission" defaultChecked={n.permission}/> Pickup permission</label><label className="check"><input type="checkbox" name="active" defaultChecked={n.active}/> Active for new sales</label></Action></section>)}</div></div>;
  } else if(section==='restaurants'){
    const filter=typeof search.partner==='string'?search.partner.trim().toLowerCase().slice(0,64):'';
    const [kitchens,members,nodes,menus]=await Promise.all([
      query<{id:string;name:string;active:boolean;lead:number;payout:number}>('select * from kitchens order by name'),
      query<{id:string;identity:string;kitchen_id:string|null;kitchen:string|null;status:string}>(`select u.id,u.identity,m.kitchen_id,k.name kitchen,coalesce(m.status,'pending') status
        from users u left join memberships m on m.user_id=u.id left join kitchens k on k.id=m.kitchen_id
        where u.role='restaurant' and ($1='' or strpos(u.id::text,$1)>0 or strpos(u.identity,$1)>0)
        order by (coalesce(m.status,'pending')='pending') desc,u.identity`,[filter]),
      locations(),
      query('select * from menu order by kitchen_id,name'),
    ]);
    const assignments=[{id:'',name:'No kitchen assigned'},...kitchens.map(k=>({id:k.id,name:k.name+' · '+k.id}))];
    content=<div className="stack"><RefreshHandoff/><section className="panel stack"><h2>Restaurant account approvals</h2>
      <p>Match the Restaurant ID shown on the partner signup screen. Choose a kitchen and save an approved status to grant access.</p>
      <form className="row filters" action="/admin/restaurants"><label>Restaurant ID or phone<input type="search" name="partner" defaultValue={filter} maxLength={64}/></label><button className="button secondary">Find restaurant</button>{filter&&<Link href="/admin/restaurants" className="text-link">Clear</Link>}</form>
      {members.length?<Table headers={['Restaurant account','Current access','Approval and assignment']}>{members.map(m=><tr key={m.id} id={'partner-'+m.id}>
        <td><strong>{phoneIdentity(m.identity)??'Google account'}</strong><br/><code className="partner-id">{m.id}</code></td>
        <td><Badge>{m.status}</Badge><p>{m.kitchen??'No kitchen assigned'}</p>{m.kitchen_id&&<small>Kitchen ID {m.kitchen_id}</small>}</td>
        <td><Action op="admin.member" hidden={{id:m.id}} label="Save approval"><Choice name="kitchen" label="Kitchen" items={assignments} value={m.kitchen_id??''}/><Choice name="status" label="Membership status" items={['pending','approved','denied'].map(x=>({id:x,name:x}))} value={m.status}/></Action></td>
      </tr>)}</Table>:<Empty>{filter?'No restaurant account matches that ID or phone.':'Restaurant accounts appear after signing in.'}</Empty>}
      </section>
      <div className="grid two">{[...kitchens,{id:'',name:'',active:false,lead:150,payout:6500}].map(k=><section className="panel" key={k.id}><h2>{k.name||'New kitchen'}</h2><Action op="admin.kitchen" label="Save agreement"><Fields items={[[ 'id','Kitchen ID',k.id],['name','Name',k.name],['lead','Lead time, minutes',k.lead,'number'],['payout','Kitchen payout estimate (₹)',k.payout/100,'number']]}/><label className="check"><input type="checkbox" name="active" defaultChecked={k.active}/> Active partner</label></Action></section>)}</div>
      <section className="panel"><h2>Pickup coverage</h2><Action op="admin.coverage" label="Save capacity"><Choice name="kitchen" label="Kitchen" items={kitchens}/><Choice name="node" label="Pickup point" items={nodes.map(n=>({id:n.id,name:n.name}))}/><Fields items={[[ 'capacity','Capacity per pickup window',40,'number']]}/></Action></section>
      <section className="panel"><h2>Contracted dishes</h2>{[...menus,{id:'',name:'',description:'',upgrade:0,kitchen_id:kitchens[0]?.id,active:true}].map(m=><details key={m.id}><summary>{m.name||'Add contracted dish'}</summary><Action op="admin.menu" label="Save dish"><Fields items={[[ 'id','Dish ID',m.id],['name','Name',m.name],['description','Description',m.description],['upgrade','Upgrade (₹)',m.upgrade/100,'number']]}/><Choice name="kitchen" label="Kitchen" items={kitchens} value={m.kitchen_id}/><label className="check"><input type="checkbox" name="active" defaultChecked={m.active}/> Available</label></Action></details>)}</section>
    </div>;
  } else if(section==='plans'){
    const nodes=await locations(),menu=await query<{id:string;name:string}>('select id,name from menu where active and upgrade=0 order by id');
    const plans=await query(`select p.*,v.version,v.price,v.weeks,v.dinner,v.rotation from plans p join lateral
      (select * from versions where plan_id=p.id order by version desc limit 1) v on true order by p.node_id,p.name`);
    content=<div className="stack">{[...plans,{id:'',name:'',description:'',price:49900,weeks:1,dinner:false,rotation:[],active:false}].map(p=><details className="panel" key={p.id} open={!p.id}><summary>{p.id?p.name+' · '+p.node_id+' · v'+p.version:'Create plan'}</summary>
      <Action op="admin.plan" label="Publish price version"><Fields items={[[ 'id','Plan ID',p.id],['name','Name',p.name],['description','Description',p.description],['price','Package price (₹)',p.price/100,'number']]}/><Choice name="node" label="Pickup point" items={nodes.map(n=>({id:n.id,name:n.name}))} value={p.node_id}/><Choice name="weeks" label="Validity" items={[{id:'1',name:'One week'},{id:'4',name:'Four weeks'}]} value={String(p.weeks)}/>
      <div className="form-grid">{['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].map((d,i)=><Choice key={d} name="rotation" label={d} items={menu.map(m=>({id:m.id,name:m.id+' · '+m.name}))} value={p.rotation[i]}/>)}</div><label className="check"><input type="checkbox" name="dinner" defaultChecked={p.dinner}/> Include dinner</label><label className="check"><input type="checkbox" name="active" defaultChecked={p.active}/> Available for new sales</label></Action></details>)}</div>;
  }else if(section==='subscriptions'){
    const filter=typeof search.id==='string'?search.id:'';
    const rows=await query(`select s.*,n.name node,coalesce((select sum(units) from ledger where subscription_id=s.id),0) credits,
      (select count(*) from meals where subscription_id=s.id and status='locked') locked
      from subscriptions s join nodes n on n.id=s.node_id where ($1='' or s.id::text like $1||'%') order by s.created desc limit 75`,[filter]);
    const events=filter&&rows.length===1?await query('select kind,units,paise,created from ledger where subscription_id=$1 order by id desc limit 100',[rows[0].id]):[];
    content=<div className="panel stack"><form className="row filters"><label>Subscription ID<input name="id" defaultValue={filter}/></label><button className="button secondary">Filter</button></form><Table headers={['Subscription','Pickup point','Status','Receipt','Credits','Locked']}>{rows.map(s=><tr key={s.id}><td><a className="text-link" href={'/admin/subscriptions?id='+s.id}><code>{s.id.slice(0,8)}</code></a></td><td>{s.node}</td><td><Badge>{s.status}</Badge></td><td>{rupees(s.price)}</td><td>{s.credits}</td><td>{s.locked}</td></tr>)}</Table>{events.length>0&&<><h2>Subscription ledger</h2><Table headers={['Event','Credits','Amount','Timestamp']}>{events.map((e,i)=><tr key={i}><td>{e.kind}</td><td>{e.units}</td><td>{rupees(e.paise)}</td><td>{formatTime(e.created)}</td></tr>)}</Table></>}</div>;
  }else if(section==='deliveries')content=<BatchTable admin kitchen={null}/>;
  else if(section==='support')content=<Cases user={user} reference={typeof search.case==='string'?search.case:''}/>;
  else if(section==='analytics'){
    const segment=typeof search.segment==='string'?search.segment:'', serviceDay=typeof search.day==='string'?search.day:'';
    const [m]=await query(`select count(*)::int booked,count(*) filter(where m.status='collected')::int collected,
      count(*) filter(where m.status='skipped')::int skipped,count(*) filter(where m.status='no_show')::int no_show,
      coalesce(sum(m.allowance+m.upgrade) filter(where m.status='collected'),0)::int gross,
      coalesce(sum(k.payout) filter(where m.status='collected'),0)::int partner
      from meals m join nodes n on n.id=m.node_id join kitchens k on k.id=m.kitchen_id
      where ($1='' or n.segment=$1) and ($2='' or m.day::text=$2)`,[segment,serviceDay]);
    const [cost]=await query(`select coalesce(sum(cost),0)::int cost from batches b join nodes n on n.id=b.node_id
      where ($1='' or n.segment=$1) and ($2='' or b.day::text=$2)`,[segment,serviceDay]);
    const unitCost=collectionCost(cost.cost,m.collected);
    content=<div className="stack"><div className="panel"><form className="row filters"><Choice label="Segment" name="segment" items={['','campus','pg','office'].map(s=>({id:s,name:s||'All segments'}))} value={segment}/><label>Date<input name="day" type="date" defaultValue={serviceDay}/></label><button className="button secondary">Apply filters</button></form></div><div className="grid three stats"><Stat title="Booked" value={m.booked}/><Stat title="Collected" value={m.collected}/><Stat title="Skipped" value={m.skipped}/><Stat title="No-show" value={m.no_show}/><Stat title="Cost per collected meal" value={unitCost===null?'N/A':rupees(unitCost)}/><Stat title="Illustrative contribution" value={rupees(m.gross-m.partner-cost.cost)}/></div><p>Illustrative contribution uses collected meal value minus estimated kitchen settlement and route cost.</p></div>;
  }else if(section==='audit'||section==='integrations'){
    const integration=section==='integrations';
    const rows=await query<Row>(integration?'select * from mcp_audit order by id desc limit 100':'select * from audit order by id desc limit 100');
    content=<section className="panel stack">{integration&&<p>Configured mode: {process.env.MCP_MODE==='connected'?'Connected':'Preview menu'}. Evidence appears after a gateway request.</p>}{rows.length?<Table headers={integration?['Tool','Environment','Result','Records','Latency','Timestamp']:['Action','Target','Actor','Timestamp']}>{rows.map(r=><tr key={String(r.id)}>{(integration?[r.tool,r.environment,r.outcome,r.result_count??'—',String(r.latency)+' ms']:[r.action,r.target,String(r.actor??'Job').slice(0,8)]).map((v,i)=><td key={i}>{(v==='fixture'?'Preview menu':String(v))}</td>)}<td>{formatTime(r.created as Date)}</td></tr>)}</Table>:<Empty>No events recorded.</Empty>}</section>;
  }
  return <><Title title={headings[section]} description={section==='overview'?(admin?'Subscription and pickup operations':'Manage the meals assigned to your kitchen.'):(section==='orders'?'Track meal windows from published cutoff to kitchen handoff.':undefined)}/>{content}</>;
}

