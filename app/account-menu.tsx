'use client';

import Link from 'next/link';
import {ChevronDown, CreditCard, MapPin, Settings2, UserRound} from 'lucide-react';
import {useEffect, useId, useRef, useState} from 'react';
import {Action} from './components';

const links = [
  {id:'profile',label:'Profile',icon:UserRound},
  {id:'settings',label:'Settings',icon:Settings2},
  {id:'address',label:'Edit saved address',icon:MapPin},
  {id:'payment',label:'Payment and card details',icon:CreditCard},
];

export function AccountMenu({active}:{active:boolean}) {
  const [open,setOpen]=useState(false);
  const root=useRef<HTMLDivElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const panel=useId();

  useEffect(()=>{
    if(!open)return;
    const dismiss=(event:PointerEvent)=>{
      if(event.target instanceof Node&&!root.current?.contains(event.target))setOpen(false);
    };
    document.addEventListener('pointerdown',dismiss);
    return ()=>document.removeEventListener('pointerdown',dismiss);
  },[open]);

  return <div ref={root} className="account-menu"
    onPointerEnter={event=>{if(event.pointerType==='mouse')setOpen(true);}}
    onPointerLeave={event=>{if(event.pointerType==='mouse'&&!root.current?.contains(document.activeElement))setOpen(false);}}
    onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))setOpen(false);}}
    onKeyDown={event=>{
      if(event.key==='Escape'&&open){event.preventDefault();setOpen(false);trigger.current?.focus();}
    }}>
    <button ref={trigger} className="account-trigger" type="button" aria-expanded={open} aria-controls={panel}
      aria-current={active?'page':undefined} onClick={event=>setOpen(value=>event.detail>0||!value)}>
      <UserRound size={20} aria-hidden="true"/><span>Account</span><ChevronDown className="account-chevron" size={14} aria-hidden="true"/>
    </button>
    <div id={panel} className="account-popover" hidden={!open}>
      <div className="account-options">
        {links.map(({id,label,icon:Icon})=><Link key={id} href={'/account#'+id} onClick={()=>setOpen(false)}>
          <Icon size={18} aria-hidden="true"/>{label}
        </Link>)}
        <div className="account-sign-out"><Action op="logout" hidden={{role:'customer'}} label="Sign out" quiet/></div>
      </div>
    </div>
  </div>;
}
