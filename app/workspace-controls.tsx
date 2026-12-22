'use client';

import {useEffect, useId, useRef, useTransition, type ReactNode} from 'react';
import {useRouter} from 'next/navigation';
import {Ellipsis, Menu, Printer, RefreshCw, X} from 'lucide-react';

export function RefreshHandoff(){
  const router=useRouter();
  useEffect(()=>{
    const refresh=()=>{if(document.visibilityState==='visible')router.refresh();};
    const timer=window.setInterval(refresh,5000);
    window.addEventListener('focus',refresh);
    return ()=>{window.clearInterval(timer);window.removeEventListener('focus',refresh);};
  },[router]);
  return null;
}

export function WorkspaceMenu({children,title}:{children:ReactNode;title:string}){
  const ref=useRef<HTMLDialogElement>(null);
  const heading=useId();
  return <>
    <button type="button" className="workspace-menu-trigger icon-button" onClick={()=>ref.current?.showModal()} aria-label="Open workspace menu"><Menu size={20}/><span>Menu</span></button>
    <button type="button" className="mobile-more" onClick={()=>ref.current?.showModal()}><Ellipsis size={20}/>More</button>
    <dialog ref={ref} className="workspace-drawer" aria-labelledby={heading}>
      <div className="row spread"><h2 id={heading}>{title}</h2><button className="icon-button" type="button" aria-label="Close workspace menu" onClick={()=>ref.current?.close()}><X size={20}/></button></div>
      <div onClick={e=>{if((e.target as HTMLElement).closest('a'))ref.current?.close();}}>{children}</div>
    </dialog>
  </>;
}

export function RefreshView(){
  const router=useRouter();
  const [pending,start]=useTransition();
  return <button type="button" className="icon-button" disabled={pending} onClick={()=>start(()=>router.refresh())} aria-label={pending?'Refreshing workspace':'Refresh workspace'} title="Refresh workspace"><RefreshCw size={18}/></button>;
}
export function PrintSheet(){
  return <button type="button" className="button secondary hide-print" onClick={()=>window.print()}><Printer size={17}/>Print prep sheet</button>;
}

