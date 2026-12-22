import {z} from 'zod';
import {principal} from '@/lib/auth';
import {collectionCounts} from '@/lib/journey';

const headers={'Cache-Control':'private, no-store'};

export async function GET(request:Request){
  const run=z.uuid().safeParse(new URL(request.url).searchParams.get('run'));
  if(!run.success)return new Response(null,{status:400,headers});
  const user=await principal('restaurant');
  if(!user)return new Response(null,{status:401,headers});
  if(user.membership!=='approved'||!user.kitchen_id)return new Response(null,{status:403,headers});
  const counts=await collectionCounts(run.data,user.kitchen_id);
  if(!counts)return new Response(null,{status:404,headers});
  return Response.json(counts,{headers});
}
