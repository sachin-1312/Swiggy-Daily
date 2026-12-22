import Link from 'next/link';
import Image from 'next/image';
import {Suspense} from 'react';
import {cookies} from 'next/headers';
import {ArrowRight,CalendarDays,MapPin,Soup} from 'lucide-react';
import {principal} from '@/lib/auth';
import {catalogue,locations} from '@/lib/customer';
import {PlanCard,PlanSearch,Shell} from './ui';
import WorkspaceLoading from './workspace-loading';

export const dynamic='force-dynamic';

const steps=[
  [MapPin,'Choose your pickup point','Find a participating campus, PG or office near you.'],
  [CalendarDays,'Make the plan yours','Pick a kitchen rotation or build your weekly menu.'],
  [Soup,'Collect at your window','See pickup instructions and manage upcoming meals.'],
] as const;

export default function Landing(){
  return <Suspense fallback={<WorkspaceLoading/>}><LandingContent/></Suspense>;
}

async function LandingContent(){
  const [user,nodes,jar]=await Promise.all([principal('customer'),locations(),cookies()]);
  const selected=nodes.find(n=>n.id===jar.get('daily_node')?.value);
  const featured=selected??nodes.find(n=>n.id==='hostel')??nodes.find(n=>n.active&&n.zone_active&&n.permission);
  const plans=featured?await catalogue(featured.id):[];
  return <Shell role={user?'customer':undefined} current="/" node={selected?.name}>
    <section className="hero">
      <div className="hero-copy">
        <p className="hero-kicker">Local kitchens · Campus, PG & office pickups</p>
        <h1>Your week,<br/>well fed.</h1>
        <p>Find a meal plan near your pickup point and make it fit your week.</p>
        <form action="/kitchens" className="plan-search hero-search" role="search" aria-label="Find kitchens by PIN">
          <label className="search-field"><span className="sr-only">PIN code</span><MapPin size={18}/><input name="pin" inputMode="numeric" autoComplete="postal-code" pattern="[1-9][0-9]{5}" maxLength={6} placeholder="Enter your 6-digit PIN" required/></label><button className="button">Find kitchens</button>
        </form>
        <Link href="/kitchens" className="hero-location"><MapPin size={18}/> Browse pickup points <ArrowRight size={16}/></Link>
      </div>
      <div className="hero-image"><Image src="/thali.webp" alt="Indian thali with dal, rice, roti and seasonal vegetables" fill priority sizes="(max-width: 899px) 100vw, 45vw"/></div>
    </section>
    <nav className="category-strip" aria-label="Browse meal plans">
      <Link href="/plans"><span className="icon-block"><Soup size={19}/></span>All plans</Link>
      <Link href="/plans?duration=1"><span className="icon-block"><CalendarDays size={19}/></span>Weekly plans</Link>
      <Link href="/plans?duration=4"><span className="icon-block"><CalendarDays size={19}/></span>Four-week plans</Link>
      <Link href="/location"><span className="icon-block"><MapPin size={19}/></span>Pickup locations</Link>
    </nav>
    <section className="store-section"><div className="section-head"><div><h2>Meal plans near you</h2><p>{featured?featured.name+(selected?'':' · Example pickup point'):'Select a pickup point to browse its plans.'}</p></div><PlanSearch/></div>
      {featured&&plans.length>0?<div className="plan-grid">{plans.slice(0,4).map(p=><PlanCard key={p.id} qNode={featured.id} plan={{id:p.id,name:p.name,description:p.description,price:p.price,weeks:p.weeks,dinner:p.dinner}}/>)}</div>:<Link className="button secondary" href="/location">Find my pickup point</Link>}
    </section>
    <section className="store-section" id="how"><div className="section-head"><h2>How Daily works</h2></div><div className="grid three">
      {steps.map(([Icon,title,description])=><article className="panel how-card" key={title}><span className="icon-block"><Icon size={22}/></span><div><h3>{title}</h3><p>{description}</p></div></article>)}
    </div></section>
  </Shell>;
}

