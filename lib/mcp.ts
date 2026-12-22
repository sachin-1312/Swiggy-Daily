import 'server-only';
import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StreamableHTTPClientTransport,StreamableHTTPError} from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import {UnauthorizedError,type OAuthClientProvider} from '@modelcontextprotocol/sdk/client/auth.js';
import type {OAuthClientInformationMixed,OAuthTokens} from '@modelcontextprotocol/sdk/shared/auth.js';
import Ajv from 'ajv';
import {z} from 'zod';
import type {PoolClient} from 'pg';
import {query,transaction} from './db';
import {Problem} from './rules';
import {demoDishes,demoRestaurants} from './demo-food';

const readTools=['search_restaurants','get_restaurant_menu','search_menu'] as const;
const input=z.object({tool:z.enum(readTools),node:z.string().regex(/^[a-z0-9-]{1,64}$/),query:z.string().trim().min(1).max(100).optional(),restaurantId:z.string().min(1).max(150).optional(),page:z.number().int().min(1).max(50).optional(),offset:z.number().int().min(0).max(500).optional(),demo:z.boolean().optional()});
type Input=z.infer<typeof input>;
type Stored={registration?:OAuthClientInformationMixed;token?:OAuthTokens;verifier?:string};
type Item={id:string;name:string;detail?:string;imageUrl?:string};
const supportedHosts=['mcp.swiggy.com','mcp-staging.swiggy.com'];
function endpoint(){
  const url=new URL(process.env.SWIGGY_FOOD_MCP_URL??'https://mcp.swiggy.com/food');
  if(url.protocol!=='https:'||!supportedHosts.includes(url.host)||url.pathname!=='/food'||url.username||url.password||url.search||url.hash)throw new Problem('Configure an approved Swiggy Food URL.',503);
  return url;
}
function oauthKey(){
  const key=Buffer.from(process.env.SWIGGY_TOKEN_KEY??'','base64');
  if(key.length!==32)throw new Problem('Configure the server OAuth encryption key.',503);
  return key;
}
function encrypt(value:Stored,owner:string){
  const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',oauthKey(),iv);
  cipher.setAAD(Buffer.from(owner+':'+endpoint().origin));
  return Buffer.concat([iv,cipher.update(JSON.stringify(value)),cipher.final(),cipher.getAuthTag()]).toString('base64url');
}
function decrypt(value:string,owner:string):Stored{
  const bytes=Buffer.from(value,'base64url');
  const cipher=createDecipheriv('aes-256-gcm',oauthKey(),bytes.subarray(0,12));
  cipher.setAAD(Buffer.from(owner+':'+endpoint().origin));
  cipher.setAuthTag(bytes.subarray(-16));
  return JSON.parse(Buffer.concat([cipher.update(bytes.subarray(12,-16)),cipher.final()]).toString());
}
export function mode(){return process.env.MCP_MODE==='connected'?'connected':'fixture';}
function callbackUrl(){
  const origin=new URL(process.env.APP_BASE_URL??'http://localhost:3000');
  const redirect=new URL(process.env.SWIGGY_OAUTH_REDIRECT_URI??new URL('/api/integrations/swiggy/callback',origin));
  if(redirect.origin!==origin.origin||redirect.pathname!=='/api/integrations/swiggy/callback'||redirect.search||redirect.hash||
    (redirect.protocol!=='https:'&&redirect.hostname!=='localhost'))throw new Problem('Configure the exact approved OAuth callback URL.',503);
  return redirect.toString();
}
function provider(owner:string,stored:Stored,state:string, c?:PoolClient){
  let authorization:URL|undefined;
  const persist=()=>query('insert into oauth values($1,$2) on conflict(owner) do update set encrypted=excluded.encrypted',[owner,encrypt({registration:stored.registration,token:stored.token},owner)],c);
  const auth:OAuthClientProvider={
    redirectUrl:callbackUrl(),
    clientMetadata:{client_name:'Swiggy Daily',redirect_uris:[callbackUrl()],grant_types:['authorization_code','refresh_token'],response_types:['code'],token_endpoint_auth_method:'none',scope:'mcp:tools'},
    state:()=>state,
    clientInformation:()=>stored.registration,
    saveClientInformation:value=>{stored.registration=value;},
    tokens:()=>stored.token,
    saveTokens:async value=>{stored.token=value;await persist();},
    redirectToAuthorization:url=>{
      if(url.protocol!=='https:'||!supportedHosts.includes(url.host))throw new Problem('Swiggy authorization URL is unsupported.',502);
      authorization=url;
    },
    saveCodeVerifier:value=>{stored.verifier=value;},
    codeVerifier:()=>{if(!stored.verifier)throw new Problem('OAuth verifier is unavailable.',400);return stored.verifier;},
    invalidateCredentials:async scope=>{
      if(scope==='all'||scope==='tokens')stored.token=undefined;
      if(scope==='all'||scope==='client')stored.registration=undefined;
      if(scope==='all'||scope==='verifier')stored.verifier=undefined;
      if(c&&(scope==='all'||scope==='client'||scope==='tokens'))await persist();
    }
  };
  return {auth,authorization:()=>authorization,stored};
}
class Throttled extends Problem{
  constructor(readonly retry:string){super('Swiggy is rate limiting this request. Wait before retrying.',429);}
}
function transport(auth:OAuthClientProvider){
  return new StreamableHTTPClientTransport(endpoint(),{authProvider:auth,reconnectionOptions:{maxRetries:0,maxReconnectionDelay:4000,initialReconnectionDelay:500,reconnectionDelayGrowFactor:2},fetch:async(input,init)=>{
    const target=new URL(input);
    if(!supportedHosts.includes(target.host)||target.protocol!=='https:'||target.username||target.password)throw new Problem('Unexpected MCP network destination.',502);
    const max=AbortSignal.timeout(9000);
    const res=await fetch(input,{...init,redirect:'error',signal:init?.signal?AbortSignal.any([max,init.signal]):max});
    if(res.status===429){
      const value=res.headers.get('Retry-After');
      const seconds=value&&/^\d+$/.test(value)?Number(value):value?Math.ceil((Date.parse(value)-Date.now())/1000):10;
      throw new Throttled(String(Number.isFinite(seconds)?Math.max(1,seconds):10));
    }
    return res;
  }});
}
const newClient=()=>new Client({name:'swiggy-daily',version:'0.1.0'});
export async function startConnection(owner:string){
  if(mode()!=='connected')throw new Problem('Swiggy connection is unavailable in this workspace.',503);
  oauthKey();
  const state=randomBytes(32).toString('base64url'),p=provider(owner,{},state);
  const wire=transport(p.auth),client=newClient();
  try{await client.connect(wire,{timeout:10000});}
  catch(error){if(!(error instanceof UnauthorizedError)||!p.authorization())throw error;}
  finally{await client.close();}
  const url=p.authorization();
  if(!url||!p.stored.verifier)throw new Problem('Swiggy consent is unavailable.',503);
  await query('delete from oauth_attempts where expires<=now() or owner=$1',[owner]);
  await query('insert into oauth_attempts(state,owner,encrypted) values($1,$2,$3)',[state,owner,encrypt(p.stored,owner)]);
  return url;
}
export async function finishConnection(owner:string,state:string,code:string){
  if(mode()!=='connected')throw new Problem('Swiggy connection is disabled.',503);
  const [row]=await query('delete from oauth_attempts where state=$1 and owner=$2 and expires>now() returning encrypted',[state,owner]);
  if(!row)throw new Problem('Expired or invalid authorization request.',400);
  const p=provider(owner,decrypt(row.encrypted,owner),state), wire=transport(p.auth);
  try{await wire.finishAuth(code);}finally{await wire.close();}
}
export async function connectionStatus(owner:string){
  if(mode()!=='connected')return 'fixture';
  const [row]=await query('select encrypted from oauth where owner=$1',[owner]);
  return row&&decrypt(row.encrypted,owner).token?'authorized':'disconnected';
}
const idValue=z.union([z.string().min(1).max(150),z.number().int().nonnegative()]).transform(String);
const restricted=/\b(?:whisk(?:y|ey)|vodka|gin|rum|wine|beer|liquor|tobacco|nicotine|cigarettes?|alcohol)\b/i;
function menuPhoto(value?:string){
  const url=value&&URL.parse(value);
  if(url&&url.protocol==='https:'&&url.hostname.endsWith('.swiggy.com')&&!url.username&&!url.password&&!url.port)return url.href;
}
function mapItems(raw:unknown,tool:Input['tool']):{items:Item[];next?:number}{
  const base=z.object({id:idValue.optional(),menu_item_id:idValue.optional(),name:z.string().min(1).max(300),availabilityStatus:z.string().optional(),isVeg:z.boolean().optional(),inStock:z.union([z.boolean(),z.number()]).optional(),imageUrl:z.string().max(2048).nullable().catch(null).optional()});
  if(tool==='search_restaurants'){
    const result=z.object({restaurants:z.array(base.extend({id:idValue})),nextOffset:z.number().int().optional()}).parse(raw);
    return {items:result.restaurants.filter(r=>!restricted.test(r.name)).slice(0,40).map(r=>({id:r.id,name:r.name,detail:r.availabilityStatus??'Unknown availability',imageUrl:menuPhoto(r.imageUrl??undefined)})),next:result.nextOffset};
  }
  let rows:unknown[],next:number|undefined;
  if(tool==='search_menu'){
    const r=z.object({items:z.array(z.unknown()),nextOffset:z.number().int().optional()}).parse(raw);
    rows=r.items; next=r.nextOffset;
  }else{
    const r=z.object({categories:z.array(z.unknown()),hasMore:z.boolean().optional(),page:z.number().optional()}).parse(raw);
    const flatten=(cats:unknown[],depth=0):unknown[]=>depth>=5?[]:cats.flatMap(raw=>{
      const cat=z.object({items:z.array(z.unknown()).optional(),subcategories:z.array(z.unknown()).optional()}).parse(raw);
      return [...(cat.items??[]),...flatten(cat.subcategories??[],depth+1)];
    });
    rows=flatten(r.categories);next=r.hasMore?(r.page??1)+1:undefined;
  }
  return {items:rows.map(r=>base.parse(r)).filter(r=>!restricted.test(r.name)&&r.inStock!==0&&r.inStock!==false&&(r.id||r.menu_item_id)).slice(0,70).map(r=>({id:r.id??r.menu_item_id!,name:r.name,detail:r.isVeg===true?'Vegetarian option':undefined,imageUrl:menuPhoto(r.imageUrl??undefined)})),next};
}
export async function readFood(owner:string,raw:unknown){
  const args=input.parse(raw);
  const [node]=await query('select latitude,longitude from nodes where id=$1 and active and permission',[args.node]);
  if(!node)throw new Problem('Choose an active pickup point.',400);
  const fixture=mode()==='fixture'||args.demo===true;
  const tool=args.tool, start=Date.now(),environment=fixture?'fixture':endpoint().host.includes('staging')?'staging':'authorized-read';
  const record=(outcome:string,count:number|null=null)=>query('insert into mcp_audit(tool,environment,outcome,latency,result_count) values($1,$2,$3,$4,$5)',[tool,environment,outcome,Date.now()-start,count]);
  try{
    if(tool==='get_restaurant_menu'&&!args.restaurantId)throw new Problem('Choose a restaurant first.',400);
    if(tool!=='get_restaurant_menu'&&!args.query)throw new Problem('Enter a search term.',400);
    let result:{items:Item[];next?:number};
    if(fixture){
      const rows=tool==='search_restaurants'?demoRestaurants:demoDishes(args.restaurantId);
      const q=args.query?.toLowerCase()??'';
      result={items:q&&q!=='thali'?rows.filter(r=>r.name.toLowerCase().includes(q)):rows};
    }else{
      result=await transaction(async c=>{
        await c.query('select pg_advisory_xact_lock(hashtextextended($1,4275))',[owner]);
        const [row]=await query('select encrypted from oauth where owner=$1',[owner],c);
        const stored=row?decrypt(row.encrypted,owner):{};
        if(!stored.token)throw new Problem('Connect your Swiggy account or browse the preview menu.',401);
        const p=provider(owner,stored,randomBytes(32).toString('base64url'),c), client=newClient();
        try{
          await client.connect(transport(p.auth),{timeout:10000});
          let cursor:string|undefined;let schema:object|undefined;
          for(let i=0;i<10&&!schema;i++){
            const listed=await client.listTools(cursor?{cursor}:undefined,{timeout:8500});
            schema=listed.tools.find(t=>t.name===tool)?.inputSchema;
            cursor=listed.nextCursor;
            if(!cursor)break;
          }
          if(!schema)throw new Problem('This read tool is unavailable to your Swiggy account.',403);
          const base={latitude:node.latitude,longitude:node.longitude};
          const toolArgs=tool==='get_restaurant_menu'?{...base,restaurantId:args.restaurantId,page:args.page??1}:{
            ...base,query:args.query,...(args.offset?{offset:args.offset}:{}),...(tool==='search_menu'&&args.restaurantId?{restaurantIdOfAddedItem:args.restaurantId}:{})};
          if(!new Ajv({strict:false,validateFormats:false}).validate(schema,toolArgs))throw new Problem('The provider tool schema changed. Browse the preview menu while this is reviewed.',502);
          const response=await client.callTool({name:tool,arguments:toolArgs},undefined,{timeout:9500});
          const envelope=z.object({success:z.literal(true),data:z.unknown()}).safeParse(response.structuredContent);
          if(response.isError||!envelope.success)throw new Problem('Swiggy could not complete this read. Try a different search or browse the preview menu.',502);
          return mapItems(envelope.data.data,tool);
        }finally{await client.close();}
      });
    }
    await record('success',result.items.length);
    return {...result,environment,tool,time:new Date().toISOString()};
  }catch(error){
    let problem:Problem;
    if(error instanceof Problem)problem=error;
    else if(error instanceof UnauthorizedError||error instanceof StreamableHTTPError&&error.code===401||typeof error==='object'&&error&&'code' in error&&error.code===-32001)problem=new Problem('Swiggy authorization expired. Reconnect or browse the preview menu.',401);
    else if(error instanceof StreamableHTTPError&&error.code===403)problem=new Problem('This account cannot access the Swiggy Food tool.',403);
    else if(error instanceof Error&&['TimeoutError','AbortError'].includes(error.name))problem=new Problem('Swiggy took too long to respond. Retry or browse the preview menu.',504);
    else problem=new Problem('Swiggy is unavailable or returned an unfamiliar response. Retry or browse the preview menu.',502);
    await record('error-'+problem.status);
    throw problem;
  }
}
export function errorResponse(error:unknown){
  if(error instanceof Throttled)return Response.json({error:error.message},{status:429,headers:{'Retry-After':error.retry}});
  if(error instanceof Problem)return Response.json({error:error.message},{status:error.status});
  if(error instanceof z.ZodError)return Response.json({error:'Check the search input.'},{status:400});
  return Response.json({error:'Connection unavailable. Try again or browse the preview menu.'},{status:503});
}

