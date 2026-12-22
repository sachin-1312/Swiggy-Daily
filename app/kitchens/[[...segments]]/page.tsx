import Link from 'next/link';
import {cookies} from 'next/headers';
import {notFound} from 'next/navigation';
import {MapPin,Search,ArrowRight} from 'lucide-react';
import {principal} from '@/lib/auth';
import {catalogue,eligibleMenu,locations} from '@/lib/customer';
import {dateInIndia,datePlus,rupees} from '@/lib/rules';
import {Action} from '@/app/components';
import {Badge,Empty,PlanCard,Shell,Title} from '@/app/ui';
import {FoodCard} from '@/app/food-card';
import {dishPhoto} from '@/lib/menu-photos';

function PinSearch({value=''}:{value?:string}){
  return <form action="/kitchens" className="plan-search" role="search" aria-label="Check pickup availability">
    <label className="search-field"><span className="sr-only">PIN code</span><MapPin size={18}/><input name="pin" autoComplete="postal-code" inputMode="numeric" pattern="[1-9][0-9]{5}" maxLength={6} placeholder="6-digit PIN code" defaultValue={value} required/></label>
    <button className="button">Find kitchens</button>
  </form>;
}
export default async function Kitchens({params,searchParams}:{params:Promise<{segments?:string[]}>;searchParams:Promise<{pin?:string;q?:string}>}){
  const [{segments=[]},search,all,user,jar]=await Promise.all([params,searchParams,locations(),principal('customer'),cookies()]);
  const [nodeId,kitchenId,...rest]=segments;
  if(rest.length)notFound();
  const node=all.find(n=>n.id===nodeId);
  if(nodeId&&!node)notFound();
  const selected=all.find(n=>n.id===jar.get('daily_node')?.value);
  const pin=typeof search.pin==='string'?search.pin.trim():'';
  const term=typeof search.q==='string'?search.q.trim().slice(0,80):'';
  const active=all.filter(n=>n.active&&n.zone_active&&n.permission);
  const related=pin?active.filter(n=>n.postal_code===pin):active;
  const current='/kitchens'+(node?'/'+node.id:'')+(kitchenId?'/'+kitchenId:'');
  const wrap=(child:React.ReactNode)=><Shell role={user?'customer':undefined} current={current} node={(node??selected)?.name}>{child}</Shell>;
  if(!node)return wrap(<>
    <Title title="Find kitchens near you" description="Enter a PIN code, then choose the building where you’ll collect your meals."/>
    <section className="panel stack coverage-search"><PinSearch value={pin}/>
      {!pin&&<p className="muted">Choose a pickup point below.</p>}
      {pin&&related.length>0&&<p>{related.length} {related.length===1?'pickup point':'pickup points'} for PIN {pin}</p>}
    </section>
    <div className="grid three section-title">{related.map(n=><section className="panel stack" key={n.id}><span className="icon-block"><MapPin size={20}/></span><h2>{n.name}</h2><p>{n.city}{n.postal_code?' · '+n.postal_code:''}</p><p>{n.pickup}</p><Action op="location" hidden={{node:n.id,destination:'kitchens'}} label="Choose pickup point"/></section>)}</div>
    {pin&&!related.length&&<section className="panel stack"><h2>No pickup point for {pin.slice(0,20)}</h2><p>Tell us which community you’d like us to serve.</p>
      {user&&/^[1-9]\d{5}$/.test(pin)?<Action op="coverage.request" hidden={{postal:pin}} label="Request coverage"><label>Building or community<input name="community" minLength={2} maxLength={120} required/></label></Action>:user?<p>Enter a valid six-digit PIN code to request coverage.</p>:<Link className="button secondary" href="/login/customer?next=/kitchens">Sign in to request coverage</Link>}
      <Link className="text-link" href="/kitchens">See available pickup points</Link></section>}
  </>);
  const menu=await eligibleMenu(node.id);
  const kitchens=[...new Map(menu.map(m=>[m.kitchen_id,{id:m.kitchen_id,name:m.kitchen,lead:m.lead}])).values()];
  if(!kitchenId)return wrap(<>
    <Link className="text-link back-link" href={'/kitchens'+(node.postal_code?'?pin='+node.postal_code:'')}>← Change pickup point</Link>
    <Title title="Choose a kitchen" description={node.name+' · '+node.pickup}/>
    <form className="plan-search" action={current} role="search" aria-label="Search kitchens"><label className="search-field"><span className="sr-only">Kitchen or dish</span><Search size={18}/><input name="q" type="search" defaultValue={term} placeholder="Search by kitchen or dish" maxLength={80}/></label><button className="button">Search</button></form>
    <div className="food-card-grid section-title">{kitchens.filter(k=>!term||[k.name,...menu.filter(m=>m.kitchen_id===k.id).map(m=>m.name)].some(label=>label.toLowerCase().includes(term.toLowerCase()))).map(k=>{
      const featured=menu.find(m=>m.kitchen_id===k.id&&m.upgrade===0)??menu.find(m=>m.kitchen_id===k.id);
      return <FoodCard key={k.id} kind="restaurant" name={k.name} detail={featured?.name} photo={featured&&dishPhoto(featured.name)}>
        <Link href={current+'/'+k.id} className="button secondary" aria-label={'View menu and plans from '+k.name}>View menu and plans <ArrowRight size={16}/></Link>
      </FoodCard>;
    })}</div>
    {!kitchens.length?<Empty>No kitchens are accepting meals at this pickup point.</Empty>:<a href="/menu-photos/credits.html" className="food-credits">Photo credits</a>}
    {!!term&&<Link className="text-link" href={current}>Clear search</Link>}
  </>);
  const kitchen=kitchens.find(k=>k.id===kitchenId);
  if(!kitchen)notFound();
  const dishes=menu.filter(m=>m.kitchen_id===kitchen.id);
  const kitchenMenu=new Set(dishes.map(m=>m.id));
  const plans=(await catalogue(node.id)).filter(p=>p.rotation.slice(0,5).every((id:string)=>kitchenMenu.has(id)));
  const today=dateInIndia();
  return wrap(<>
    <Link className="text-link back-link" href={'/kitchens/'+node.id}>← All kitchens</Link>
    <section className="plan-heading"><div className="plan-detail-photo" aria-hidden="true"/><Title title={kitchen.name} description={node.name+' · '+node.pickup} actions={<Badge>Available</Badge>}/></section>
    <nav className="filter-chips" aria-label="Kitchen page sections"><a href="#single-meals">Single meals</a><a href="#kitchen-plans">Meal plans</a></nav>
    <section id="single-meals" className="store-section"><div className="section-head"><div><h2>Single meals</h2><p>Reserve lunch or dinner. Kitchen cutoff is {kitchen.lead} minutes before pickup.</p></div></div>
      <div className="food-card-grid">{dishes.map(m=><FoodCard key={m.id} name={m.name} price={rupees(12900+m.upgrade)} detail="Lunch 12:00 · Dinner 20:00 IST" photo={dishPhoto(m.name)}>
      {user?<Action op="meal.single" hidden={{node:node.id,menu:m.id}} label="Review single meal"><div className="form-row"><label>Pickup date<input name="day" type="date" min={today} max={datePlus(today,7)} defaultValue={datePlus(today,1)} required/></label><label>Meal<select name="slot"><option value="lunch">Lunch</option><option value="dinner">Dinner</option></select></label></div></Action>:<Link className="button secondary" href={'/login/customer?next='+encodeURIComponent(current)}>Sign in to reserve</Link>}</FoodCard>)}</div>
      <a href="/menu-photos/credits.html" className="food-credits">Photo credits</a>
    </section>
    <section id="kitchen-plans" className="store-section"><div className="section-head"><h2>Meal plans from this kitchen</h2></div>{plans.length?<div className="plan-grid">{plans.map(p=><PlanCard key={p.id} qNode={node.id} plan={{id:p.id,name:p.name,description:p.description,price:p.price,weeks:p.weeks,dinner:p.dinner}}/>)}</div>:<Empty>No recurring plans for this kitchen at the selected pickup point.</Empty>}</section>
  </>);
}

