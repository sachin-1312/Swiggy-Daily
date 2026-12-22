'use client';

import Link from 'next/link';
import {useId,useRef,useState} from 'react';
import {CalendarDays,ChevronLeft,ChevronRight,Clock3,LockKeyhole,MapPin,X} from 'lucide-react';
import {datePlus,formatTime} from '@/lib/rules';
import {dishPhoto} from '@/lib/menu-photos';
import {Action,SubscriptionAction} from './components';

export type ScheduleMeal={id:string;day:string;dish:string;kitchen?:string;slot:string;status:string;cutoff?:string;editable?:boolean;revision?:number;menu?:string;options?:{id:string;name:string}[]};
const dateLabel=(day:string,options:Intl.DateTimeFormatOptions)=>new Intl.DateTimeFormat('en-IN',{...options,timeZone:'UTC'}).format(new Date(day+'T00:00:00Z'));
const label=(status:string)=>({scheduled:'Scheduled',skipped:'Skipped',paused:'Paused',preview:'On the menu',delivery:'Independent delivery',locked:'Locked',ready:'Ready for pickup'}[status]??status.replaceAll('_',' '));

export function WeeklySchedule({name,location,start,today=start,days=7,meals,subscription,status,inline=false,editMeal}:{name:string;location:string;start:string;today?:string;days?:number;meals:ScheduleMeal[];subscription?:string;status?:string;inline?:boolean;editMeal?:(meal:ScheduleMeal)=>React.ReactNode}){
  const dialog=useRef<HTMLDialogElement>(null),heading=useId();
  const dayOffset=Math.floor((Date.parse(today)-Date.parse(start))/86_400_000);
  const initialWeek=Math.min(Math.max(0,Math.floor(dayOffset/7)),Math.ceil(days/7)-1);
  const [week,setWeek]=useState(initialWeek),[selected,choose]=useState(0);
  const [panel,setPanel]=useState<'meal'|'pause'|'resume'|null>(null);
  const weekStart=datePlus(start,week*7), weekEnd=datePlus(weekStart,6);
  const visible=Array.from({length:7},(_,i)=>datePlus(weekStart,i));
  const weekMeals=meals.filter(m=>m.day>=weekStart&&m.day<=weekEnd);
  const active=weekMeals.filter(m=>m.day===visible[selected]);
  const [chosen,setChosen]=useState('');
  const focused=active.find(m=>m.id===chosen)??active[0];
  const subscriptionOnHold=status==='paused'||meals.some(m=>m.status==='paused'&&m.editable);
  const move=(direction:number)=>{setWeek(week+direction);choose(0);setPanel(null);};
  const calendar=<section className="weekly-body">
        <div className="row spread weekly-week"><div><h3>{dateLabel(weekStart,{day:'numeric',month:'short'})} – {dateLabel(weekEnd,{day:'numeric',month:'short'})}</h3><p>{weekMeals.filter(m=>['preview','delivery','scheduled','locked','preparing','packed','ready','collected','dispatched'].includes(m.status)).length} meals{subscription?' · '+weekMeals.filter(m=>m.status==='skipped').length+' skipped':''}</p></div><div className="row"><button type="button" className="icon-button" disabled={week===0} aria-label="Previous week" onClick={()=>move(-1)}><ChevronLeft size={21}/></button><button type="button" className="icon-button" disabled={(week+1)*7>=days} aria-label="Next week" onClick={()=>move(1)}><ChevronRight size={21}/></button></div></div>
        <div className="weekly-grid" aria-label="Seven days of meals">{visible.map((day,i)=>{
          const items=weekMeals.filter(m=>m.day===day), first=items[0];
          const photo=first&&dishPhoto(first.dish);
          return <article key={day} data-selected={i===selected}><button type="button" className="weekly-day" aria-pressed={i===selected} onClick={()=>{choose(i);setPanel('meal');}}><span>{dateLabel(day,{weekday:'short'})}</span><strong>{dateLabel(day,{day:'numeric'})}</strong></button><div className="weekly-day-content">{first?<>{photo&&<div className="weekly-photo" style={{backgroundImage:'url('+photo+')'}} aria-hidden="true"/>}<div className="weekly-meal-text">{items.map(meal=><button type="button" key={meal.id} onClick={()=>{choose(i);setChosen(meal.id);setPanel('meal');}} className="weekly-dish"><small>{meal.slot}</small><strong>{meal.dish}</strong><span className={'j-state '+meal.status}>{label(meal.status)}</span></button>)}</div></>:<div className="weekly-empty"><CalendarDays size={20}/><span>No meal</span></div>}</div></article>;
        })}</div>
        <section className="weekly-selection" aria-label="Selected meal">
          {panel==='pause'||panel==='resume'?<SubscriptionAction id={subscription!} change={panel}/>:focused?<><div><p className="j-kicker">{dateLabel(focused.day,{weekday:'long',day:'numeric',month:'short'})} · {focused.slot}</p><h3>{focused.dish}</h3>{focused.kitchen&&<p>{focused.kitchen}</p>}{focused.cutoff&&<p className="row"><Clock3 size={15}/> Changes close {formatTime(focused.cutoff)}</p>}</div>
            {editMeal?editMeal(focused):focused.revision&&focused.editable&&['scheduled','skipped'].includes(focused.status)?<div className="weekly-meal-actions" key={focused.id}>
              {focused.status==='scheduled'?<><details><summary>Skip meal</summary><p>This returns a meal credit after confirmation.</p><Action op="meal" hidden={{id:focused.id,revision:focused.revision,change:'skip'}} label="Confirm skip" quiet/></details>{!!focused.options?.length&&<details><summary>Edit meal</summary><Action op="meal" hidden={{id:focused.id,revision:focused.revision,change:'swap'}} label="Save meal" quiet><label>Choose dish<select name="menu" defaultValue={focused.menu}>{focused.options.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label></Action></details>}</>:<Action op="meal" hidden={{id:focused.id,revision:focused.revision,change:'restore'}} label="Restore meal" quiet/>}
            </div>:focused.status==='preview'?<span className="j-state preview">Plan preview</span>:<span className="row muted">{focused.status==='skipped'?'Skip recorded':<><LockKeyhole size={16}/> {['scheduled','locked'].includes(focused.status)?'Cutoff closed':label(focused.status)}</>}</span>}
          </>:<div><h3>No meal scheduled</h3><p>{dateLabel(visible[selected],{weekday:'long',day:'numeric',month:'short'})}</p></div>}
        </section>
      </section>;
  if(inline)return <section className="panel draft-calendar" aria-label="Weekly calendar">{calendar}</section>;
  return <>
    <button type="button" className={subscription?'button':'button secondary'} onClick={()=>dialog.current?.showModal()}><CalendarDays size={18}/>{subscription?'Open weekly calendar':'Preview weekly calendar'}</button>
    <dialog ref={dialog} className="weekly-dialog" aria-labelledby={heading}>
      <header className="weekly-header"><span className="j-icon"><CalendarDays size={24}/></span><div><p className="j-kicker">{subscription?'YOUR MEAL PLAN':'PLAN PREVIEW'}</p><h2 id={heading}>Weekly calendar</h2><p>{name} <span aria-hidden="true">·</span> <MapPin size={13}/> {location}</p></div><button type="button" className="icon-button" aria-label="Close weekly calendar" onClick={()=>dialog.current?.close()}><X size={22}/></button></header>
      {calendar}
      <footer className="weekly-footer"><div className="row">{subscription&&status!=='canceled'&&status!=='expired'&&<button type="button" className="button secondary" onClick={()=>setPanel(panel==='pause'||panel==='resume'?'meal':subscriptionOnHold?'resume':'pause')}>{subscriptionOnHold?'Resume plan':'Pause plan'}</button>}{subscription&&focused&&panel!=='pause'&&panel!=='resume'&&<Link href={'/orders/'+focused.id} className="text-link" onClick={()=>dialog.current?.close()}>Pickup details</Link>}</div><button type="button" className="button" onClick={()=>dialog.current?.close()}>Done</button></footer>
    </dialog>
  </>;
}
