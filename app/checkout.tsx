import Link from 'next/link';
import {CalendarDays, CreditCard, MapPin, ShoppingBag} from 'lucide-react';
import {formatTime,rupees} from '@/lib/rules';
import type {quoteDraft} from '@/lib/customer';
import {Action} from './components';
import {Title} from './ui';

type Quote=Awaited<ReturnType<typeof quoteDraft>>;

export function Checkout({quote:q,pickup,back}:{quote:Quote;pickup:{name:string;pickup:string};back:string}){
  const first=q.meals[0];
  const independent=q.independent.food>0;
  const charges=[
    ['Base plan',rupees(q.base)],
    ...(q.extras?[['Dish upgrades',rupees(q.extras)]]:[]),
    ['Campus pickup','Included'],
    ...(independent?[
      ['Independent dishes',rupees(q.independent.food)],
      ['Plan meal allowance','−'+rupees(q.independent.credit)],
      ['Platform fee',rupees(q.independent.platform)],
      ['Rider delivery fee',rupees(q.independent.delivery)],
    ]:[]),
  ];
  return <section className="checkout-page">
    <Link className="text-link back-link" href={back}>← {q.draft.single_meal?'Back to kitchens':'Back to planner'}</Link>
    <Title title="Review checkout" description="Review your meals, pickup point and bill before confirming."/>
    <div className="checkout-layout">
      <div className="stack checkout-details">
        <section className="panel checkout-section"><h2><MapPin size={20}/> Pickup point</h2><strong>{pickup.name}</strong><p>{pickup.pickup}</p></section>
        <section className="panel checkout-section">
          <div className="row spread"><h2><CalendarDays size={20}/> Meal schedule</h2><span className="muted">{q.meals.length} {q.meals.length===1?'meal':'meals'}</span></div>
          <ul className="checkout-meals">{q.meals.map(m=><li key={m.day+m.slot}>
            <div><strong>{m.replacement?.name??m.name}</strong><p>{m.replacement?.restaurant??m.kitchen}</p></div>
            <div><span>{m.day} · {m.slot}</span><p>{m.replacement?'Independent delivery':'Pickup · '+(m.slot==='lunch'?'12:00 PM':'8:00 PM')+' IST'}</p></div>
          </li>)}</ul>
        </section>
      </div>
      <aside className="panel checkout-bill">
        <h2><ShoppingBag size={20}/> Bill details</h2>
        <p className="muted">{q.draft.single_meal?first.name:'Daily meal plan'}</p>
        <div className="totals">{charges.map(([label,value])=><p key={label}>{label}<strong>{value}</strong></p>)}<p>Total <strong>{rupees(q.total)}</strong></p></div>
        <div className="checkout-payment">
          <h3><CreditCard size={19}/> Payment</h3>
          <Action op="checkout" hidden={{id:q.draft.id,hash:q.hash}} label={q.draft.single_meal?'Confirm meal':'Confirm order'}/>
          <p className="muted">No charge at checkout.</p>
          <small>Price held until {formatTime(q.expires)}.</small>
          <p><Link className="text-link" href="/orders">View existing orders</Link></p>
        </div>
      </aside>
    </div>
  </section>;
}
