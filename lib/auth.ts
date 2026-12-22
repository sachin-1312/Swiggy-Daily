import {createHmac, randomBytes, timingSafeEqual} from 'node:crypto';
import {compare} from 'bcryptjs';
import {cookies,headers} from 'next/headers';
import {query,transaction} from './db';
import {Problem} from './rules';

export type Role = 'customer'|'restaurant'|'admin';
export type Principal = {id:string; role:Role; identity:string; kitchen_id:string|null; membership:string|null};
export const roleCookie=(role:Role)=>'daily_'+role;
export const phoneIdentity=(value:string)=>/^\d{10}$/.test(value)?'+91 '+value:null;
const SESSION_SECONDS=8*3600;
function secret() {
  const value=process.env.SESSION_SECRET;
  if(!value || value.length<32) throw new Problem('Authentication setup is incomplete.',503);
  return value;
}
export function digest(value:string) { return createHmac('sha256',secret()).update(value).digest('hex'); }
export async function principal(role:Role):Promise<Principal|null> {
  const token=(await cookies()).get(roleCookie(role))?.value;
  if(!token) return null;
  return (await query<Principal>(`select u.id,u.role,u.identity,m.kitchen_id,m.status membership
    from sessions s join users u on u.id=s.user_id left join memberships m on m.user_id=u.id
    where s.token=$1 and s.expires>now() and u.role=$2`,[digest(token),role]))[0]??null;
}
export async function authorize(role:Role) {
  const user=await principal(role);
  if(!user) throw new Problem('Sign in to continue.',401);
  if(role==='restaurant' && user.membership!=='approved') throw new Problem('Restaurant approval is required.',403);
  return user;
}
export async function createSession(userId:string, role:Role) {
  const jar=await cookies(), key=roleCookie(role);
  const previous=jar.get(key)?.value;
  const token=randomBytes(32).toString('base64url');
  await transaction(async c=>{
    if(previous) await query('delete from sessions where token=$1',[digest(previous)],c);
    await query("insert into sessions values($1,$2,now()+interval '8 hours')",[digest(token),userId],c);
  });
  jar.set(key,token,{httpOnly:true,secure:process.env.APP_BASE_URL?.startsWith('https:'),sameSite:'lax',path:'/',maxAge:SESSION_SECONDS});
}
export async function logout(role:Role) {
  const jar=await cookies(), key=roleCookie(role), token=jar.get(key)?.value;
  if(token) await query('delete from sessions where token=$1',[digest(token)]);
  jar.delete(key);
}
async function limit(key:string, count:number) {
  const [row]=await query(`insert into throttle(scope) values($1) on conflict(scope) do update set
   attempts=case when throttle.started<now()-interval '10 minutes' then 1 else throttle.attempts+1 end,
   started=case when throttle.started<now()-interval '10 minutes' then now() else throttle.started end returning attempts`,[digest(key)]);
  if(row.attempts>count) throw new Problem('Too many attempts. Try again in ten minutes.',429);
}
export const demoOtp=()=>process.env.APP_MODE==='demo' && process.env.OTP_MODE==='demo' && /^\d{6}$/.test(process.env.DEMO_OTP_CODE??'');
export async function localOpenDemoOtp() {
  if(process.env.NODE_ENV!=='development'||process.env.APP_MODE!=='demo'||process.env.OTP_MODE!=='demo')return false;
  const url=URL.parse(process.env.APP_BASE_URL??'http://localhost:3000');
  if(!url||!['localhost','127.0.0.1','[::1]'].includes(url.hostname))return false;
  return (await headers()).get('host')===url.host;
}
async function checkOtpIdentity(role:'customer'|'restaurant', identity:string, open:boolean) {
  if(!open&&!demoOtp()) throw new Problem('Phone verification is unavailable right now.',503);
  if(!/^\d{10}$/.test(identity)) throw new Problem('Enter a 10-digit phone number.',400);
  await limit('otp:'+role+':'+identity,15);
  const [user]=await query('select id from users where role=$1 and identity=$2',[role,identity]);
  if(!user&&!open) throw new Problem('Use a phone number registered for this workspace.',400);
}
export async function sendOtp(role:'customer'|'restaurant', identity:string) {
  const open=await localOpenDemoOtp();
  await checkOtpIdentity(role,identity,open);
  const [row]=await query(`insert into otp(role,identity,digest,expires) values($1,$2,$3,now()+interval '5 minutes')
    on conflict(role,identity) do update set digest=excluded.digest,expires=excluded.expires,sent=now(),attempts=0
    where otp.sent <= now()-interval '30 seconds' returning identity`,[role,identity,digest(role+':'+identity+':'+(open?'local-demo':process.env.DEMO_OTP_CODE))]);
  if(!row) throw new Problem('Wait 30 seconds before resending.',429);
}
export async function verifyOtp(role:'customer'|'restaurant',identity:string,code:string) {
  const open=await localOpenDemoOtp();
  await checkOtpIdentity(role,identity,open);
  if(!/^\d{6}$/.test(code))throw new Problem('Enter a six-digit code.',400);
  const id=await transaction(async c=>{
    const [row]=await query('update otp set attempts=attempts+1 where role=$1 and identity=$2 and expires>now() and attempts<5 returning digest',[role,identity],c);
    const expected=digest(role+':'+identity+':'+(open?'local-demo':code));
    if(!row || !timingSafeEqual(Buffer.from(row.digest,'hex'),Buffer.from(expected,'hex'))) return null;
    await query('delete from otp where role=$1 and identity=$2',[role,identity],c);
    if(open)await query('insert into users(role,identity) values($1,$2) on conflict(role,identity) do nothing',[role,identity],c);
    const [user]=await query<{id:string}>('select id from users where role=$1 and identity=$2',[role,identity],c);
    return user?.id??null;
  });
  if(!id) throw new Problem('Incorrect or expired code. Request a fresh code after five attempts.',401);
  await createSession(id,role);
}
export async function adminLogin(id:string,password:string) {
  await limit('admin:all',100);
  await limit('admin:'+id,7);
  const [user]=await query("select id,password_hash from users where role='admin' and identity=$1",[id]);
  const fallback='$2b$12$PUcs3hn78MrX3pR1LAuMtOLuUHQ52y3Xq2QVx9cqtnKK.C1GJ51rq';
  const match=await compare(password,user?.password_hash??fallback);
  if(!user || !match || Buffer.byteLength(password)>72) throw new Problem('Invalid administrator ID or password.',401);
  await createSession(user.id,'admin');
}

