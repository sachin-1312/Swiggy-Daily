import {NextResponse} from 'next/server';
import {authorize} from '@/lib/auth';
import {query,transaction} from '@/lib/db';
import {connectionStatus,errorResponse,finishConnection,startConnection} from '@/lib/mcp';
import {checkOrigin} from '@/app/actions';
import {Problem} from '@/lib/rules';
const home=(status:string)=>new URL('/account?swiggy='+status,process.env.APP_BASE_URL??'http://localhost:3000');
type Context={params:Promise<{operation:string}>};
export async function GET(request:Request,{params}:Context){
  const {operation}=await params;
  try{
    const u=await authorize('customer');
    if(operation==='status')return Response.json({status:await connectionStatus(u.id)},{headers:{'Cache-Control':'no-store'}});
    if(operation==='callback'){
      const url=new URL(request.url);
      const state=url.searchParams.get('state'),code=url.searchParams.get('code');
      if(!state||!code||code.length>4096||state.length>80)throw new Problem('Incomplete authorization callback.',400);
      await finishConnection(u.id,state,code);
      return NextResponse.redirect(home('connected'),303);
    }
    return new Response(null,{status:404});
  }catch(error){return operation==='callback'?NextResponse.redirect(home('failed'),303):errorResponse(error);}
}
export async function POST(_request:Request,{params}:Context){
  const {operation}=await params;
  try{
    await checkOrigin();
    const u=await authorize('customer');
    if(operation==='connect')return NextResponse.redirect(await startConnection(u.id),303);
    if(operation==='disconnect'){
      await transaction(async c=>{
        await c.query('select pg_advisory_xact_lock(hashtextextended($1,4275))',[u.id]);
        await query('delete from oauth where owner=$1',[u.id],c);
        await query('delete from oauth_attempts where owner=$1',[u.id],c);
      });
      return NextResponse.redirect(home('disconnected'),303);
    }
    return new Response(null,{status:404});
  }catch(error){return errorResponse(error);}
}

