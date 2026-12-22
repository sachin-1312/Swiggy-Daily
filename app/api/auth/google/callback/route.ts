import {completeGoogle,origin} from '@/lib/social-auth';

export async function GET(request:Request){
  const params=new URL(request.url).searchParams;
  const state=params.get('state'), code=params.get('code');
  try{
    if(!state||!code||!(/^[A-Za-z0-9_-]{43}$/).test(state)||code.length>2048)throw Error('Incomplete Google callback');
    return Response.redirect(origin()+await completeGoogle(state,code),303);
  }catch{
    return Response.redirect(origin()+'/login?social=google',303);
  }
}
