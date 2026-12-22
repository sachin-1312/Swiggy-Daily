'use client';

import Image from 'next/image';
import {CookingPot, Store} from 'lucide-react';
import {useState,type ReactNode} from 'react';

export function FoodCard({name,photo,detail,price,kind='dish',children}:{name:string;photo?:string;detail?:string;price?:string;kind?:'dish'|'restaurant';children?:ReactNode}){
  const [failed,setFailed]=useState<string>();
  const Icon=kind==='restaurant'?Store:CookingPot;
  return <article className={`food-card food-card--${kind}`}>
    <div className="food-card-photo">
      {photo&&failed!==photo
        ?<Image src={photo} alt="" fill sizes="(max-width: 600px) 90vw, (max-width: 1050px) 45vw, 330px" unoptimized={photo.startsWith('https:')} referrerPolicy="no-referrer" onError={()=>setFailed(photo)}/>
        :<div className="food-card-fallback" aria-hidden="true"><Icon size={28}/></div>}
    </div>
    <div className="food-card-body">
      <h4>{name}</h4>
      {detail&&<p>{detail}</p>}
      {price&&<strong className="food-card-price">{price}</strong>}
      {children}
    </div>
  </article>;
}
