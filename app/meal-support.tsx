import Link from 'next/link';
import {Bell,Check,Clock3,KeyRound,MapPin,MessageCircle,Star} from 'lucide-react';
import type {Principal} from '@/lib/auth';
import {query} from '@/lib/db';
import {categories,inbox} from '@/lib/feedback';
import {pickupCode} from '@/lib/operations';
import {formatTime} from '@/lib/rules';
import {Action,Intent} from './components';
import {dateTitle} from './fulfilment';
import {Badge,Empty,MealProgress,Title} from './ui';
import {RefreshHandoff} from './workspace-controls';

type Meal={id:string;dish:string;day_label:string;slot:string;status:string;node:string;pickup:string;kitchen:string;cutoff:Date;batch_id:string|null;incident:string|null};
type Thread={id:string;detail:string;category:string;status:string;dish?:string;day_label?:string;messages:{id:string;role:string;body:string;created:string}[]};
type Review={meal_id:string;rating:number;comment:string;reply:string|null;dish?:string;day_label?:string};
const threadFields="c.*,coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'role',r.role,'body',r.body,'created',r.created) order by r.id) from case_replies r where r.case_id=c.id),'[]') messages";

function Conversation({entry,role}:{entry:Thread;role:'customer'|'restaurant'}){
  return <article className="query-thread" id={'query-'+entry.id}><div className="row spread"><div><h3>{entry.category}{entry.dish?' · '+entry.dish:''}</h3>{entry.day_label&&<p className="muted">{dateTitle(entry.day_label)}</p>}</div><Badge>{entry.status}</Badge></div><p className="query-message">{entry.detail}</p>{entry.messages.map(m=><div className="query-message reply-message" key={m.id}><small>{m.role==='restaurant'?'Kitchen':'Customer'} · {formatTime(m.created)}</small><p>{m.body}</p></div>)}<div className="stack">{entry.status!=='resolved'&&<details><summary>Write a reply</summary><Action op="query.update" hidden={{id:entry.id,role,change:'reply'}} label="Send reply"><label>Reply<textarea name="body" required maxLength={500}/></label></Action></details>}<Action op="query.update" hidden={{id:entry.id,role,change:entry.status==='resolved'?'reopen':'resolve'}} label={entry.status==='resolved'?'Reopen query':'Resolve query'} quiet/></div></article>;
}
function ReviewText({review}:{review:Review}){
  return <><div className="row rating-stars" aria-label={review.rating+' out of 5 stars'}>{Array.from({length:5},(_,i)=><Star key={i} size={18} fill={i<review.rating?'currentColor':'none'} aria-hidden="true"/>)}</div>{review.comment&&<p>{review.comment}</p>}{review.reply&&<div className="query-message reply-message"><small>Kitchen reply</small><p>{review.reply}</p></div>}</>;
}

export async function CustomerPickup({meal,owner}:{meal:Meal;owner:string}){
  const [[timing],[thread],[review]]=await Promise.all([
    query<{valid:boolean;arrived_at:Date|null;collected_at:Date|null}>("select clock_timestamp()<((m.day+2)::timestamp at time zone 'Asia/Kolkata') valid,r.arrived_at,p.created collected_at from meals m left join batches b on b.id=m.batch_id left join meal_runs r on r.id=b.run_id left join pickups p on p.meal_id=m.id where m.id=$1 and m.owner=$2",[meal.id,owner]),
    query<Thread>('select '+threadFields+' from cases c where c.meal_id=$1 and c.owner=$2 and c.category is not null',[meal.id,owner]),
    query<Review>('select r.* from meal_reviews r join meals m on m.id=r.meal_id where r.meal_id=$1 and m.owner=$2',[meal.id,owner]),
  ]);
  const ready=meal.status==='ready',done=meal.status==='collected';
  const code=ready&&meal.batch_id&&timing?.valid?pickupCode(meal.id,meal.batch_id):null;
  return <><RefreshHandoff/><Link className="text-link back-link" href="/orders">← Orders and pickup</Link>
    <Title title="Campus pickup" description={meal.dish+' · '+meal.kitchen} actions={<Badge>{ready?'Ready for pickup':meal.status}</Badge>}/>
    <div className="pickup-layout"><div className="stack"><section className={'pickup-ticket '+(ready?'pickup-ready':'')}><div className="row"><span className="j-icon">{done?<Check size={25}/>:<MapPin size={25}/>}</span><div><p className="j-kicker">{done?'PICKUP RECORDED':ready?'READY AT CAMPUS':'PICKUP DETAILS'}</p><h2>{meal.node}</h2></div></div><p className="ticket-place">{meal.pickup}</p><div className="ticket-window"><Clock3 size={19}/><span>{dateTitle(meal.day_label)} · {meal.slot==='lunch'?'12:00 PM':'8:00 PM'} IST</span></div>{code?<div className="ticket-code"><div className="row"><KeyRound size={18}/><strong>Show this pickup code</strong></div><code>{code}</code><p>Present it to the campus pickup operator when collecting your meal.</p></div>:<p className="ticket-note">{done&&timing?.collected_at?'Collected '+formatTime(timing.collected_at):ready?'Your pickup code has expired. Contact the kitchen for help.':['skipped','canceled','paused','failed','no_show','replaced'].includes(meal.status)?'There is no pickup code for this meal.':'Your pickup code appears after the campus operator records arrival.'}</p>}{meal.incident&&<p role="status" className="feedback">{meal.incident}</p>}</section><div className="pickup-help-shortcut"><MessageCircle size={22}/><div><strong>Need help with this meal?</strong><p>Send a question to the kitchen.</p></div><a className="button secondary" href="#help">Get help</a></div></div><MealProgress status={meal.status}/></div>
    <div className="journey-columns section-title"><section className="panel j-card" id="help"><h2><MessageCircle size={21}/>Need help?</h2>{thread?<Conversation entry={thread} role="customer"/>:<Action op="query.open" hidden={{meal:meal.id}} label="Send question"><label>Topic<select name="category">{categories.map(c=><option key={c}>{c}</option>)}</select></label><label>Your question<textarea name="detail" required maxLength={500}/></label></Action>}</section>
    {done&&<section className="panel j-card" id="review"><h2><Star size={21}/>Review your meal</h2>{review?<ReviewText review={review}/>:<Action op="review.save" hidden={{meal:meal.id}} label="Submit review"><label>Rating<select name="rating" required defaultValue=""><option value="" disabled>Choose a rating</option>{[5,4,3,2,1].map(n=><option key={n} value={n}>{n} / 5</option>)}</select></label><label>Comment<textarea name="comment" maxLength={500}/></label></Action>}</section>}
    </div>{meal.status==='scheduled'&&new Date(meal.cutoff)>new Date()&&<div className="section-title"><Intent meal={meal.id}/></div>}</>;
}

function FeedbackTabs({kind}:{kind:'queries'|'reviews'}){
  return <nav className="filter-chips support-tabs" aria-label="Reviews and support"><Link href="/restaurant/queries" aria-current={kind==='queries'?'page':undefined}>Customer queries</Link><Link href="/restaurant/reviews" aria-current={kind==='reviews'?'page':undefined}>Meal reviews</Link></nav>;
}

export async function RestaurantFeedback({kitchen,viewer,kind,status,term}:{kitchen:string;viewer:string;kind:'queries'|'reviews';status:string;term:string}){
  if(kind==='reviews'){
    const [reviews,[rating]]=await Promise.all([
      query<Review>('select r.*,m.dish,m.day::text day_label from meal_reviews r join meals m on m.id=r.meal_id where m.kitchen_id=$1 order by r.created desc limit 80',[kitchen]),
      query<{average:number|null;total:number}>('select avg(r.rating)::float average,count(*)::int total from meal_reviews r join meals m on m.id=r.meal_id where m.kitchen_id=$1',[kitchen])
    ]);
    return <><RefreshHandoff/><Title title="Meal reviews" description="Feedback from customers who collected their meals."/><FeedbackTabs kind={kind}/>{rating.total>0&&<p className="panel rating-summary"><strong>{rating.average?.toFixed(1)} / 5</strong><span>{rating.total} collected-meal {rating.total===1?'review':'reviews'}</span></p>}<div className="grid two">{reviews.length?reviews.map(r=><section key={r.meal_id} id={'review-'+r.meal_id} className="panel j-card"><h2>{r.dish}</h2>{r.day_label&&<p className="muted">{dateTitle(r.day_label)}</p>}<ReviewText review={r}/>{!r.reply&&<Action op="review.reply" hidden={{meal:r.meal_id}} label="Reply to review"><label>Restaurant reply<textarea name="body" required maxLength={500}/></label></Action>}</section>):<Empty>No reviews yet.</Empty>}</div></>;
  }
  const [rows,[notices]]=await Promise.all([
    query<Thread>('select '+threadFields+" ,m.dish,m.day::text day_label from cases c join meals m on m.id=c.meal_id where c.kitchen_id=$1 and c.category is not null and ($2='' or c.status=$2) and ($3='' or position(lower($3) in lower(c.detail||' '||m.dish||' '||c.category))>0) order by c.created desc limit 80",[kitchen,status,term]),
    query<{total:number}>("select count(*)::int total from notifications where recipient=$1 and read_at is null and href like '/restaurant/queries%'",[viewer])
  ]);
  return <><RefreshHandoff/><Title title="Customer queries" description="Answer questions about meals and resolve pickup issues."/><FeedbackTabs kind={kind}/><form className="panel j-filters" action="/restaurant/queries"><label>Search queries<input type="search" name="q" maxLength={80} defaultValue={term}/></label><label>Status<select name="status" defaultValue={status}><option value="">All statuses</option><option value="open">Open</option><option value="replied">Replied</option><option value="resolved">Resolved</option></select></label><button className="button secondary">Filter queries</button></form>{rows.length?<div className="query-layout"><nav className="panel query-list" aria-label="Matching queries"><h2>Inbox</h2><p className="muted">{notices.total} unread updates</p>{rows.map(r=><a key={r.id} href={'#query-'+r.id}><strong>{r.category} · {r.dish}</strong><small>{r.day_label&&dateTitle(r.day_label)} · {r.status}</small></a>)}</nav><div className="stack">{rows.map(r=><section className="panel j-card" key={r.id}><Conversation entry={r} role="restaurant"/></section>)}</div></div>:<Empty>No matching queries.</Empty>}</>;
}

export async function NotificationCenter({user}:{user:Principal}){
  const rows=await inbox(user.id);
  return <><RefreshHandoff/><Title title="Notifications" description="Updates on meals, pickups and replies." actions={rows.some(n=>!n.read_at)?<Action op="notification.read" hidden={{role:user.role,all:'yes'}} label="Mark all as read" quiet/>:undefined}/>
    {rows.length?<div className="panel notifications-list">{rows.map(n=><article key={n.id}><span className="j-icon"><Bell size={18}/></span><div><Link href={n.href}>{n.message}</Link><p>{formatTime(n.created)} · {n.read_at?'Read':'Unread'}</p></div>{!n.read_at&&<Action op="notification.read" hidden={{role:user.role,id:n.id}} label="Mark as read" quiet/>}</article>)}</div>:<Empty>No updates yet.</Empty>}</>;
}
