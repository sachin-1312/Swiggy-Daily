import {timingSafeEqual} from 'node:crypto';
import {lockDue} from '@/lib/operations';

export async function POST(request:Request) {
  const key=process.env.JOBS_SECRET;
  if(!key||key.length<32) return new Response(null,{status:404});
  const expected=Buffer.from('Bearer '+key);
  const actual=Buffer.from(request.headers.get('authorization')??'');
  if(actual.length!==expected.length||!timingSafeEqual(actual,expected))return new Response(null,{status:401});
  return Response.json({locked:await lockDue()},{headers:{'Cache-Control':'no-store'}});
}
