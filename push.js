import {agenda,isReminder,offices,bounds} from './app/council.js';
import {SignJWT,base64url} from 'jose';
import {identity} from './auth.js';
import {seal,unseal} from './app/api/cloud.js';
import {today} from './app/core.js';

const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const privateTable='CREATE TABLE IF NOT EXISTS p03_push_keys(id INTEGER PRIMARY KEY, sealed TEXT NOT NULL)';
const deviceTable="CREATE TABLE IF NOT EXISTS p03_devices(id TEXT PRIMARY KEY, member TEXT NOT NULL, sealed TEXT NOT NULL, last TEXT DEFAULT '', checked INTEGER DEFAULT 0)";
async function setup(db){
 await db.prepare(privateTable).run();
 await db.prepare(deviceTable).run();
}
async function credentials({DB:db,AI_CONFIG_KEY:secret}){
 let row=await db.prepare('SELECT sealed FROM p03_push_keys WHERE id=1').first();
 if(!row){
   const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
   const record={key:base64url.encode(new Uint8Array(await crypto.subtle.exportKey('raw',pair.publicKey))),jwk:await crypto.subtle.exportKey('jwk',pair.privateKey)};
   await db.prepare('INSERT OR IGNORE INTO p03_push_keys VALUES(1,?)').bind(await seal(secret,record)).run();
   row=await db.prepare('SELECT sealed FROM p03_push_keys WHERE id=1').first();
 }
 return unseal(secret,row.sealed);
}
export function allowedEndpoint(s){
 try{
   const u=new URL(s);
   return typeof s==='string'&&s.length<3000&&u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&!u.hash&&
   (/^[a-z0-9-]+\.notify\.windows\.com$/.test(u.hostname)||['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com','push.services.mozilla.com'].includes(u.hostname))&&u.pathname.length>1;
 }catch{return false}
}
// RFC 8291: one short, non-sensitive, encrypted Web Push record.
const bytes=s=>new TextEncoder().encode(s);
const join=(...arrays)=>new Uint8Array(arrays.flatMap(a=>Array.from(a)));
async function derive(input,salt,info,length){
 const key=await crypto.subtle.importKey('raw',input,'HKDF',false,['deriveBits']);
 return new Uint8Array(await crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt,info},key,length*8));
}
async function payload(client,message){
 const ua=base64url.decode(client.p256dh),auth=base64url.decode(client.auth);
 if(ua.length!==65||ua[0]!==4||auth.length!==16)throw Error('subscription');
 const curve={name:'ECDH',namedCurve:'P-256'};
 const peer=await crypto.subtle.importKey('raw',ua,curve,false,[]);
 const pair=await crypto.subtle.generateKey(curve,true,['deriveBits']);
 const pub=new Uint8Array(await crypto.subtle.exportKey('raw',pair.publicKey));
 const shared=await crypto.subtle.deriveBits({name:'ECDH',public:peer},pair.privateKey,256);
 const ikm=await derive(shared,auth,join(bytes('WebPush: info\0'),ua,pub),32);
 const salt=crypto.getRandomValues(new Uint8Array(16));
 const cek=await derive(ikm,salt,bytes('Content-Encoding: aes128gcm\0'),16);
 const iv=await derive(ikm,salt,bytes('Content-Encoding: nonce\0'),12);
 const key=await crypto.subtle.importKey('raw',cek,'AES-GCM',false,['encrypt']);
 const record=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,bytes((message?JSON.stringify(message):'03')+'\x02'));
 return join(salt,[0,0,16,0,65],pub,new Uint8Array(record));
}
async function deliver(endpoint,keys,client,message){
 if(!allowedEndpoint(endpoint))return 410;
 const key=await crypto.subtle.importKey('jwk',keys.jwk,{name:'ECDSA',namedCurve:'P-256'},false,['sign']);
 const jwt=await new SignJWT({}).setProtectedHeader({typ:'JWT',alg:'ES256'}).setSubject('https://pelotas03.pages.dev/').setAudience(new URL(endpoint).origin).setExpirationTime('1h').sign(key);
 let body;
 if(client)try{body=await payload(client,message)}catch{body=undefined}
 const send=async body=>{
 const res=await fetch(endpoint,{method:'POST',redirect:'manual',headers:{Urgency:'high',...(body?{'Content-Encoding':'aes128gcm','Content-Type':'application/octet-stream'}:{}),TTL:'14400',Authorization:'vapid t='+jwt+', k='+keys.key},body,signal:AbortSignal.timeout(6500)});
 return res.status;
 };
 const status=await send(body);
 // A rejected content encoding can still receive a generic push with no private data.
 return body&&[400,413,415].includes(status)?send(undefined):status;
}
export function due(d,member,day){
 const tomorrow=new Date(Date.parse(day)+86400000).toISOString().slice(0,10);
 return d.events.some(e=>e.date===tomorrow && e.status!=='Cancelado')||
 d.members.some(m=>m.status==='Ativo'&&m.birthday?.slice(0,5)===day.slice(5))||
 (day.endsWith('-05')&&d.money.some(m=>m.member===member&&m.type==='Mensalidade'&&m.paid==='Pendente'&&m.month<=day.slice(0,7)));
}
const deviceId=async endpoint=>base64url.encode(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(endpoint))));
export async function pushRoute(req,env){
 const db=env.DB,secret=env.AI_CONFIG_KEY;
 if(req.method!=='POST'||req.headers.get('origin')!==new URL(req.url).origin||req.headers.get('x-capitulo')!=='03')return reply({},403);
 const u=await identity(req,db,env);
 if(!u)return reply({},401);
 const d=JSON.parse((await db.prepare('SELECT data FROM chapter WHERE id=1').first()).data);
 const link=d.access.find(x=>x.userId===u.userId)||d.access.find(x=>!x.userId&&u.userId.startsWith('google:')&&u.email.endsWith('@gmail.com')&&x.email.toLowerCase()===u.email);
 if(!link||!d.members.some(m=>m.id===link.member&&m.status==='Ativo'))return reply({},403);
 const {action,endpoint,keys:provided,receipt}=await req.json();
 const normalize=value=>typeof value==='string'?value.replace(/={1,2}$/,'').replaceAll('+','-').replaceAll('/','_'):'';
 const client=provided?{p256dh:normalize(provided.p256dh),auth:normalize(provided.auth)}:null;
 if(client&&(!/^[A-Za-z0-9_-]{87}$/.test(client.p256dh)||!/^[A-Za-z0-9_-]{22}$/.test(client.auth)))return reply({},400);
 if(!secret||secret.length!==64)return reply({code:'config'},503);
 await setup(db);
 if(action==='key')return reply({key:(await credentials(env)).key});
 if(!allowedEndpoint(endpoint))return reply({code:'endpoint'},400);
 const id=await deviceId(endpoint);
 const prior=await db.prepare('SELECT member,checked,sealed FROM p03_devices WHERE id=?').bind(id).first();
 if(action==='status')return reply({active:prior?.member===link.member});
 if(action==='test'){
   if(prior?.member!==link.member)return reply({},403);
   await db.prepare('CREATE TABLE IF NOT EXISTS p03_tests(id TEXT PRIMARY KEY,at INTEGER)').run();
   const now=Date.now();
   const claim=await db.prepare('INSERT INTO p03_tests VALUES(?,?) ON CONFLICT(id) DO UPDATE SET at=excluded.at WHERE at<?').bind(id,now,now-60000).run();
   if(!claim.meta.changes)return reply({},429);
   const saved=await unseal(secret,prior.sealed);
   if(saved.user!==link.id)return reply({},403);
   const test=typeof receipt==='string'&&/^[a-f0-9-]{36}$/.test(receipt)?{id:receipt,title:'Pelotas 03 · Teste',text:'Este aparelho recebeu o teste de notificações.',test:true}:undefined;
   if(client){
     try{await crypto.subtle.importKey('raw',base64url.decode(client.p256dh),{name:'ECDH',namedCurve:'P-256'},false,[])}catch{return reply({},400)}
     await db.prepare('UPDATE p03_devices SET sealed=? WHERE id=? AND member=? AND sealed=?').bind(await seal(secret,{...saved,client}),id,link.member,prior.sealed).run();
   }
   const status=await deliver(endpoint,await credentials(env),client||saved.client,test).catch(()=>0);
   if(status===404||status===410)await db.prepare('DELETE FROM p03_devices WHERE id=? AND member=?').bind(id,link.member).run();
   return reply({provider:status},status>=200&&status<300?200:502);
 }
 if(action==='remove'){
   await db.prepare('DELETE FROM p03_devices WHERE id=? AND member=?').bind(id,link.member).run();return reply({active:false});
 }
 if(action!=='add')return reply({},400);
 const count=await db.prepare('SELECT count(*) AS total FROM p03_devices WHERE member=?').bind(link.member).first();
 if(!prior&&count.total>=5)return reply({},429);
 if(prior?.member===link.member&&(await unseal(secret,prior.sealed)).client)return reply({active:true,existing:true});
 if(client)try{await crypto.subtle.importKey('raw',base64url.decode(client.p256dh),{name:'ECDH',namedCurve:'P-256'},false,[])}catch{return reply({},400)}
 const keys=await credentials(env);

 await db.prepare('INSERT OR REPLACE INTO p03_devices(id,member,sealed) VALUES(?,?,?)').bind(id,link.member,await seal(secret,{endpoint,user:link.id,client})).run();
 const provider=await deliver(endpoint,keys,client).catch(()=>0);
 if(provider===404||provider===410){
   await db.prepare('DELETE FROM p03_devices WHERE id=? AND member=?').bind(id,link.member).run();
   return reply({provider},502);
 }
 return reply({active:true,provider});
}
export async function daily(env,now=Date.now(),day=today()){
 const db=env.DB;
 await setup(db);
 const hour=new Date(now-10800000).getUTCHours();
 if(hour<9||hour>=19)return reply({status:'outside-window'});
 const devices=(await db.prepare('SELECT id,member,sealed FROM p03_devices WHERE last<>? AND checked<? LIMIT 10').bind(day,now-600000).all()).results;
 if(!devices.length)return reply({status:'ok'});
 const d=JSON.parse((await db.prepare('SELECT data FROM chapter WHERE id=1').first()).data);
 let reminders=[]
 if(d.term&&await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='council03'").first()){
  const board=await db.prepare("SELECT data FROM council03 WHERE term=?").bind(d.term).first()
  const [start,end]=bounds(d.term); reminders=agenda(board?JSON.parse(board.data):{start,end,items:[]},day).filter(isReminder)
 }
 const keys=await credentials(env);
 let errors=0;
 for(const row of devices){
   const claim=await db.prepare('UPDATE p03_devices SET checked=? WHERE id=? AND last<>? AND checked<?').bind(now,row.id,day,now-600000).run();
   if(!claim.meta.changes)continue;
   try{
     const {endpoint,user,client}=await unseal(env.AI_CONFIG_KEY,row.sealed);
     const valid=d.members.some(m=>m.id===row.member&&m.status==='Ativo')&&d.access.some(a=>a.id===user&&a.member===row.member);
     const office=d.members.find(x=>x.id===row.member)?.position
     const notify=offices.includes(office)&&reminders.some(x=>x.owner==='Tríade'||x.owner===office)
     const status=!valid?410:(notify||due(d,row.member,day))?await deliver(endpoint,keys,client,notify?{title:'Capítulo Pelotas nº 03',text:'Confira os prazos e avisos no Painel da Gestão.',id:'gestao-'+day}:undefined):204;
     if([404,410].includes(status))await db.prepare('DELETE FROM p03_devices WHERE id=?').bind(row.id).run();
     else if(status>=200&&status<300)await db.prepare('UPDATE p03_devices SET last=? WHERE id=?').bind(day,row.id).run();
     else errors++;
   }catch{errors++}
 }
 return reply({status:errors?'retry':devices.length===10?'more':'ok'});
}

import {rights} from './app/api/portal.js';
import {marks} from './app/core.js';
export function recipients(old,d,owner,adminEmail,application=false){
 const targets=new Set(), changed=(k,fields)=>d[k].filter(x=>{
   const prev=old[k].find(y=>y.id===x.id);
   return !prev||fields.some(f=>prev[f]!==x[f])
 });
 const events=!application&&(changed('events',['name','date','time','place','location','status','description']).length||
 old.events.some(e=>!d.events.some(x=>x.id===e.id)));
 const docs=application?[]:changed('docs',['level']);
 const payments=application?[]:changed('money',['paid','proof']);
 const reasons=application?[]:d.responses.filter(x=>x.op==='reason'&&!old.responses.some(y=>y.op===x.op&&y.id===x.id&&y.member===x.member&&y.status===x.status));
 const absent=(data,id)=>marks(data,id).slice(0,2).join('/')==='Ausente/Ausente';
 const misses=application?[]:d.members.filter(m=>m.status==='Ativo'&&absent(d,m.id)&&!absent(old,m.id));
 for(const a of d.access){
   const id=a.member,m=d.members.find(x=>x.id===id);
   if(m?.status!=='Ativo')continue;
   const admin=(!!owner&&a.userId===owner)||(!!adminEmail&&a.email?.toLowerCase()===adminEmail.toLowerCase());
   if(application){if(admin)targets.add(a.id);continue}
   const r=rights(d,admin?'Administrador':a.role==='Administrador'?'Membro':a.role,id);
   const before=old.members.find(x=>x.id===id);
   if(events||!old.access.some(x=>x.id===a.id&&x.member===id&&x.role===a.role)||
     before?.position!==m.position||before?.grade!==m.grade||
     docs.some(x=>admin||x.level==='Todos'||(r.secretary&&x.level==='Secretaria'))||
     misses.some(x=>r.call||x.id===id)||
     reasons.some(x=>x.status==='Pendente'?r.call:x.member===id)||
     payments.some(x=>{
       const prev=old.money.find(y=>y.id===x.id);
       return (r.finance&&x.proof&&x.proof!==prev?.proof&&x.paid==='Pendente')||
         (x.member===id&&(x.paid==='Pago'||(prev?.proof&&!x.proof)||(!prev&&x.type==='Mensalidade')))
     })) targets.add(a.id);
 }
 return targets;
}

// One delivery attempt per enrolled device per change, independent of daily reminders.
export async function broadcast(env,d,targets,campaign,message){
 const db=env.DB;
 const stats={accepted:0,expired:0,failed:0,skipped:0};
 if(!targets.size)return stats;
 await setup(db);
 const devices=(await db.prepare('SELECT id,member,sealed FROM p03_devices').all()).results;
 if(!devices.length)return stats;
 const keys=await credentials(env);
 if(campaign)await db.prepare('CREATE TABLE IF NOT EXISTS p03_sent(campaign TEXT,device TEXT,PRIMARY KEY(campaign,device))').run();
 for(let i=0;i<devices.length;i+=6)await Promise.all(devices.slice(i,i+6).map(async row=>{
   try{
    const {endpoint,user,client}=await unseal(env.AI_CONFIG_KEY,row.sealed);
    if(!targets.has(user)||!d.access.some(a=>a.id===user&&a.member===row.member)||!d.members.some(m=>m.id===row.member&&m.status==='Ativo')){stats.skipped++;return}
    if(campaign&&!(await db.prepare('INSERT OR IGNORE INTO p03_sent VALUES(?,?)').bind(campaign,row.id).run()).meta.changes){stats.skipped++;return}
    const s=await deliver(endpoint,keys,client,message);
    if(s===410||s===404){stats.expired++;await db.prepare('DELETE FROM p03_devices WHERE id=? AND sealed=?').bind(row.id,row.sealed).run()}
    else if(s>=200&&s<300)stats.accepted++;
    else {stats.failed++;(stats.errors??=[]).push('HTTP '+s)}
   }catch(e){stats.failed++;(stats.errors??=[]).push(e.name==='TimeoutError'?'tempo esgotado':'conexão ou assinatura')}
 }));
 return stats;
}
