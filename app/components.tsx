'use client';
import {useActionState,useState, type ReactNode} from 'react';
import {useFormStatus} from 'react-dom';
import {submit,type Feedback} from './actions';
import {rupees} from '@/lib/rules';

export function Submit({children,quiet=false,name,value,ariaLabel}:{children:ReactNode;quiet?:boolean;name?:string;value?:string;ariaLabel?:string}){
  const {pending}=useFormStatus();
  return <button className={quiet?'button secondary submit-button':'button submit-button'} disabled={pending} aria-busy={pending||undefined} aria-label={pending?'Working':ariaLabel} name={name} value={value}><span className={pending?'submit-pending-label':undefined}>{children}</span>{pending&&<span className="submit-spinner" aria-hidden="true"/>}</button>;
}
export function Action({op,children,hidden={},label='Save',ariaLabel,quiet=false,inline=false}:{op:string;children?:ReactNode;hidden?:Record<string,string|number>;label?:string;ariaLabel?:string;quiet?:boolean;inline?:boolean}){
  const [state,formAction]=useActionState(submit.bind(null,op),{} as Feedback);
  return <form action={formAction} className={inline?'inline-form':'action-form'}>
    {Object.entries(hidden).map(([key,value])=><input type="hidden" key={key} name={key} value={value}/>)}
    {children}<Submit quiet={quiet} ariaLabel={ariaLabel}>{label}</Submit><FeedbackText state={state}/>
  </form>;
}
export function FeedbackText({state}:{state:Feedback}){
  return <>{state.error&&<p role="alert" className="feedback error">{state.error}</p>}{state.notice&&<p role="status" className="feedback">{state.notice}</p>}</>;
}
export function SubscriptionAction({id,change}:{id:string;change:'pause'|'resume'|'cancel'}){
  const [state,run]=useActionState(submit.bind(null,'subscription'),{} as Feedback);
  const preview=state.preview;
  const label=change[0].toUpperCase()+change.slice(1);
  return <div className="control-card">
    <h3>{label} subscription</h3>
    <form action={run} className="action-form">
      <input type="hidden" name="id" value={id}/><input type="hidden" name="change" value={change}/>
      {change==='pause'&&(preview?<><input type="hidden" name="start" value={preview.start}/><input type="hidden" name="end" value={preview.end}/></>:<div className="form-row"><label>Pause starts<input type="date" name="start" required/></label><label>Ends before<input type="date" name="end" required/></label></div>)}
      {preview&&<p className="feedback">{preview.count} editable meals affected. {preview.unchanged} committed meals stay in place. {preview.refund>0&&`Planned credit adjustment: ${rupees(preview.refund)}.`}</p>}
      {preview?<Submit name="confirm" value="yes">Confirm {change}</Submit>:<Submit quiet>Preview {change}</Submit>}
      <FeedbackText state={state}/>
    </form>
  </div>;
}
export function DraftForm({id,revision,weeks,starts,custom,meals,menus}:{id:string;revision:number;weeks:number;starts:string;custom:boolean;meals:{day:string;slot:string;menuId:string}[];menus:{id:string;name:string;kitchen:string;upgrade:number}[]}){
  const [state,run]=useActionState(submit.bind(null,'draft.save'),{} as Feedback);
  const [week,setWeek]=useState(0);const [selected,setSelected]=useState<Record<string,string>>({});
  const first=starts??meals[0]?.day??'';
  const dates=Array.from({length:weeks*7},(_,i)=>{const d=new Date(first+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+i);return d.toISOString().slice(0,10);});
  return <form action={run} className="planner-layout">
    <input type="hidden" name="id" value={id}/><input type="hidden" name="revision" value={revision}/>
    <section className="panel">
      <div className="row spread"><h2>Weekly schedule</h2><label>Week<select aria-label="Week" value={week} onChange={e=>setWeek(Number(e.target.value))}>{Array.from({length:weeks},(_,i)=><option value={i} key={i}>Week {i+1}</option>)}</select></label></div>
      <div className="week-grid">{dates.map((date,i)=><div className="calendar-day" key={date} hidden={Math.floor(i/7)!==week}><h3>{new Date(date+'T12:00:00Z').toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short'})}</h3>
        {['lunch','dinner'].map(slot=>{
          const key=date+'|'+slot, meal=meals.find(x=>x.day===date&&x.slot===slot);
          if(!custom&&!meal)return null;
          const val=selected[key]??meal?.menuId??'';
          return <label key={key} className="meal-field">{slot==='lunch'?'Lunch · 12:00':'Dinner · 20:00'}<input name="meal" type="hidden" value={key+'|'+val}/>
          <select aria-label={date+' '+slot} value={val} onChange={e=>setSelected(old=>({...old,[key]:e.target.value}))}>
          {custom&&<option value="">No meal</option>}{menus.map(m=><option key={m.id} value={m.id}>{m.name} · {m.kitchen}{m.upgrade?' '+rupees(m.upgrade):''}</option>)}</select></label>;
        })}
      </div>)}</div>
    </section>
    <aside className="panel summary"><h2>Review your plan</h2><p>Partner meals are collected at your selected pickup point. Premium dishes are priced in the checkout preview.</p>
      <Submit quiet name="next" value="save">Save draft</Submit><Submit name="next" value="checkout">Review checkout</Submit>
      <FeedbackText state={state}/>
    </aside>
  </form>;
}
export function Intent({draft,meal}:{draft?:string;meal?:string}){
  const [state,run]=useActionState(submit.bind(null,'intent.quote'),{} as Feedback);
  const q=state.quote;
  return <div className="panel"><h2>{meal?'Replace with an independent meal':'Independent order preview'}</h2><p>{meal?'Prices and delivery are estimates. Confirming removes this meal from the kitchen’s Daily schedule.':'Delivery is booked separately from campus pickup.'}</p>
    <form action={run} className="action-form"><input name="draft" type="hidden" value={draft??''}/><input name="meal" type="hidden" value={meal??''}/>
      <label>Example dish<select name="item"><option value="thali">Homestyle thali · ₹350</option><option value="bowl">Chana rice bowl · ₹250</option></select></label>
      <Submit quiet>{meal?'Compare with this meal allowance':'Compare with first meal allowance'}</Submit><FeedbackText state={state}/>
    </form>
    {q&&<div className="stack"><p>Food {rupees(q.food)} + delivery {rupees(q.delivery)}. Illustrative allowance {rupees(q.allowance)}. Extra {rupees(q.extra)} · residual {rupees(q.residual)}.</p><Action op="intent.confirm" hidden={{id:q.id}} label={q.replacement?'Confirm replacement':'Save order'}/></div>}
  </div>;
}

