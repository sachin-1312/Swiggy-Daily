'use client';

import {useEffect,useState,type ReactNode} from 'react';
import {ArrowLeft,Search} from 'lucide-react';
import {rupees} from '@/lib/rules';
import {demoRestaurants} from '@/lib/demo-food';
import {FoodCard} from './food-card';

type FoodItem={id:string;name:string;detail?:string;price?:number;imageUrl?:string};
type Reply={items:FoodItem[];tool:string;time:string;environment:string;next?:number};
type SearchInput={tool:'search_restaurants'|'get_restaurant_menu'|'search_menu';query?:string;restaurantId?:string;page?:number;offset?:number};
export function Discovery({node,selectDish}:{node:string;selectDish?:(dish:FoodItem,restaurant:string)=>ReactNode}){
  const [term,setTerm]=useState('thali');
  const [restaurant,setRestaurant]=useState<{id:string;name:string}>();
  const [previous,setPrevious]=useState<{reply?:Reply;request?:SearchInput}>();
  const [reply,setReply]=useState<Reply>();
  const [request,setRequest]=useState<SearchInput>();
  const [demo,setDemo]=useState(false);
  const [pending,setPending]=useState(false);
  const [status,setStatus]=useState<string>();
  const [error,setError]=useState('');
  const [retrySeconds,setRetrySeconds]=useState(0);
  useEffect(()=>{
    let active=true;
    fetch('/api/integrations/swiggy/status').then(r=>r.json()).then(d=>{if(active)setStatus(d.status??'unavailable');}).catch(()=>{if(active)setStatus('unavailable');});
    return ()=>{active=false;};
  },[]);
  useEffect(()=>{
    if(retrySeconds<=0)return;
    const timer=setTimeout(()=>setRetrySeconds(n=>Math.max(0,n-1)),1000);
    return ()=>clearTimeout(timer);
  },[retrySeconds]);
  const waiting=retrySeconds>0;
  async function run(input:SearchInput,fixture=demo,append=false){
    setPending(true);setError('');setRequest(input);
    if(!append)setReply(undefined);
    try{
      const response=await fetch('/api/food',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...input,node,demo:fixture})});
      if(response.status===429){
        const seconds=Number(response.headers.get('Retry-After')??10);
        setRetrySeconds(Number.isFinite(seconds)?Math.max(1,Math.ceil(seconds)):10);
      }
      const body=await response.json();
      if(!response.ok){setError(body.error??'Search is temporarily unavailable.');return;}
      setReply(append&&reply&&reply.environment===body.environment?{...body,items:[...reply.items,...body.items]}:body);
    }catch{setError('Connection unavailable. Try again or browse the preview menu.');}
    finally{setPending(false);}
  }
  const viewingMenu=request?.tool==='get_restaurant_menu';
  const showDemo=status==='fixture'||demo;
  const initialRestaurants=selectDish&&showDemo&&!reply&&!pending&&!viewingMenu;
  const items=initialRestaurants?demoRestaurants:reply?.items;
  const restaurantResults=initialRestaurants||reply?.tool==='search_restaurants';

  function openMenu(item:FoodItem){
    setPrevious({reply,request});
    setRestaurant(item);
    void run({tool:'get_restaurant_menu',restaurantId:item.id},showDemo||reply?.environment==='fixture');
  }

  return <section className="panel discovery stack">
    <div className="row spread food-section-heading">
      <h2>{viewingMenu&&restaurant?restaurant.name:'Explore restaurants'}</h2>
      {(showDemo||reply?.environment==='fixture')&&<span className="food-source">Menu preview</span>}
    </div>
    {viewingMenu?<button className="button secondary food-menu-back" type="button" disabled={pending} onClick={()=>{
      setReply(previous?.reply);setRequest(previous?.request);setRestaurant(undefined);setError('');
    }}><ArrowLeft size={16}/> Back to restaurants</button>:<>
      {status==='authorized'?<form action="/api/integrations/swiggy/disconnect" method="post"><button className="button secondary">Disconnect Swiggy</button></form>:status&&status!=='fixture'&&<form action="/api/integrations/swiggy/connect" method="post"><button className="button secondary">Connect Swiggy</button></form>}
      <form className="food-search" onSubmit={e=>{
        e.preventDefault();
        const tool=(e.nativeEvent as SubmitEvent).submitter?.getAttribute('value')==='dish'?'search_menu':'search_restaurants';
        void run({tool,query:term});
      }}>
        <label>Restaurant, cuisine or dish<input type="search" value={term} onChange={e=>setTerm(e.target.value)} maxLength={100} required/></label>
        <div className="row"><button className="button" value="restaurant" name="tool" disabled={pending||waiting}><Search size={16}/>Find restaurants</button><button className="button secondary" value="dish" name="tool" disabled={pending||waiting}>Find dishes</button></div>
        {status!=='fixture'&&<label className="check"><input type="checkbox" checked={demo} disabled={pending} onChange={e=>{setDemo(e.target.checked);setReply(undefined);setRequest(undefined);}}/> Use preview menu</label>}
      </form>
    </>}
    {pending&&<p role="status">{viewingMenu?'Loading menu…':'Searching…'}</p>}
    {waiting&&<p role="status">Retry in {retrySeconds} seconds.</p>}
    {error&&<p role="alert" className="feedback error">{error}</p>}
    {items?.length===0&&<p>No matching results.</p>}
    {selectDish&&viewingMenu&&reply&&reply.environment!=='fixture'&&<p>Switch to the preview menu to save a meal and preview delivery fees.</p>}
    {!!items?.length&&<div className="food-card-grid" aria-label={restaurantResults?'Restaurants':'Dishes'}>
      {items.map(item=><FoodCard key={item.id} kind={restaurantResults?'restaurant':'dish'} name={item.name} photo={item.imageUrl}
        detail={restaurantResults?(item.detail==='OPEN'?(showDemo?'Independent kitchen':'Open'):item.detail):item.detail}
        price={'price' in item&&typeof item.price==='number'&&reply?.environment==='fixture'?rupees(item.price):undefined}>
        {restaurantResults&&item.detail==='OPEN'&&<button className="button secondary" type="button" disabled={pending||waiting} onClick={()=>openMenu(item)}>View menu</button>}
        {viewingMenu&&reply?.environment==='fixture'&&restaurant&&selectDish?.(item,restaurant.id)}
      </FoodCard>)}
    </div>}
    {reply?.next!==undefined&&request&&<button className="button secondary" disabled={pending||waiting} onClick={()=>{
      const next=request.tool==='get_restaurant_menu'?{...request,page:reply.next}:{...request,offset:reply.next};
      void run(next,reply.environment==='fixture',true);
    }}>Load more</button>}
    {(showDemo||reply?.environment==='fixture')&&<a href="/menu-photos/credits.html" className="food-credits">Photo credits</a>}
  </section>;
}
