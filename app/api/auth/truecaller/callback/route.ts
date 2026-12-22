import {after} from 'next/server';
import {receiveTruecaller,socialEnabled} from '@/lib/social-auth';

export async function POST(request:Request){
  if(!socialEnabled().truecaller)return new Response(null,{status:404});
  const body=await request.text();
  if(body.length>8192)return new Response(null,{status:413});
  let payload:unknown;
  try{payload=JSON.parse(body);}catch{return new Response(null,{status:400});}
  after(async()=>{try{await receiveTruecaller(payload);}catch{/* The browser can retry if verification stalls. */}});
  return new Response(null,{status:202});
}
