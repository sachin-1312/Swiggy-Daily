import {cookies} from 'next/headers';
import Link from 'next/link';
import Image from 'next/image';
import {notFound,redirect} from 'next/navigation';
import {ArrowRight, ChefHat, Clock3, MapPin} from 'lucide-react';
import {localOpenDemoOtp,phoneIdentity,principal,type Role} from '@/lib/auth';
import {catalogue,eligibleMenu,locations,nextScheduleStart,ownMeals,ownedDraft,quoteDraft,subscriptions} from '@/lib/customer';
import {dateInIndia,datePlus,formatTime,rupees,Problem} from '@/lib/rules';
import {query} from '@/lib/db';
import {Action,DraftForm,Intent,SubscriptionAction} from '../components';
import {Badge,Empty,PlanCard,PlanSearch,Shell,Title} from '../ui';
import {RestaurantDashboard,RunWorkspace} from '../fulfilment';
import {CustomerPickup,NotificationCenter,RestaurantFeedback} from '../meal-support';
import {Checkout} from '../checkout';
import {CheckoutConfirmation} from '../checkout-confirmation';
import {CuratedPlanner} from '../curated-planner';
import {WeeklySchedule} from '../weekly-schedule';
import {RefreshHandoff} from '../workspace-controls';
import {Operations} from '../operations-ui';
import {Discovery} from '../discovery';
import {dishPhoto,planPhoto} from '@/lib/menu-photos';
import {socialEnabled} from '@/lib/social-auth';
import {LinkGoogle} from '../link-google';
import {SignInDrawer} from '../sign-in-drawer';

export const dynamic='force-dynamic';
type Search=Record<string,string|string[]|undefined>;
type OwnMeal=Awaited<ReturnType<typeof ownMeals>>[number];
type Menu=Awaited<ReturnType<typeof eligibleMenu>>;
const scheduleRows=(meals:OwnMeal[],menu:Menu)=>meals.map(m=>({id:String(m.id),day:String(m.day_label),slot:String(m.slot),dish:String(m.replacement_label??m.dish),kitchen:m.replacement_label?'Independent delivery':String(m.kitchen),status:String(m.status),cutoff:new Date(m.cutoff).toISOString(),editable:new Date(m.cutoff)>new Date(),revision:Number(m.revision),menu:String(m.menu_id),options:menu.filter(i=>i.kitchen_id===m.kitchen_id&&i.upgrade===m.upgrade)}));
export default async function Page({params,searchParams}:{params:Promise<{path:string[]}>;searchParams:Promise<Search>}){
  const {path:[section,detail,...extra]}=await params, search=await searchParams;
  if(extra.length)notFound();
  const url='/'+section+(detail?'/'+detail:'');
  if(section==='login'){
    if(detail&&detail!=='customer'&&detail!=='restaurant')notFound();
    const role=detail==='restaurant'?'restaurant':'customer';
    if(detail&&await principal(role))redirect(role==='customer'?'/home':'/restaurant');
    return <SignInDrawer role={role} next={typeof search.next==='string'?search.next:undefined} openDemo={await localOpenDemoOtp()} providers={socialEnabled()} error={search.social==='google'?'Google sign-in was not completed. Try again or continue with your phone number.':undefined}/>;
  }
  if(section==='restaurant'||section==='admin'){
    const role=section as Role,u=await principal(role);
    if(!u){
      if(role==='restaurant')redirect('/login/restaurant');
      redirect('/admin');
    }
    const googleLinked=role==='restaurant'&&socialEnabled().google
      ?(await query("select 1 from social_identities where user_id=$1 and provider='google'",[u.id])).length>0:false;
    const restaurantGoogle=role==='restaurant'&&socialEnabled().google?<LinkGoogle role="restaurant" linked={googleLinked}/>:null;
    if(role==='restaurant'&&(u.membership!=='approved'||!u.kitchen_id))return <Shell role={role} current={url} scope="Restaurant account">
      <RefreshHandoff/>
      <Title title={u.membership==='denied'?'Access denied':'Pending approval'} description="An administrator must approve this account and assign a kitchen."/>
      <section className="panel stack partner-account"><h2>Your restaurant account</h2>
        <div><strong>Restaurant ID</strong><p><code>{u.id}</code></p></div>
        {phoneIdentity(u.identity)&&<div><strong>Sign-in phone</strong><p>{phoneIdentity(u.identity)}</p></div>}{restaurantGoogle}
        <p className="muted">Share this Restaurant ID with your administrator. Your workspace will update here when your access changes.</p>
      </section>
    </Shell>;
    const [kitchen]=role==='restaurant'?await query<{name:string}>('select name from kitchens where id=$1',[u.kitchen_id]):[];
    const [notices]=role==='restaurant'?await query('select count(*)::int total from notifications where recipient=$1 and read_at is null',[u.id]):[];
    let content:React.ReactNode=<Operations user={u} section={detail??'overview'} search={search}/>;
    if(role==='restaurant'){
      if(!detail)content=<RestaurantDashboard kitchen={u.kitchen_id!} search={search}/>;
      if(detail==='dispatch'&&search.legacy!=='1'||detail==='pickup')content=<RunWorkspace kitchen={u.kitchen_id!} search={search} mode={detail==='pickup'?'pickup':'dispatch'}/>;
      if(detail==='notifications')content=<NotificationCenter user={u}/>;
      if(detail==='queries'||detail==='reviews')content=<RestaurantFeedback kitchen={u.kitchen_id!} viewer={u.id} kind={detail} status={typeof search.status==='string'?search.status:''} term={typeof search.q==='string'?search.q.slice(0,80):''}/>;
    }
    if(role==='admin'&&(detail==='handoff'||detail==='deliveries'&&typeof search.run==='string'))content=<RunWorkspace kitchen={null} search={search} mode="admin"/>;
    return <Shell role={role} current={url} scope={kitchen?.name} unread={notices?.total}>{content}{!detail&&restaurantGoogle&&<section className="panel section-title">{restaurantGoogle}</section>}</Shell>;
  }
  if(!['location','home','plans','customize','checkout','confirmation','subscription','orders','account','notifications'].includes(section))notFound();
  const user=await principal('customer');
  if(!user&&!['location','plans'].includes(section))redirect('/login/customer');
  const all=await locations();
  const [profile]=user?await query<{display_name:string;contact_email:string;address_line:string;city:string;postal_code:string;pickup_node:string|null}>('select * from customer_profiles where user_id=$1',[user.id]):[];
  const stored=(await cookies()).get('daily_node')?.value??profile?.pickup_node;
  const selected=all.find(n=>n.id===stored);
  const preview=section==='plans'?(all.find(n=>n.id===search.node)??selected??all.find(n=>n.id==='hostel')??all.find(n=>n.active&&n.zone_active&&n.permission)):selected;
  const node=preview;
  const layout=(child:React.ReactNode)=><Shell role={user?'customer':undefined} current={url} node={node?.name}>{child}</Shell>;
  if(section==='location')return layout(<>
    <Title title="Choose your pickup point" eyebrow="BENGALURU · PICKUP POINTS" description="See plans available at your campus, PG or office. Changing where you browse preserves your existing subscriptions."/>
    <div className="grid three">{all.map(n=><article className="panel stack" key={n.id}><div className="row spread"><span className="icon-block"><MapPin size={21}/></span><Badge>{n.active&&n.zone_active?'active':'waitlist'}</Badge></div><h2>{n.name}</h2><p>{n.city} · {n.zone} · {n.segment.toUpperCase()}</p><p>{n.pickup}</p>{n.active&&n.zone_active?<><p className="muted">Lunch 12:00 · Dinner 20:00 IST</p><Action op="location" hidden={{node:n.id}} label="Browse plans" quiet/></>:user?<Action op="waitlist" hidden={{node:n.id}} label="Register interest" quiet/>:<Link className="text-link" href="/login/customer">Sign in to register interest</Link>}</article>)}</div>
  </>);
  const found=node?await catalogue(node.id):[];
  if(section==='plans'){
    if(!detail){
      const term=typeof search.q==='string'?search.q.trim().slice(0,80):'';
      const duration=typeof search.duration==='string'&&['1','4'].includes(search.duration)?search.duration:'';
      const shown=found.filter(p=>(!duration||String(p.weeks)===duration)&&(!term||(p.name+' '+p.description).toLowerCase().includes(term.toLowerCase())));
      const urlFor=(weeks:string)=>{
        const params=new URLSearchParams();
        if(node)params.set('node',node.id);
        if(term)params.set('q',term);
        if(weeks)params.set('duration',weeks);
        return '/plans?'+params.toString();
      };
      return layout(<><Title title="Meal plans near you" description={node?node.name+(node.id!==selected?.id?' · Browsing this pickup point':''):'Choose a pickup point to see available plans.'} actions={<Link href="/location" className="button secondary"><MapPin size={17}/>Change pickup</Link>}/>
        <div className="catalogue-tools"><PlanSearch key={term+duration} value={term} duration={duration} node={node?.id}/><nav className="filter-chips" aria-label="Plan duration">{[['','All plans'],['1','Weekly'],['4','Four weeks']].map(([v,label])=><Link key={label} aria-current={v===duration?'true':undefined} href={urlFor(v)}>{label}</Link>)}</nav></div>
        {shown.length?<><p className="result-count">{shown.length} {shown.length===1?'plan':'plans'}</p><div className="plan-grid">{shown.map(p=><PlanCard key={p.id} qNode={node?.id} plan={{id:p.id,name:p.name,description:p.description,price:p.price,weeks:p.weeks,dinner:p.dinner}}/>)}</div></>:<Empty><p>{found.length?'No plans match those filters.':'There are no purchasable plans for this pickup point.'}</p><Link className="text-link" href={found.length?'/plans':'/location'}>{found.length?'Clear filters':'Change pickup point'}</Link></Empty>}
      </>);
    }
    const plan=found.find(p=>p.id===detail);if(!plan||!node)notFound();
    const menu=await eligibleMenu(node.id);
    const start=nextScheduleStart(new Date());
    const previewMeals=Array.from({length:plan.weeks*7},(_,i)=>i).flatMap(i=>{
      const item=menu.find(m=>m.id===plan.rotation[i%7]);
      if(!item||i%7>=5)return [];
      return (plan.dinner?['lunch','dinner']:['lunch']).map(slot=>({id:item.id+i+slot,day:datePlus(start,i),slot,dish:item.name,kitchen:item.kitchen,status:'preview'}));
    });
    const signIn='/login/customer?'+new URLSearchParams({next:'/plans/'+plan.id+'?node='+node.id});
    const draftFields={node:node.id,plan:plan.id,weeks:plan.weeks};
    return layout(<><Link className="text-link back-link" href={'/plans?node='+node.id}>← Browse meal plans</Link><section className="selection-hero"><div className={"selection-image photo-"+planPhoto(plan.id)} aria-hidden="true"/><div className="selection-copy"><p className="j-kicker"><MapPin size={16}/>{node.name}</p><h1>{plan.name}</h1><p>{plan.description}</p><div className="selection-meta"><span><Clock3 size={17}/>{plan.dinner?'Lunch 12:00 PM · Dinner 8:00 PM':'Lunch pickup · 12:00 PM IST'}</span><span><ChefHat size={17}/>{plan.weeks===1?'One week':'Four weeks'} · {plan.weeks*(plan.dinner?10:5)} meals</span></div><div className="selection-price"><strong>{rupees(Math.round(plan.price/plan.weeks))}</strong><span>per week ({plan.dinner?10:5} meals, weekdays)</span></div>{plan.weeks>1&&<p className="muted">{rupees(plan.price)} billed for {plan.weeks} weeks</p>}
      {user?<Action op="draft.create" hidden={{...draftFields,next:'checkout'}} label="Continue"/>:<Link href={signIn} className="button">Continue</Link>}
      <WeeklySchedule name={plan.name} location={node.name} start={start} days={Number(plan.weeks)*7} meals={previewMeals}/>
      {user?<Action op="draft.create" hidden={draftFields} label="Customize" quiet/>:<Link href={signIn} className="button secondary">Customize</Link>}</div></section>
      <section className="selection-pickup panel"><MapPin size={23}/><div><h2>Your pickup point</h2><p>{node.pickup}</p></div><Link href="/location" className="text-link">Change pickup point <ArrowRight size={16}/></Link></section></>);
  }
  if(!user)redirect('/login/customer');
  if(section==='confirmation'){
    if(!detail||!(/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(detail)))notFound();
    const [booking]=await query<{name:string;pickup:string;single_meal:boolean}>(`select n.name,n.pickup,d.single_meal
      from subscriptions s join nodes n on n.id=s.node_id join drafts d on d.id=s.draft_id
      where s.id=$1 and s.owner=$2`,[detail,user.id]);
    if(!booking)notFound();
    const meals=(await ownMeals(user.id)).filter(m=>m.subscription_id===detail);
    if(!meals.length)notFound();
    return layout(<CheckoutConfirmation id={detail} name={booking.name} pickup={booking.pickup} single={booking.single_meal}
      meals={meals.map(m=>({id:m.id,dish:m.dish,kitchen:m.kitchen,day_label:m.day_label,slot:m.slot,status:m.status,replacement_label:m.replacement_label}))}/>);
  }
  if(section==='notifications')return layout(<NotificationCenter user={user}/>);
  if(section==='home'){
    const [meals,subs]=await Promise.all([ownMeals(user.id),subscriptions(user.id)]);
    const upcoming=meals.find(m=>['scheduled','locked','preparing','packed','dispatched','ready'].includes(m.status));
    const active=subs.find(s=>s.id===upcoming?.subscription_id)??subs.find(s=>s.status==='active'||s.status==='paused');
    const activeMeals=meals.filter(m=>m.subscription_id===active?.id);
    const dates=activeMeals.map(m=>String(m.day_label));
    const start=dates[0]??dateInIndia();
    const menu=active?await eligibleMenu(active.node_id):[];
    return layout(<><RefreshHandoff/><Title title="Your Daily" eyebrow="CUSTOMER" description={active?.node??node?.name??'Choose a pickup point to get started.'} actions={<Link className="button secondary" href={node?'/plans':'/location'}>{node?'Browse plans':'Choose pickup'}</Link>}/><div className="panel upcoming-meal"><span className="icon-block"><Clock3 size={22}/></span><h2>Upcoming meal</h2>{upcoming?<><p>{upcoming.dish} · {upcoming.day_label} · {upcoming.node} <Badge>{upcoming.status}</Badge></p><Link className="button" href={'/orders/'+upcoming.id}>View campus pickup <ArrowRight size={17}/></Link></>:<p className="muted">Your scheduled meals will appear here after checkout.</p>}{active&&<WeeklySchedule name={active.plan??'Custom plan'} location={active.node} start={start} today={dateInIndia()} days={Math.max(7,Math.round((Date.parse(dates.at(-1)??start)-Date.parse(start))/86400000)+1)} meals={scheduleRows(activeMeals,menu)} subscription={active.id} status={active.status}/>}<Link className="text-link" href="/subscription">Manage subscription</Link></div><h2 className="section-title">Explore plans</h2><div className="plan-grid">{found.slice(0,3).map(p=><PlanCard key={p.id} plan={{id:p.id,name:p.name,description:p.description,price:p.price,weeks:p.weeks,dinner:p.dinner}}/>)}</div></>);

  }
  if(section==='customize'||section==='checkout'){
    if(!detail){
      if(section==='checkout')notFound();
      const drafts=await query('select id,created from drafts where owner=$1 and id not in(select draft_id from subscriptions) order by created desc limit 10',[user.id]);
      return layout(<><Title title="Customize your week" description="Copy a curated rotation or choose your own meals from eligible kitchens." actions={<Link href="/location" className="button secondary">Change pickup</Link>}/><div className="grid two"><div className="panel stack"><h2>Copy a plan</h2>{found.map(p=><Action op="draft.create" key={p.id} hidden={{node:p.node_id,plan:p.id,weeks:p.weeks}} label={'Copy '+p.name} quiet/>)}{!found.length&&<Link href="/location">Choose a pickup point</Link>}</div><div className="panel stack"><h2>Build from scratch</h2>{node&&found.length?<Action op="draft.create" hidden={{node:node.id}} label="Create my schedule"><label>Duration<select name="weeks"><option value={1}>One week</option><option value={4}>Four weeks</option></select></label></Action>:<p>Choose an active pickup point first.</p>}{drafts.map(d=><Link href={'/customize/'+d.id} key={d.id} className="text-link">Resume draft · {formatTime(d.created)}</Link>)}</div></div>{node&&<Discovery node={node.id}/>}</>);
    }
    const loaded=await ownedDraft(user.id,detail).catch(error=>{
      if(error instanceof Problem)return error;
      throw error;
    });
    if(loaded instanceof Problem)return layout(<><Title title="Review your plan"/><Empty>{loaded.message} <Link href="/customize">Go to your drafts</Link></Empty></>);
    const draft=loaded;
      const [bought]=await query('select id from subscriptions where draft_id=$1 and owner=$2',[draft.id,user.id]);
      if(bought)redirect('/confirmation/'+bought.id);
      if(section==='customize'&&draft.single_meal)redirect('/checkout/'+draft.id);
      if(section==='customize'){
        const menus=await eligibleMenu(draft.node_id);
        if(draft.version_id){
          const [plan]=await query<{name:string;location:string}>('select p.name,n.name location from versions v join plans p on p.id=v.plan_id join nodes n on n.id=p.node_id where v.id=$1',[draft.version_id]);
          const calendarMeals=draft.meals.map(m=>{
            const menu=menus.find(item=>item.id===m.menuId);
            const replacement=draft.replacements.find(r=>r.day===m.day&&r.slot===m.slot);
            return {id:m.day+m.slot,day:m.day,slot:m.slot,menu:m.menuId,dish:replacement?.name??menu?.name??'Unavailable dish',kitchen:replacement?.restaurant??menu?.kitchen,status:replacement?'delivery':'preview'};
          });
          return layout(<><Title title="Your meal planner" description="Pick a day and customize its dish."/><p className="planner-name">{plan.name} · {plan.location}</p><CuratedPlanner id={draft.id} revision={draft.revision} node={draft.node_id} name={plan.name} location={plan.location} start={draft.schedule_start??draft.meals[0].day} weeks={draft.weeks} meals={calendarMeals} menus={menus}/></>);
        }
        return layout(<><Title title="Your meal planner" description="Edit meal choices, then review a server-calculated quote."/><DraftForm key={draft.revision} id={draft.id} revision={draft.revision} weeks={draft.weeks} starts={draft.schedule_start} custom meals={draft.meals} menus={menus}/><div className="grid two section-title"><Intent draft={draft.id}/><Discovery node={draft.node_id}/></div></>);
      }
      const q=await quoteDraft(user.id,detail).catch(error=>{
        if(error instanceof Problem)return error;
        throw error;
      });
      if(q instanceof Problem)return layout(<><Title title="Review your plan"/><Empty>{q.message} <Link href="/customize">Go to your drafts</Link></Empty></>);
      const pickup=all.find(n=>n.id===draft.node_id);
      if(!pickup)notFound();
      return layout(<Checkout quote={q} pickup={{name:pickup.name,pickup:pickup.pickup}} back={draft.single_meal?'/kitchens/'+draft.node_id:'/customize/'+detail}/>);

  }
  if(section==='subscription'){
    const subs=await subscriptions(user.id);
    if(!detail)return layout(<><Title title="Your subscriptions" actions={<Link className="button" href="/plans">Browse plans</Link>}/>{!subs.length?<Empty>Your subscriptions will appear after checkout.</Empty>:<div className="grid three">{subs.map(s=><article className="panel stack subscription-picture-card" key={s.id}><div className={'plan-photo photo-'+planPhoto(String(s.plan_id??''))} aria-hidden="true"/><Badge>{s.status}</Badge><h2>{s.plan??'Custom plan'}</h2><p>{s.node}</p><p>{s.credits} available meal credits</p><Link href={'/subscription/'+s.id} className="text-link">Manage plan <ArrowRight size={16}/></Link></article>)}</div>}</>);
    const sub=subs.find(s=>s.id===detail);
    if(!sub)notFound();
    const meals=(await ownMeals(user.id)).filter(m=>m.subscription_id===sub.id);
    const menu=await eligibleMenu(sub.node_id);
    const ledger=await query('select * from ledger where subscription_id=$1 order by id desc',[sub.id]);
    const start=String(meals[0]?.day_label??dateInIndia());
    const last=String(meals.at(-1)?.day_label??start);
    return layout(<><RefreshHandoff/><Title title={sub.plan??'Custom plan'} eyebrow="YOUR SUBSCRIPTION" description={sub.node} actions={<WeeklySchedule name={sub.plan??'Custom plan'} location={sub.node} start={start} today={dateInIndia()} days={Math.max(7,Math.round((Date.parse(last)-Date.parse(start))/86400000)+1)} meals={scheduleRows(meals,menu)} subscription={sub.id} status={sub.status}/>}/><div className="grid three stats"><div className="panel"><span>Order total</span><strong>{rupees(sub.price)}</strong></div><div className="panel"><span>Available meal credits</span><strong>{sub.credits}</strong></div><div className="panel"><span>Renewal</span><strong>Manual</strong></div></div>
      <h2 className="section-title">Meal calendar</h2><div className="grid three">{meals.map(m=><article className="panel stack subscription-picture-card" key={m.id}>{dishPhoto(String(m.replacement_label??m.dish))&&<div className="subscription-dish-photo"><Image src={dishPhoto(String(m.replacement_label??m.dish))!} alt="" fill sizes="(max-width: 640px) 100vw, 360px"/></div>}<div className="row spread"><span>{m.day_label} · {m.slot}</span><Badge>{m.status}</Badge></div><h3>{m.replacement_label??m.dish}</h3><p>{m.replacement_label?'Independent delivery':m.kitchen+' · '+m.pickup}</p><p className="row muted"><Clock3 size={15}/>{formatTime(m.cutoff)}</p>{['skipped','scheduled'].includes(m.status)&&new Date(m.cutoff)>new Date()&&<><Action op="meal" quiet label={m.status==='skipped'?'Restore meal':'Skip meal'} hidden={{id:m.id,revision:m.revision,change:m.status==='skipped'?'restore':'skip'}}/>{m.status==='scheduled'&&menu.some(item=>item.kitchen_id===m.kitchen_id&&item.upgrade===m.upgrade&&item.id!==m.menu_id)&&<Action op="meal" quiet label="Save dish change" hidden={{id:m.id,revision:m.revision,change:'swap'}}><label>Partner dish<select name="menu" defaultValue={m.menu_id}>{menu.filter(item=>item.kitchen_id===m.kitchen_id&&item.upgrade===m.upgrade).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label></Action>}</>}{m.status==='skipped'&&sub.status==='active'&&<details><summary>Use credit on another date</summary><Action op="meal.reschedule" hidden={{id:m.id,revision:m.revision}} label="Reserve this slot" quiet><label>New pickup date<input type="date" name="day" required/></label></Action></details>}<Link href={'/orders/'+m.id} className="text-link">Pickup details</Link></article>)}</div>
      {sub.status!=='canceled'&&<div className="grid three section-title">{(['pause','resume','cancel'] as const).map(change=><SubscriptionAction key={change} id={sub.id} change={change}/>)}</div>}
      <section className="panel section-title"><h2>Credit activity</h2><div className="table-wrap"><table><thead><tr><th>Event</th><th>Meal credits</th><th>Account amount</th><th>Time</th></tr></thead><tbody>{ledger.map(e=><tr key={e.id}><td>{e.kind}</td><td>{e.units}</td><td>{rupees(e.paise)}</td><td>{formatTime(e.created)}</td></tr>)}</tbody></table></div></section></>);
  }
  if(section==='orders'){
    const meals=await ownMeals(user.id);
    if(!detail){
      const intents=await query("select * from intents where owner=$1 and state='confirmed_simulated' order by expires desc",[user.id]);
      return layout(<><Title title="Orders and pickup" description="Track your scheduled meals and saved independent orders."/>{meals.length?<div className="grid three">{meals.map(m=><Link className="panel stack" key={m.id} href={'/orders/'+m.id}><Badge>{m.status}</Badge><h3>{m.replacement_label??m.dish}</h3><p>{m.day_label} · {m.slot} · {m.node}</p></Link>)}</div>:<Empty>No scheduled meals yet.</Empty>}{intents.length>0&&<section className="section-title"><h2>Independent orders</h2>{intents.map(i=><div className="panel" key={i.id}>{i.label} · {rupees(i.food+i.delivery+i.platform_fee)}</div>)}</section>}</>);
    }
    const meal=meals.find(m=>m.id===detail);if(!meal)notFound();
    return layout(<CustomerPickup meal={{id:meal.id,dish:meal.dish,day_label:meal.day_label,slot:meal.slot,status:meal.status,node:meal.node,pickup:meal.pickup,kitchen:meal.kitchen,cutoff:meal.cutoff,batch_id:meal.batch_id,incident:meal.incident}} owner={user.id}/>);
  }
  return layout(<>
    <Title title="Your account"/>
    <div className="grid two account-sections">
      <section id="profile" className="panel stack"><h2>Profile</h2>{phoneIdentity(user.identity)&&<p>Sign-in phone · {phoneIdentity(user.identity)}</p>}
        <Action op="account.profile" label="Save profile"><label>Name<input name="name" autoComplete="name" defaultValue={profile?.display_name??''} maxLength={80} required/></label><label>Email<input name="email" autoComplete="email" type="email" defaultValue={profile?.contact_email??''} maxLength={254}/></label></Action>
      </section>
      <section id="settings" className="panel stack"><h2>Settings</h2><Link className="text-link" href="/subscription">Manage subscriptions and meal credits</Link>{socialEnabled().google&&<LinkGoogle role="customer" linked={(await query("select 1 from social_identities where user_id=$1 and provider='google'",[user.id])).length>0}/>}</section>
      <section id="address" className="panel stack"><h2>Saved address</h2>
        <Action op="account.address" label="Save address">
          <label>Address line<input name="address" autoComplete="street-address" defaultValue={profile?.address_line??''} maxLength={200}/></label>
          <label>City<input name="city" autoComplete="address-level2" defaultValue={profile?.city??''} maxLength={80}/></label>
          <label>PIN code<input name="postal" autoComplete="postal-code" inputMode="numeric" pattern="[1-9][0-9]{5}" defaultValue={profile?.postal_code??''} maxLength={6}/></label>
          <label>Preferred pickup point<select name="pickup" defaultValue={profile?profile.pickup_node??'':selected?.id??''}><option value="">No saved pickup point</option>{all.filter(n=>n.active&&n.zone_active&&n.permission).map(n=><option key={n.id} value={n.id}>{n.name}</option>)}</select></label>
        </Action>
      </section>
      <section id="payment" className="panel stack"><h2>Payment and card details</h2><p>There are no saved cards on this account.</p><Link className="text-link" href="/subscription">View order totals and receipts</Link></section>
    </div>
    <div className="section-title">{node?<Discovery node={node.id}/>:<section className="panel"><h2>Swiggy Food discovery</h2><Link className="text-link" href="/location">Select a pickup point to search</Link></section>}</div>
  </>);
}
