'use client';

import {useActionState,useEffect,useRef,useState,type CSSProperties,type MouseEvent} from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {ArrowLeft, Phone, ShieldCheck, UtensilsCrossed} from 'lucide-react';
import {submit,type Feedback} from './actions';
import {FeedbackText,Submit} from './components';

type Role='customer'|'restaurant';

function PhoneSignIn({role,next,openDemo}:{role:Role;next?:string;openDemo:boolean}){
  const [confirmed,setConfirmed]=useState('');
  const [enterCode,setEnterCode]=useState(false);
  const otp=useRef<HTMLInputElement>(null);
  const [sent,request]=useActionState(async (previous:Feedback,data:FormData)=>{
    const result=await submit('otp.send',previous,data);
    if(result.notice){
      setConfirmed(String(data.get('phone')));
      setEnterCode(true);
    }
    return result;
  },{});
  const [verified,verify]=useActionState(submit.bind(null,'otp.verify'),{} as Feedback);
  useEffect(()=>{if(enterCode)otp.current?.focus();},[enterCode]);
  return enterCode?<form className="action-form login-form" action={verify}>
    <input type="hidden" name="role" value={role}/><input type="hidden" name="phone" value={confirmed}/><input type="hidden" name="next" value={next??''}/>
    <div className="row spread"><h2>Enter OTP</h2><button type="button" className="button secondary" onClick={()=>setEnterCode(false)}>Change phone number</button></div>
    <p>+91 <strong>{confirmed}</strong> · {openDemo?'Enter any six digits.':'Enter your verification code.'} No text message was sent.</p>
    <label>Verification code<input ref={otp} name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required/></label>
    <Submit>Verify and sign in</Submit><FeedbackText state={verified}/>
  </form>:<form action={request} className="action-form login-form">
    <input type="hidden" name="role" value={role}/>
    <label>Phone number<div className="login-phone"><span aria-hidden="true">+91</span><input name="phone" type="tel" autoComplete="tel-national" defaultValue={confirmed} pattern="[0-9]{10}" maxLength={10} placeholder="10-digit number" required/></div></label>
    <Submit>Continue with phone</Submit><FeedbackText state={{error:sent.error}}/>
  </form>;
}

export function SignInDrawer({role,next,openDemo,providers,error}:{role:Role;next?:string;openDemo:boolean;providers:{google:boolean;truecaller:boolean};error?:string}){
  const router=useRouter();
  const [reveal,setReveal]=useState<CSSProperties|null>(null);
  const [activeRole,setActiveRole]=useState(role);
  const restaurant=activeRole==='restaurant';
  const [message,setMessage]=useState(error??'');
  const [launch,setLaunch]=useState('');
  const [pending,setPending]=useState(false);
  const [waiting,setWaiting]=useState(false);
  function openAdmin(event:MouseEvent<HTMLAnchorElement>){
    if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||event.button!==0||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    event.preventDefault();
    if(reveal)return;
    const bounds=event.currentTarget.getBoundingClientRect();
    setReveal({'--reveal-x':`${bounds.left+bounds.width/2}px`,'--reveal-y':`${bounds.top+bounds.height/2}px`} as CSSProperties);
  }
  useEffect(()=>{
    const sync=()=>{setActiveRole(window.location.pathname==='/login/restaurant'?'restaurant':'customer');setMessage('');setLaunch('');setWaiting(false);};
    window.addEventListener('popstate',sync);
    return ()=>window.removeEventListener('popstate',sync);
  },[]);
  const otherRole=restaurant?'customer':'restaurant';
  const otherUrl='/login/'+otherRole+(otherRole==='customer'&&next?'?'+new URLSearchParams({next}):'');
  function switchRole(event:MouseEvent<HTMLAnchorElement>){
    if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||event.button!==0)return;
    event.preventDefault();
    window.history.pushState(null,'',otherUrl);
    setActiveRole(otherRole);
    setMessage('');setLaunch('');setWaiting(false);
  }
  useEffect(()=>{
    if(!waiting)return;
    let active=true;
    let timer:ReturnType<typeof setTimeout>;
    async function poll(){
      try{
        const response=await fetch('/api/auth/truecaller/status',{method:'POST'});
        const result=await response.json();
        if(!active)return;
        if(result.destination){window.location.assign(result.destination);return;}
        if(!response.ok||result.error){setMessage(result.error??'Truecaller sign-in ended.');setWaiting(false);setLaunch('');return;}
        timer=setTimeout(poll,1800);
      }catch{if(active){setMessage('Connection lost. Try signing in again.');setWaiting(false);setLaunch('');}}
    }
    timer=setTimeout(poll,1200);
    return ()=>{active=false;clearTimeout(timer);};
  },[waiting]);
  async function start(provider:'google'|'truecaller'){
    setMessage('');setLaunch('');setWaiting(false);
    if(!providers[provider]){setMessage('This sign-in option needs configuration. Continue with your phone number.');return;}
    if(provider==='truecaller'&&!/Android/i.test(navigator.userAgent)){setMessage('Use Truecaller from an Android browser with the Truecaller app installed.');return;}
    setPending(true);
    try{
      const response=await fetch('/api/auth/'+provider+'/start',{method:'POST',headers:{Accept:'application/json'},body:new URLSearchParams({role:activeRole,next:next??''})});
      const result=await response.json();
      if(!response.ok){setMessage(result.error??'Sign-in could not be started.');return;}
      if(provider==='google')window.location.assign(result.url);
      else setLaunch(result.url);
    }catch{setMessage('Connection unavailable. Try again or continue with your phone number.');}
    finally{setPending(false);}
  }
  return <main className="login-page">
    <section className="login-card" data-role={activeRole} aria-labelledby="sign-in-heading">
      <Link href="/admin" className="login-admin-link" onClick={openAdmin}><ShieldCheck size={17} aria-hidden="true"/> Admin</Link>
      <div className="login-visual">
        <div className="login-photos" aria-hidden="true">
          <Image src="/thali.webp" alt="" width={620} height={670} priority={!restaurant}/>
          <Image src="/restaurant-sign-in.webp" alt="" width={620} height={670} priority={restaurant}/>
        </div>
        <Link className="login-brand" href="/" aria-label="Daily home"><UtensilsCrossed size={23}/> daily.</Link>
        <div className="login-photo-caption"><span>{restaurant?'FOR RESTAURANTS':'FOR CUSTOMERS'}</span><p>{restaurant?'Your kitchen workspace':'Your meals, planned for the week'}</p>
          {restaurant&&<a href="https://commons.wikimedia.org/wiki/File:Preparing_chicken.jpg">Photo by Susan565</a>}
        </div>
      </div>
      <section className="login-panel">
        <Link className="login-back text-link" href="/"><ArrowLeft size={16}/> Back to Daily</Link>
        <h1 id="sign-in-heading">{restaurant?'Restaurant sign in':'Customer sign in'}</h1>
        <p>Already have an account? Continue with your phone number.</p>
        <Link className="text-link login-role-switch" href={otherUrl} scroll={false} onClick={event=>{if(pending)event.preventDefault();else switchRole(event);}}>
          {restaurant?'Sign in as customer':'Sign in as restaurant'}
        </Link>
        <PhoneSignIn key={activeRole} role={activeRole} next={next} openDemo={openDemo}/>
        <div className="login-alternatives" aria-label="Other sign-in options">
          <button type="button" className="button secondary" disabled={pending} onClick={()=>void start('google')}><Image src="/google-sign-in.png" alt="" width={19} height={19}/> Sign in with Google</button>
          <button type="button" className="button secondary" disabled={pending} onClick={()=>void start('truecaller')}><span className="login-truecaller" aria-hidden="true"><Phone size={12}/></span> Sign in with Truecaller</button>
        </div>
        {launch&&<a className="button secondary" href={launch} onClick={()=>setWaiting(true)}>Open Truecaller</a>}
        {waiting&&<p role="status">Approve sign-in in Truecaller to continue.</p>}
        {message&&<p role="status" className="feedback">{message}</p>}
      </section>
    </section>
    {reveal&&<div className="admin-login-reveal" style={reveal} aria-hidden="true" onAnimationEnd={()=>router.push('/admin')}/>}
  </main>;
}
