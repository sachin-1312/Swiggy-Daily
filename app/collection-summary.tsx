'use client';

import {useEffect,useState} from 'react';
import {useRouter} from 'next/navigation';
import type {CollectionCounts} from '@/lib/journey';

export function CollectionSummary({initial,runId}:{initial:CollectionCounts;runId?:string}){
  const router=useRouter();
  const [latest,setLatest]=useState<CollectionCounts>();
  const initialStage=initial.stage;

  useEffect(()=>{
    if(!runId)return;
    const url='/api/pickup-counts?run='+encodeURIComponent(runId);
    const controller=new AbortController();
    let timeout:number;
    let inFlight=false;
    let stopped=false;
    let stage=initialStage;
    async function read(){
      if(stopped||inFlight||document.visibilityState!=='visible')return;
      inFlight=true;
      try{
        const response=await fetch(url,{cache:'no-store',signal:controller.signal});
        if([401,403,404].includes(response.status)){
          stopped=true;
          router.refresh();
        }else if(response.ok){
          const counts:CollectionCounts=await response.json();
          if(controller.signal.aborted)return;
          setLatest(counts);
          if(stage!==counts.stage){
            stage=counts.stage;
            router.refresh();
          }
        }
      }catch{
        // Keep the last confirmed counts and retry after a failed request.
      }finally{
        inFlight=false;
        if(!stopped&&!controller.signal.aborted){
          window.clearTimeout(timeout);
          timeout=window.setTimeout(read,1200);
        }
      }
    }
    void read();
    document.addEventListener('visibilitychange',read);
    return ()=>{
      controller.abort();
      window.clearTimeout(timeout);
      document.removeEventListener('visibilitychange',read);
    };
  },[initialStage,router,runId]);

  const {total,collected,pending,skipped}=latest??initial;
  const unavailable=total-collected-pending;
  return <>
    <p>{total+skipped} reservations · {total} for pickup</p>
    <div className="collection-meter">
      <dl className="collection-totals" aria-live="polite" aria-atomic="true">
        <div><dt>Collected</dt><dd>{collected}</dd></div>
        <div><dt>Pending</dt><dd>{pending}</dd></div>
        <div><dt>Skipped</dt><dd>{skipped}</dd></div>
      </dl>
      <progress aria-label="Meals collected" value={collected} max={total}/>
    </div>
    {unavailable>0&&<p className="muted">{unavailable} missed or failed pickups</p>}
  </>;
}
