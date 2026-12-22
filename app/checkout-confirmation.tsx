import Link from 'next/link';
import {Check, MapPin} from 'lucide-react';
import {FoodCard} from './food-card';
import {dishPhoto} from '@/lib/menu-photos';
import {pickupAt} from '@/lib/rules';
import {Badge} from './ui';

type Meal={id:string;dish:string;kitchen:string;day_label:string;slot:string;status:string;replacement_label:string|null};
const dateLabel=new Intl.DateTimeFormat('en-IN',{weekday:'short',day:'numeric',month:'short',timeZone:'Asia/Kolkata'});
const timeLabel=new Intl.DateTimeFormat('en-IN',{hour:'numeric',minute:'2-digit',timeZone:'Asia/Kolkata'});

export function CheckoutConfirmation({id,name,pickup,meals,single}:{id:string;name:string;pickup:string;meals:Meal[];single:boolean}){
  return <section className="checkout-confirmation">
    <header className="panel confirmation-banner">
      <span className="confirmation-check" aria-hidden="true"><Check size={32} strokeWidth={2.7}/></span>
      <h1>{single?'Meal confirmed':'Order confirmed'}</h1>
      <p>{name}</p>
      <p className="row confirmation-location"><MapPin size={17}/> {pickup}</p>
    </header>
    <div className="row spread confirmation-heading">
      <h2>Scheduled meals</h2>
      <Link className="button secondary" href={single?'/orders/'+meals[0].id:'/subscription/'+id}>{single?'View pickup details':'Manage subscription'}</Link>
    </div>
    <div className="food-card-grid">{meals.map(meal=>{
      const when=pickupAt(meal.day_label,meal.slot);
      const dish=meal.replacement_label??meal.dish;
      return <FoodCard key={meal.id} name={dish} photo={dishPhoto(dish)} detail={meal.replacement_label?'Independent delivery':meal.kitchen}>
        <p>{dateLabel.format(when)} · {meal.slot==='lunch'?'Lunch':'Dinner'}{!meal.replacement_label&&' · '+timeLabel.format(when).toUpperCase()+' IST'}</p>
        {!['scheduled','replaced'].includes(meal.status)&&<Badge>{meal.status}</Badge>}
      </FoodCard>;
    })}</div>
  </section>;
}
