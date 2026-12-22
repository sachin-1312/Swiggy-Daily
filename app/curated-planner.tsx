'use client';

import Link from 'next/link';
import {useState} from 'react';
import {Pencil} from 'lucide-react';
import {rupees} from '@/lib/rules';
import {demoDelivery,demoPlatformFee} from '@/lib/demo-food';
import {Action} from './components';
import {Discovery} from './discovery';
import {WeeklySchedule,type ScheduleMeal} from './weekly-schedule';
import {FoodCard} from './food-card';
import {dishPhoto} from '@/lib/menu-photos';

type Dish={id:string;name:string;kitchen:string;upgrade:number};
type Fields={id:string;revision:number;day:string;slot:string};

function MealChoices({node,meal,menus,fields}:{node:string;meal:ScheduleMeal;menus:Dish[];fields:Fields}){
  const [source,setSource]=useState<'daily'|'delivery'>('daily');
  return <section className="stack customize-options">
    <div className="row spread food-section-heading"><h3>Choose a dish</h3><div className="food-tabs" role="group" aria-label="Meal source">
      <button type="button" aria-pressed={source==='daily'} onClick={()=>setSource('daily')}>Daily pickup</button>
      <button type="button" aria-pressed={source==='delivery'} onClick={()=>setSource('delivery')}>Independent delivery</button>
    </div></div>
    {source==='daily'?<>
      <div className="food-card-grid" aria-label="Daily dishes">{menus.map(m=>{
        const selected=m.id===meal.menu&&meal.status!=='delivery';
        return <FoodCard key={m.id} name={m.name} detail={m.kitchen} photo={dishPhoto(m.name)} price={m.upgrade?'+'+rupees(m.upgrade):'Included'}>
          {selected?<span className="food-current">Selected meal</span>:<Action op="draft.customize-meal" hidden={{...fields,kind:'partner',item:m.id}} label="Choose dish" ariaLabel={'Choose dish '+m.name+' from '+m.kitchen} quiet/>}
        </FoodCard>;
      })}</div>
      <a href="/menu-photos/credits.html" className="food-credits">Photo credits</a>
    </>:<>
      <p>Independent meals use separate delivery. Checkout shows your meal allowance, {rupees(demoPlatformFee)} platform fee, and {rupees(demoDelivery)} rider delivery fee.</p>
      <Discovery node={node} selectDish={(dish,restaurant)=><Action op="draft.customize-meal" hidden={{...fields,kind:'independent',item:dish.id,restaurant}} label="Select" ariaLabel={'Select '+dish.name} quiet/>}/>
    </>}
  </section>;
}

export function CuratedPlanner({id,revision,node,name,location,start,weeks,meals,menus}:{id:string;revision:number;node:string;name:string;location:string;start:string;weeks:number;meals:ScheduleMeal[];menus:Dish[]}){
  return <div className="stack curated-planner">
    <WeeklySchedule name={name} location={location} start={start} days={weeks*7} meals={meals} inline editMeal={meal=>{
      const fields={id,revision,day:meal.day,slot:meal.slot};
      return <details className="plan-customize" key={meal.id}>
        <summary className="button secondary"><Pencil size={16}/> Customize</summary>
        <MealChoices node={node} meal={meal} menus={menus} fields={fields}/>
      </details>;
    }}/>
    <div className="row"><Link className="button" href={'/checkout/'+id}>Review checkout</Link></div>
  </div>;
}
