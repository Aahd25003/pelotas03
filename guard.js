import {limitAttempts} from './credentials.js';
const fail=status=>Response.json({error:status===429?'Aguarda alguns minutos e tenta novamente.':'Solicitação inválida.'},{status,headers:status===429?{'Retry-After':'900'}:{}});
export async function quota(db,kind,key,n){
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(kind+':'+key));
 return limitAttempts(db,'v1:'+Array.from(new Uint8Array(digest)).join('.'),n);
}
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
function safe(x,depth=0){
 if(depth>24)return false;
 if(typeof x==='number')return Number.isFinite(x);
 if(!x||typeof x!=='object')return true;
 return Object.keys(x).every(k=>k.length<=512&&!['__proto__','prototype','constructor'].includes(k)&&safe(x[k],depth+1));
}
const fields={
 '/auth/code':['email'],'/auth/verify':['email','code'],'/auth/password':['email','password'],
 '/auth/enroll':['email','password'],'/auth/google':['credential'],'/auth/apple':['credential','state'],'/auth/logout':[]
};
const only=(obj,keys)=>Object.keys(obj).every(k=>keys.includes(k));
const bounded=(v,n)=>typeof v==='string'&&v.length<=n&&v.trim().length>0;
function pushInput(b){
 if(!only(b,['action','endpoint','keys','receipt'])||!['key','status','add','test','remove'].includes(b.action))return false;
 if(b.action!=='key'&&!bounded(b.endpoint,4096))return false;
 if(b.receipt!=null&&(typeof b.receipt!=='string'||!/^[a-f0-9-]{36}$/.test(b.receipt)))return false;
 return b.keys==null||(record(b.keys)&&only(b.keys,['auth','p256dh'])&&bounded(b.keys.auth,32)&&bounded(b.keys.p256dh,96));
}
function assistantInput(b){
 const fields=(...keys)=>only(b,['action',...keys]);
 const cloud=b.cloud===undefined||typeof b.cloud==='boolean';
 switch(b.action){
   case 'ask':return fields('question','cloud','scope')&&cloud&&bounded(b.question,600)&&(b.scope===undefined||bounded(b.scope,60));
   case 'calendar':return fields('text','cloud','year')&&cloud&&bounded(b.text,8000)&&/^20[0-9]{2}$/.test(String(b.year))&&['number','string'].includes(typeof b.year);
   case 'draft':case 'notice':return fields('text','cloud')&&cloud&&bounded(b.text,8000);
   case 'connect':return fields('token','free')&&bounded(b.token,550)&&typeof b.free==='boolean';
   case 'disconnect':return fields();
   case 'add':return fields('scope','name','text')&&['Brasil','Capítulo'].includes(b.scope)&&bounded(b.name,140)&&bounded(b.text,450000);
   case 'delete':return fields('id')&&bounded(b.id,128);
   case 'monthlySummary':return fields('month','rev')&&typeof b.month==='string'&&/^20[0-9]{2}-(0[1-9]|1[0-2])$/.test(b.month);
   case 'councilBrief':return fields('topic','rev')&&Number.isInteger(b.topic)&&b.topic>=0&&b.topic<=3;
   default:return true; // Account, chapter and council operations have separate handlers.
 }
}
export async function guard(req,env){
 const {pathname:p,origin,searchParams:q}=new URL(req.url);
 const ip=req.headers.get('CF-Connecting-IP')||'local';
 if(p==='/reminders'){
   if(req.method!=='POST'||!/^\w{64}$/.test(env.REMINDERS_TOKEN||'')||req.headers.get('authorization')!=='Bearer '+env.REMINDERS_TOKEN)return fail(403);
   return req;
 }
 if(!['/api','/push'].includes(p)&&!p.startsWith('/auth/'))return req;
 if(req.url.length>4096||[...q.keys()].some(k=>q.getAll(k).length!==1))return fail(400);
 if(req.method==='GET'){
   if(p==='/push'||(p.startsWith('/auth/')&&p!=='/auth/start'))return fail(405);
   if(p==='/auth/start'&&!await quota(env.DB,'start',ip,300))return fail(429);
   return req;
 }
 if(req.method!=='POST'||p==='/auth/start')return fail(405);
 if(req.headers.get('origin')!==origin||req.headers.get('x-capitulo')!=='03')return fail(403);
 const type=req.headers.get('content-type')||'';
 const multipart=p==='/api'&&/^multipart\/form-data;/i.test(type);
 if(!multipart&&!/^application\/json(?:;|$)/i.test(type))return fail(415);
 const cap=multipart?5100000:p==='/api'?1600000:16000;
 if(Number(req.headers.get('content-length'))>cap)return fail(413);
 if(!req.body)return fail(400);
 const reader=req.body.getReader(),parts=[];
 let size=0;
 for(;;){
   const {done,value}=await reader.read();
   if(done)break;
   if((size+=value.byteLength)>cap){void reader.cancel();return fail(413)}
   parts.push(value);
 }
 const raw=new Blob(parts);
 if(!multipart){
   let b;
   try{b=JSON.parse(await raw.text())}catch{return fail(400)}
   if(!record(b)||!safe(b))return fail(400);
   if(p.startsWith('/auth/')){
     const keys=fields[p];
     if(!keys||Object.keys(b).length!==keys.length||keys.some(k=>typeof b[k]!=='string'))return fail(400);
     if(['google','apple'].includes(p.slice(6))&&!await quota(env.DB,'social',ip,120))return fail(429);
   }
   if(p==='/push'&&!pushInput(b))return fail(400);
   if(p==='/api'&&!q.size&&!assistantInput(b))return fail(400);
   if(p==='/api'&&((b.action!==undefined&&typeof b.action!=='string')||
     (b.rev!==undefined&&!Number.isSafeInteger(b.rev))||
     (b.action==='portal'&&(typeof b.op!=='string'||(b.values!=null&&!record(b.values))))))return fail(400);
 }
 if((multipart||p==='/push')&&!await quota(env.DB,multipart?'upload':'push',ip,multipart?80:300))return fail(429);
 return new Request(req.url,{method:'POST',headers:req.headers,body:raw});
}
export function validMoney(entries,previous,members){
 if(!Array.isArray(entries))return false;
 const used=new Set();
 return entries.every(e=>{
   if(!record(e)||typeof e.id!=="string")return false;
   const old=previous.get(e.id);
   if(!e.id||e.id.length>128)return false;
   if(e.type==='Mensalidade'){
     const key=JSON.stringify([e.member,e.month]);
     if(used.has(key))return false;
     used.add(key);
   }
   if(old&&['value','type','date','paid','member','month'].every(k=>old[k]===e[k]))return true;
   if(!['Receita','Despesa','Mensalidade'].includes(e.type)||!['string','number'].includes(typeof e.value)||
      !/^\d{1,12}(\.\d{1,2})?$/.test(String(e.value))||Number(e.value)<=0||
      !/^\d{4}-\d\d-\d\d$/.test(e.date)||!Number.isFinite(Date.parse(e.date))||new Date(e.date).toISOString().slice(0,10)!==e.date)return false;
   return e.type!=='Mensalidade'||(['Pago','Pendente'].includes(e.paid)&&/^\d{4}-(0[1-9]|1[0-2])$/.test(e.month)&&members.some(m=>m.id===e.member));
 });
}
