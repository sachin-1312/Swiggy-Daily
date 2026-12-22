import {origin,pollTruecaller,socialEnabled} from '@/lib/social-auth';

export async function POST(request:Request){
  if(request.headers.get('origin')!==origin())return new Response(null,{status:403});
  if(!socialEnabled().truecaller)return new Response(null,{status:404});
  try{return Response.json(await pollTruecaller(),{headers:{'Cache-Control':'no-store'}});}
  catch{return Response.json({error:'Truecaller sign-in could not be completed.'},{status:409});}
}
