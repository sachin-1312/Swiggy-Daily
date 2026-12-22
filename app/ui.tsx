import Link from 'next/link';
import {
  ArrowUpRight, Bell, CalendarDays, Check, ChefHat, ChevronDown, ChevronRight, Circle, ClipboardList, Clock3, Croissant,
  Gauge, House, LayoutDashboard, MapPin, MessagesSquare, PackageCheck, ReceiptText, ScrollText, Search,
  Settings2, Soup, Store, Truck, UserRound, UtensilsCrossed, Wifi,
} from 'lucide-react';
import type {LucideIcon} from 'lucide-react';
import type {Role} from '@/lib/auth';
import {Action} from './components';
import {AccountMenu} from './account-menu';
import {RefreshView,WorkspaceMenu} from './workspace-controls';
import {rupees} from '@/lib/rules';
import {planPhoto} from '@/lib/menu-photos';

type NavItem = {href:string; label:string; icon:LucideIcon};
const customer:NavItem[]=[
  {href:'/home',label:'Home',icon:House},{href:'/kitchens',label:'Kitchens',icon:Store},
  {href:'/customize',label:'Customize',icon:CalendarDays},{href:'/subscription',label:'Subscription',icon:PackageCheck},
  {href:'/orders',label:'Orders',icon:ReceiptText},
];
const partnerGroups=[
  {name:'Workspace',items:[['','Overview',LayoutDashboard],['orders','Orders',ClipboardList],['dispatch','Packing & dispatch',Truck],['pickup','Campus pickup',MapPin],['prep','Prep sheets',ReceiptText],['menus','Menus',Soup],['capacity','Capacity',Gauge]]},
  {name:'Support',items:[['queries','Customer queries',MessagesSquare],['reviews','Meal reviews',UtensilsCrossed],['notifications','Notifications',Bell],['issues','Issues',ClipboardList]]},
] as const;
const adminGroups=[
  {name:'Operations',items:[['','Overview',LayoutDashboard],['subscriptions','Subscriptions',ClipboardList],['deliveries','Deliveries',Truck],['handoff','Campus handoff',MapPin],['analytics','Analytics',Gauge]]},
  {name:'Marketplace',items:[['zones','Zones',MapPin],['restaurants','Restaurants',Store],['plans','Plans',Soup]]},
  {name:'Support',items:[['support','Support',MessagesSquare]]},
  {name:'Administration',items:[['audit','Audit',ScrollText],['integrations','Integrations',Wifi]]},
] as const;

export function Brand({href='/'}:{href?:string}){
  return <Link href={href} className="brand" aria-label="Daily home"><span className="brand-mark"><UtensilsCrossed size={17}/></span><span>daily<span className="brand-dot">.</span></span></Link>;
}
export function Badge({children}:{children:React.ReactNode}){
  const label=String(children).replaceAll('_',' ');
  const tone=['active','approved','scheduled','collected','open','connected','available'].includes(label.toLowerCase())?'good':
    ['failed','canceled','denied','unavailable'].includes(label.toLowerCase())?'bad':
    ['waitlist','pending','delayed','paused'].includes(label.toLowerCase())?'warning':
    ['locked','preparing','dispatched','assigned','in transit','ready','packed'].includes(label.toLowerCase())?'info':'neutral';
  return <span className={'badge '+tone}>{label}</span>;
}
function NavLink({item,current,className}:{item:NavItem;current:string;className?:string}){
  const Icon=item.icon;
  const active=current===item.href||(!['/admin','/restaurant'].includes(item.href)&&current.startsWith(item.href+'/'));
  return <Link href={item.href} className={className} title={item.label} aria-current={active?'page':undefined}><Icon size={20}/><span>{item.label}</span></Link>;
}
export function PlanSearch({value='',duration='',node='',hero=false}:{value?:string;duration?:string;node?:string;hero?:boolean}){
  return <form className={'plan-search'+(hero?' hero-search':'')} action="/plans" role="search" aria-label="Find meal plans">
    <label className="search-field"><span className="sr-only">Search meal plans</span><Search size={18}/><input type="search" name="q" defaultValue={value} placeholder="Search meal plans" maxLength={80}/></label>
    {node&&<input type="hidden" name="node" value={node}/>}
    {duration&&<input type="hidden" name="duration" value={duration}/>}<button className="button" type="submit">Search</button>
  </form>;
}
function Workspace({role,current,scope,unread,children}:{role:'restaurant'|'admin';current:string;scope?:string;unread?:number;children:React.ReactNode}){
  const groups=role==='admin'?adminGroups:partnerGroups;
  const title=role==='admin'?'Admin console':'Restaurant workspace';
  const nav=(mobile=false)=><nav className="work-nav" aria-label={mobile?'Workspace menu':'Workspace'}>{groups.map(group=><div className="work-nav-group" key={group.name}><div className="work-nav-group-title">{group.name}</div>{group.items.map(([route,label,icon])=><NavLink key={label} item={{href:'/'+role+(route?'/'+route:''),label,icon}} current={current}/>)}</div>)}</nav>;
  const signout=<Action op="logout" label="Sign out" hidden={{role}} quiet/>;
  const tabs=(role==='admin'?[
    {href:'/admin',label:'Overview',icon:LayoutDashboard},{href:'/admin/subscriptions',label:'Subscriptions',icon:ClipboardList},{href:'/admin/support',label:'Support',icon:MessagesSquare},
  ]:[
    {href:'/restaurant/orders',label:'Orders',icon:ClipboardList},{href:'/restaurant/menus',label:'Menus',icon:Soup},{href:'/restaurant/capacity',label:'Capacity',icon:Gauge},
  ]);
  return <div className={`operations operations--${role}`}>
    <a className="skip-link" href="#main">Skip to content</a>
    <aside className="sidebar"><div className="work-brand"><Brand href={'/'+role}/><p>{title}</p></div>{nav()}<div className="workspace-signout">{signout}</div></aside>
    <div className="ops-area">
      <header className="ops-top">
        <div className="workspace-scope"><span className="scope-icon">{role==='admin'?<MapPin size={18}/>:<Store size={18}/>}</span><div><small>{role==='admin'?'Workspace':'Assigned kitchen'}</small><strong>{scope??(role==='admin'?'All service areas':'Partner access')}</strong></div></div>
        {role==='admin'&&<form className="workspace-search" action="/admin/subscriptions" role="search" aria-label="Find a subscription"><label className="search-field"><span className="sr-only">Subscription ID</span><Search size={17}/><input type="search" name="id" placeholder="Find subscription by ID"/></label><button type="submit" className="icon-button" aria-label="Find subscription"><ChevronRight size={18}/></button></form>}
        <div className="workspace-tools">{role==='restaurant'&&<Link className="icon-button notice-bell" href="/restaurant/notifications" aria-label={'Notifications · '+(unread??0)+' unread'}><Bell size={19}/>{!!unread&&<strong>{unread}</strong>}</Link>}<RefreshView/><span className="workspace-avatar" aria-hidden="true">{role==='admin'?<Settings2 size={17}/>:<ChefHat size={17}/>}</span></div>
        <div className="responsive-work-nav"><nav aria-label="Workspace shortcuts">{tabs.map(item=><NavLink key={item.href} item={item} current={current}/>)}</nav><WorkspaceMenu title={title}>{nav(true)}{signout}</WorkspaceMenu></div>
      </header>
      <main id="main" className="ops-main" tabIndex={-1}>{children}</main>
    </div>
  </div>;
}
export function Shell({children,role,current='',node,scope,unread}:{children:React.ReactNode;role?:Role;current?:string;node?:string;scope?:string;unread?:number}){
  if(role==='admin'||role==='restaurant')return <Workspace role={role} current={current} scope={scope} unread={unread}>{children}</Workspace>;
  const immersive=/^\/(checkout\/|login(?:\/|$)|admin(?:\/|$)|customize\/)/.test(current);
  return <div className={'storefront'+(role==='customer'&&!immersive?' has-mobile-nav':'')}>
    <a className="skip-link" href="#main">Skip to content</a>
    <header className="header"><div className="header-inner">
      <Brand/>
      <Link className="location-link" href="/location"><MapPin size={19}/><span><small>Pickup point</small><strong>{node??'Choose location'}</strong></span><ChevronDown size={15}/></Link>
      {role==='customer'?<><nav className="customer-nav" aria-label="Customer">{customer.map(item=><NavLink key={item.href} item={item} current={current}/>)}<AccountMenu active={current==='/account'}/></nav><Link className="icon-button customer-bell" href="/notifications" aria-label="Notifications"><Bell size={20}/></Link></>:<nav className="public-nav" aria-label="Site"><Link className="public-plans" href="/plans"><Search size={18}/>Browse plans</Link><Link href="/login" className="button secondary"><UserRound size={17}/>Sign in</Link></nav>}
    </div></header>
    <main className="main" id="main" tabIndex={-1} data-section={current.split('/')[1]||'storefront'}>{children}</main>
    <footer className="footer"><Brand/><Link href="/location">Pickup locations <ArrowUpRight size={14}/></Link></footer>
  </div>;
}
export function Title({title,eyebrow,description,actions}:{title:string;eyebrow?:string;description?:string;actions?:React.ReactNode}){
  return <div className="title"><div>{eyebrow&&<div className="eyebrow">{eyebrow}</div>}<h1>{title}</h1>{description&&<p>{description}</p>}</div>{actions&&<div className="row">{actions}</div>}</div>;
}
export function Empty({children}:{children:React.ReactNode}){
  return <div className="empty"><span className="icon-block"><Croissant size={21}/></span><div>{children}</div></div>;
}
export function MealProgress({status}:{status:string}){
  const steps=[
    ['scheduled','Meal scheduled'],
    ['locked','Confirmed at cutoff'],
    ['preparing','In preparation'],
    ['packed','Packed for dispatch'],
    ['dispatched','En route to pickup point'],
    ['ready','Ready for pickup'],
    ['collected','Collected'],
  ] as const;
  const index=steps.findIndex(([state])=>state===status);
  if(index<0)return null;
  return <section className="panel stack"><h2>Meal progress</h2><ol className="meal-progress" aria-label="Meal progress">
    {steps.map(([state,label],i)=><li key={state} aria-current={index===i?'step':undefined} data-complete={i<index}>
      <span className="progress-dot">{i<index?<Check size={15}/>:i===index?<Clock3 size={15}/>:<Circle size={12}/>}</span>
      <div><strong>{label}</strong><small>{i<index?'Completed':i===index?'Current status':'Upcoming'}</small></div>
    </li>)}
  </ol></section>;
}
export function PlanCard({plan,qNode}:{plan:{name:string;description:string;price:number;id:string;weeks:number;dinner:boolean};qNode?:string}){
  const href='/plans/'+plan.id+(qNode?'?node='+encodeURIComponent(qNode):'');
  const photo=planPhoto(plan.id);
  return <article className="plan-card"><Link href={href} className="plan-card-cover"><div className={'plan-photo photo-'+photo+(plan.dinner?' alternate':'')} aria-hidden="true"/><h3>{plan.name}</h3></Link>
    <div className="plan-body"><div className="plan-meta"><span><CalendarDays size={15}/>{plan.weeks===1?'One week':'Four weeks'}</span><span><Clock3 size={15}/>{plan.dinner?'Lunch & dinner':'Lunch'}</span></div>
    <div className="plan-price row spread"><div><strong className="price">{rupees(plan.price)}</strong><small>{plan.weeks*(plan.dinner?10:5)} meals</small></div><Link className="text-link plan-view" href={href}>View plan <ChevronRight size={17}/></Link></div></div>
  </article>;
}

