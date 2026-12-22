import 'server-only';
import {createHash,randomBytes} from 'node:crypto';
import {createRemoteJWKSet,jwtVerify} from 'jose';
import {cookies} from 'next/headers';
import type {PoolClient} from 'pg';
import {z} from 'zod';
import {createSession,digest,principal} from './auth';
import {businessTransaction,query} from './db';
import {Problem} from './rules';

export const providerSchema=z.enum(['google','truecaller']);
export const roleSchema=z.enum(['customer','restaurant']);
type Provider=z.infer<typeof providerSchema>;
type SignInRole=z.infer<typeof roleSchema>;
type Attempt={id:string;provider:Provider;role:SignInRole;next_path:string|null;link_user:string|null;verifier:string|null;phone:string|null;rejected:boolean};
const jwks=createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
const nonce=()=>randomBytes(32).toString('base64url');
const cookieName=(provider:Provider)=>'daily_oauth_'+provider;
export const origin=()=>new URL(process.env.APP_BASE_URL??'http://localhost:3000').origin;
const callback=(provider:Provider)=>origin()+'/api/auth/'+provider+'/callback';
export const safeCustomerNext=(value:string)=>/^(?:\/kitchens(?:\/[a-z0-9-]+){0,2}|\/plans\/[a-z0-9-]+\?node=[a-z0-9-]+)$/.test(value)?value:null;
export function socialEnabled(){
  return {google:!!(process.env.GOOGLE_CLIENT_ID&&process.env.GOOGLE_CLIENT_SECRET),truecaller:!!process.env.TRUECALLER_PARTNER_KEY&&origin().startsWith('https:')};
}
export async function beginSocial(provider:Provider,role:SignInRole,next:string,link:boolean){
  if(!socialEnabled()[provider])throw new Problem('This sign-in provider is unavailable.',503);
  if(link&&provider!=='google')throw new Problem('Choose Google to link this account.',400);
  const account=link?await principal(role):null;
  if(link&&!account)throw new Problem('Sign in to Daily before linking Google.',401);
  const id=nonce(), browser=nonce(), verifier=provider==='google'?nonce():null;
  const jar=await cookies();
  const previous=jar.get(cookieName(provider))?.value;
  await businessTransaction(async c=>{
    await query('delete from social_attempts where expires<=clock_timestamp() or (browser_digest=$1 and provider=$2)',[previous?digest(previous):null,provider],c);
    await query('insert into social_attempts(id,browser_digest,provider,role,next_path,link_user,verifier) values($1,$2,$3,$4,$5,$6,$7)',
      [id,digest(browser),provider,role,role==='customer'?safeCustomerNext(next):null,account?.id??null,verifier],c);
  });
  jar.set(cookieName(provider),browser,{httpOnly:true,sameSite:'lax',secure:origin().startsWith('https:'),path:'/api/auth/'+provider,maxAge:300});
  if(provider==='truecaller')return 'truecallersdk://truesdk/web_verify?'+new URLSearchParams({
    type:'btmsheet',requestNonce:id,partnerKey:process.env.TRUECALLER_PARTNER_KEY!,partnerName:'Daily',lang:'en',ttl:'300000',
  });
  return 'https://accounts.google.com/o/oauth2/v2/auth?'+new URLSearchParams({
    client_id:process.env.GOOGLE_CLIENT_ID!,redirect_uri:callback(provider),response_type:'code',scope:'openid email profile',
    state:id,nonce:id,code_challenge_method:'S256',code_challenge:createHash('sha256').update(verifier!).digest('base64url'),prompt:'select_account',
  });
}
async function browserAttempt(provider:Provider,state?:string){
  const browser=(await cookies()).get(cookieName(provider))?.value;
  if(!browser)return;
  return (await query<Attempt>(`select * from social_attempts where provider=$1 and browser_digest=$2
    and ($3::text is null or id=$3) and expires>clock_timestamp()`,[provider,digest(browser),state??null]))[0];
}
async function finish(attempt:Attempt, resolveUser:(client:PoolClient)=>Promise<string>){
  const id=await businessTransaction(async c=>{
    const [used]=await query('delete from social_attempts where id=$1 and provider=$2 and expires>clock_timestamp() returning id',[attempt.id,attempt.provider],c);
    if(!used)throw new Problem('This sign-in attempt expired. Try again.');
    return resolveUser(c);
  });
  const jar=await cookies();
  jar.set(cookieName(attempt.provider),'',{path:'/api/auth/'+attempt.provider,maxAge:0});
  await createSession(id,attempt.role);
  if(attempt.role==='customer'){
    const [saved]=await query('select pickup_node from customer_profiles where user_id=$1',[id]);
    if(saved?.pickup_node)jar.set('daily_node',saved.pickup_node,{httpOnly:true,sameSite:'lax',secure:origin().startsWith('https:'),path:'/'});
  }
  return attempt.link_user?(attempt.role==='customer'?'/account#settings':'/restaurant'):
    attempt.role==='customer'?attempt.next_path??'/home':'/restaurant';
}
export async function completeGoogle(state:string,code:string){
  const attempt=await browserAttempt('google',state);
  if(!attempt?.verifier)throw new Problem('This sign-in attempt expired. Try again.');
  if(attempt.link_user&&(await principal(attempt.role))?.id!==attempt.link_user)throw new Problem('Sign in to your original account and try again.');
  const reply=await fetch('https://oauth2.googleapis.com/token',{method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),
    body:new URLSearchParams({code,client_id:process.env.GOOGLE_CLIENT_ID!,client_secret:process.env.GOOGLE_CLIENT_SECRET!,redirect_uri:callback('google'),grant_type:'authorization_code',code_verifier:attempt.verifier})});
  if(!reply.ok)throw new Problem('Google sign-in could not be completed.');
  const token=z.object({id_token:z.string().max(12000)}).parse(await reply.json());
  const {payload}=await jwtVerify(token.id_token,jwks,{algorithms:['RS256'],issuer:['https://accounts.google.com','accounts.google.com'],audience:process.env.GOOGLE_CLIENT_ID!,requiredClaims:['sub','exp','iat','nonce'],maxTokenAge:'10 minutes'});
  if(payload.nonce!==state||!payload.sub||(payload.azp&&payload.azp!==process.env.GOOGLE_CLIENT_ID))throw new Problem('Google sign-in could not be verified.');
  const subject=payload.sub;
  return finish(attempt,async c=>{
    const [linked]=await query("select user_id from social_identities where role=$1 and provider='google' and subject=$2",[attempt.role,subject],c);
    if(linked){
      if(attempt.link_user&&linked.user_id!==attempt.link_user)throw new Problem('This Google account is already linked.');
      return linked.user_id;
    }
    const userId=attempt.link_user??(await query('insert into users(role,identity) values($1,$2) returning id',[attempt.role,'google:'+subject],c))[0].id;
    await query("insert into social_identities values($1,'google',$2,$3)",[attempt.role,subject,userId],c);
    if(!attempt.link_user&&attempt.role==='customer')await query('insert into customer_profiles(user_id,display_name,contact_email) values($1,$2,$3)',
      [userId,typeof payload.name==='string'?payload.name.slice(0,80):'',payload.email_verified===true&&typeof payload.email==='string'?payload.email.slice(0,254):''],c);
    return userId;
  });
}
const callbackSchema=z.object({requestId:z.string().regex(/^[A-Za-z0-9_-]{43}$/),status:z.literal('user_rejected').optional(),accessToken:z.string().min(1).max(4096).optional(),endpoint:z.string().max(512).optional()});
export async function receiveTruecaller(raw:unknown){
  const result=callbackSchema.safeParse(raw);
  if(!result.success)return;
  const data=result.data;
  const [attempt]=await query("select 1 from social_attempts where id=$1 and provider='truecaller' and phone is null and not rejected and expires>clock_timestamp()",[data.requestId]);
  if(!attempt)return;
  if(data.status==='user_rejected'){
    await query("update social_attempts set rejected=true where id=$1 and provider='truecaller' and phone is null",[data.requestId]);
    return;
  }
  const url=URL.parse(data.endpoint??'');
  if(!data.accessToken||!url||url.protocol!=='https:'||!/^profile[0-9]*-(?:eu|noneu)\.truecaller\.com$/.test(url.hostname)||url.port||url.username||url.password||url.pathname!=='/v1/default'||url.search||url.hash)return;
  const response=await fetch(url,{headers:{Authorization:'Bearer '+data.accessToken,'Cache-Control':'no-cache'},redirect:'error',signal:AbortSignal.timeout(10000)});
  if(!response.ok)return;
  const profile=z.object({phoneNumbers:z.array(z.string()).min(1)}).safeParse(await response.json());
  if(!profile.success)return;
  const phone=/^\+?91([6-9]\d{9})$/.exec(profile.data.phoneNumbers[0])?.[1];
  if(phone)await query("update social_attempts set phone=$2 where id=$1 and provider='truecaller' and phone is null and not rejected and expires>clock_timestamp()",[data.requestId,phone]);
}
export async function pollTruecaller(){
  const attempt=await browserAttempt('truecaller');
  if(!attempt||attempt.rejected)return {error:'Truecaller sign-in ended. Try again or use phone verification.'};
  if(!attempt.phone)return {};
  const destination=await finish(attempt,async c=>{
    const [user]=await query("insert into users(role,identity) values($1,$2) on conflict(role,identity) do update set identity=excluded.identity returning id",[attempt.role,attempt.phone],c);
    return user.id;
  });
  return {destination};
}
