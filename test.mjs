import {tag} from './credentials.js';
import assert from 'node:assert/strict';
import {generateKeyPair,SignJWT} from 'jose';
import {auth,identity} from './auth.js';
import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import worker from './dist/_worker.js';
import {validMoney,quota} from './guard.js';
const sqlite=new DatabaseSync(':memory:');
sqlite.exec(fs.readFileSync('schema.sql','utf8'));
const db = {
  prepare(sql) {
    const stmt = sqlite.prepare(sql);
    let args = [];
    return {
      bind(...v) {
        args = v;
        return this;
      },
      first() {
        return stmt.get(...args);
      },
      run() {
        return { meta: stmt.run(...args) };
      },
      all() {
        return { results: stmt.all(...args) };
      },
    };
  },
  batch(stmts) {
    sqlite.exec('SAVEPOINT d1_batch');
    try {
      const result=stmts.map(s=>s.run());
      sqlite.exec('RELEASE d1_batch');
      return result;
    } catch (err) {
      sqlite.exec('ROLLBACK TO d1_batch; RELEASE d1_batch');
      throw err;
    }
  },
};
const {publicKey,privateKey}=await generateKeyPair('RS256');
const origin='https://test.example',env={DB:db,ADMIN_EMAIL:'admin@example.com',GOOGLE_CLIENT_ID:'local.apps.googleusercontent.com'};
const req=(path,cookie='',body)=>new Request(origin+path,{method:body?'POST':'GET',headers:{cookie,origin,'x-capitulo':'03','content-type':'application/json'},body:JSON.stringify(body)});
const start=await auth(req('/auth/start'),env);
const {client,nonce}=await start.json(),cookie=start.headers.get('set-cookie').split(';')[0];
const login=async (attrs={})=>{
 const credential=await new SignJWT({sub:'123',email:'teste@gmail.com',email_verified:true,nonce,aud:client,...attrs}).setIssuer('https://accounts.google.com').setProtectedHeader({alg:'RS256'}).setIssuedAt().setExpirationTime('5m').sign(privateKey);
 return auth(req('/auth/google',cookie,{credential}),env,publicKey);
};
for(const invalid of [{email_verified:false},{nonce:'wrong'},{aud:'wrong'}])assert.equal((await login(invalid)).status,401);
const r=await login();assert.equal(r.status,200);assert.equal((await login()).status,401);
const session=r.headers.getSetCookie()[0].split(';')[0];
const api=async(body,s=session)=>worker.fetch(req('/api',s,body),env);
assert.equal((await api(undefined,'')).status,401);
assert.equal((await (await api()).json()).registration,true);
{
 const denied=await api(undefined,'');
 assert.match(denied.headers.get('cache-control'),/no-store/);
 const cross=req('/api',session,{action:'portal'});
 cross.headers.set('origin','https://other.example');
 assert.equal((await worker.fetch(cross,env)).status,403);
 const page=await worker.fetch(req('/'),{ASSETS:{fetch:()=>new Response('test',{headers:{'Content-Type':'text/html'}})}});
 assert.equal(page.headers.get('x-frame-options'),'DENY');
 assert.match(page.headers.get('content-security-policy'),/frame-ancestors 'none'/);
 const loginStart=await worker.fetch(req('/auth/start'),env);
 assert.ok(loginStart.headers.getSetCookie().length);
}
const signup={action:'apply',name:'Teste Local',code:'123',birthDate:'2010-12-05',joined:'2026-07-01',grade:'Iniciático',cohort:'2026/2',role:'Administrador'};
for(const invalid of [{birthDate:''},{joined:''},{birthDate:'2009-02-29'},{joined:'2010-01-01'},{joined:'2099-12-31'}])
 assert.equal((await api({...signup,...invalid})).status,400);
const form=await api(signup);
assert.equal(form.status,200);
const sent=await form.json();
sqlite.exec("UPDATE sessions SET email='admin@example.com',uid='google:admin'");
const admin=await (await api()).json();
assert.equal(admin.role,'Administrador');assert.equal(admin.requests.length,1);
{
 const manage=(action,email,confirm=email)=>worker.fetch(req('/api?administrators',session,action?{action,email,confirm}:undefined),env);
 assert.equal(admin.manageAdmins,true);
 assert.equal((await manage('remove','admin@example.com')).status,400);
 assert.equal((await manage('add','invalid')).status,400);
 assert.equal((await manage('add','teste@gmail.com','')).status,400);
 assert.equal((await manage('add',' TESTE@gmail.com ','teste@gmail.com')).status,200);
 assert.equal((await manage('add','teste@gmail.com')).status,409);
 sqlite.exec("UPDATE sessions SET email='teste@gmail.com',uid='google:123'");
 const extra=await (await api()).json();
 assert.equal(extra.role,'Administrador');assert.ok(!extra.manageAdmins);
 assert.equal((await manage()).status,403);
 assert.equal((await manage('add','someone@example.com')).status,403);
 assert.equal((await manage('remove','admin@example.com')).status,403);
 sqlite.exec("UPDATE sessions SET email='admin@example.com',uid='google:admin'");
 assert.equal((await manage('remove','teste@gmail.com')).status,200);
 assert.deepEqual((await (await manage()).json()).admins,[]);
 sqlite.exec("UPDATE sessions SET email='teste@gmail.com',uid='google:123'");
 assert.equal((await api()).status,403);
 assert.equal((await manage('add','teste@gmail.com')).status,403);
 sqlite.exec("UPDATE sessions SET email='admin@example.com',uid='google:admin'");
 console.log('OK: conta principal protegida, concessão, bloqueio de delegação e revogação na mesma sessão');
}
assert.equal((await api({action:'portal',op:'grant',rev:admin.rev,values:{email:sent.email,requestId:sent.requestId,member:'new'}})).status,200);
sqlite.exec("UPDATE sessions SET email='teste@gmail.com',uid='google:123'");
const member=await (await api()).json();assert.equal(member.data.members[0].birthDate,signup.birthDate);assert.equal(member.role,'Membro');assert.equal(member.data.members[0].position,'Sem cargo');
import {personalHome} from './app/home.js';
{
 const raw=sqlite.prepare('SELECT data FROM chapter').get().data;
 const base=JSON.parse(raw),id=member.mid;
 const getPath=path=>worker.fetch(req('/api?'+path,session),env);
 const restore=sqlite.prepare('UPDATE chapter SET data=?');
 sqlite.exec('SAVEPOINT profiles');
 try{
  for(const [position,status,role,call,finance,council] of [
    ['Sem cargo','Ativo','Membro',false,false,false],
    ['Escrivão / Secretário','Ativo','Escrivão',true,false,false],
    ['Tesoureiro','Ativo','Diretoria',true,true,false],
    ['Mestre Conselheiro','Ativo','Diretoria',true,false,true],
    ['Primeiro Conselheiro','Ativo','Diretoria',true,false,true],
    ['Segundo Conselheiro','Ativo','Diretoria',true,false,true],
    ['Segundo Conselheiro','Sênior','Membro',false,false,false]
  ]){
   const d=structuredClone(base);
   d.term='2027/1';
   d.access[0].role='Diretoria';
   Object.assign(d.members[0],{position,status});
   d.members.push({...d.members[0],id:'other',name:'Outro membro',demolay:'222',position:'Sem cargo',status:'Ativo'});
   d.money=[{id:'fee',type:'Mensalidade',member:'other',value:10,paid:'Pendente',proof:'private.pdf',date:'2027-02-01',month:'2027-02'}];
   d.docs=[{id:'restricted',level:'Administrador',text:'private'}];
   d.lists=[{id:'L',name:'Chamada',date:'2026-12-13',marks:{other:'Ausente',[id]:'Presente'}}];
   restore.run(JSON.stringify(d));
   const data=await (await api()).json();
   assert.equal(data.role,role);
   assert.deepEqual([data.rights.call,data.rights.finance,data.rights.council],[call,finance,council]);
   assert.equal(data.data.access.length,0);
   assert.equal(data.data.docs.length,0);
   assert.equal(data.data.money.some(m=>m.proof==='private.pdf'),finance);
   assert.equal(!!data.data.lists[0].marks.other,call);
   if(!finance)assert.equal((await getPath('file=private.pdf')).status,403);
   for(const path of ['administrators','registrations','weekly=1','backup=1'])
     assert.equal((await getPath(path)).status,403);
   const home=await getPath('council=1&home=1');
   assert.equal(home.status,council?200:403);
   if(council)assert.deepEqual(Object.keys(await home.json()).sort(),['alerts','tasks','term']);
   if(!call)assert.equal((await api({data:data.data,rev:data.rev})).status,403);
   if(finance){
     const copy=structuredClone(data.data);
     copy.money.find(x=>x.id==='fee').member=id;
     assert.equal((await api({data:copy,rev:data.rev})).status,400);
   }
   if(process.env.UI_FIXTURE&&status==='Ativo')fs.writeFileSync('/tmp/home-'+(council?'council':role)+'.json',JSON.stringify(data));
  }
  const blocked=structuredClone(base);blocked.members[0].status='Inativo';
  restore.run(JSON.stringify(blocked));assert.equal((await api()).status,403);
 }finally{sqlite.exec('ROLLBACK TO profiles; RELEASE profiles')}
 const data={members:[{id,name:'Ana',birthday:'02-03',status:'Ativo'}],events:[
  {name:'Reunião cancelada',status:'Cancelado',date:'2027-02-01'},
  {name:'Reunião anterior',date:'2027-02-01',time:'09:00'},
  {name:'Reunião ordinária',date:'2027-02-06',time:'14:00'},
  {name:'Campanha',date:'2027-02-03'}],money:[{member:id,type:'Mensalidade',paid:'Pendente',value:10},{member:'other',type:'Mensalidade',paid:'Pendente',value:15}],lists:[{date:'2027-02-02',marks:{[id]:'Ausente'}}]};
 const h=personalHome(data,id,Date.parse('2027-02-01T12:30:00-03:00'),'2027-02-01');
 assert.equal(h.meeting.name,'Reunião ordinária');assert.equal(h.events.length,1);
 assert.equal(h.total,10);assert.equal(h.birthdays.length,1);assert.equal(h.a.length,0);
 console.log('OK: início personalizado, sete perfis, inativo e permissões do servidor');
}
import {allowedEndpoint,daily,due,broadcast,recipients} from './push.js';
import vm from 'node:vm';
{
 const oldFetch=globalThis.fetch;
 const endpoint='https://fcm.googleapis.com/fcm/send/example';
 const push=(action,ep=endpoint,s=session)=>worker.fetch(req('/push',s,{action,endpoint:ep}),env);
 env.AI_CONFIG_KEY='ab'.repeat(32);
 assert.equal((await push('key',endpoint,'')).status,401);
 assert.equal((await push('add','https://example.org/test')).status,400);
 assert.equal(allowedEndpoint('https://web.push.apple.com/test'),true);
 const key=(await (await push('key')).json()).key;
 assert.equal(key.length,87);
 let deliveries=0;
 globalThis.fetch=async(url,opt)=>{
   assert.equal(url,endpoint);assert.equal(new Request(url,opt).redirect,'manual');assert.ok(opt.headers.Authorization.endsWith('k='+key));deliveries++;return new Response('',{status:201})
 };
 try{
   assert.equal((await push('add')).status,200);
   assert.equal((await (await push('status')).json()).active,true);
   assert.equal(deliveries,1);
   const when=Date.parse('2027-12-05T13:00:00Z');
   await daily(env,when,'2027-12-05');await daily(env,when+1000000,'2027-12-05');
   assert.equal(deliveries,2);
   const chapter=JSON.parse(db.prepare('SELECT data FROM chapter WHERE id=1').first().data);
   const audience=new Set(chapter.access.map(x=>x.id));
   assert.equal((await broadcast(env,chapter,audience,'test')).accepted,1);
   assert.equal((await broadcast(env,chapter,audience,'test')).accepted,0);
   assert.equal(deliveries,3);
   assert.equal((await push('test')).status,200);
   assert.equal((await push('test')).status,429);
   assert.equal(deliveries,4);
   const updated=structuredClone(chapter);
   updated.events.push({id:'test-event',date:'2028-01-01'});
   assert.equal(recipients(chapter,chapter).size,0);
   assert.ok(recipients(chapter,updated).size>0);
   assert.equal((await push('remove')).status,200);
   assert.equal((await (await push('status')).json()).active,false);
   const apple='https://web.push.apple.com/test';
   const pair=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
   const keys={auth:Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('base64url'),p256dh:Buffer.from(await crypto.subtle.exportKey('raw',pair.publicKey)).toString('base64url')};
   let message;
   globalThis.fetch=async(url,opt)=>{message=opt;return new Response(null,{status:503})};
   const result=await worker.fetch(req('/push',session,{action:'add',endpoint:apple,keys}),env);
   assert.deepEqual(await result.json(),{active:true,provider:503});
   assert.equal(message.headers['Content-Encoding'],'aes128gcm');
   assert.equal(message.body.length,105);
   assert.equal((await (await push('status',apple)).json()).active,true);
   const notices=b=>worker.fetch(req('/api?notices',session,b),env);
   const notice={title:'Teste local',text:'Somente para a conta de teste',visible:false,target:member.mid,id:crypto.randomUUID(),rev:(await (await api()).json()).rev};
   assert.equal((await notices(notice)).status,403);
   sqlite.exec("UPDATE sessions SET email='admin@example.com',uid='google:admin'");
   let sentCount=0;
   globalThis.fetch=async(url,opt)=>{sentCount++;assert.equal(url,apple);assert.ok(opt.body.length>105);return new Response(null,{status:201})};
   assert.equal((await notices({...notice,target:'inexistente'})).status,400);
   assert.equal((await (await notices(notice)).json()).accepted,1);
   assert.equal((await notices(notice)).status,409);
   assert.equal((await (await notices()).json()).length,0);
   assert.equal((await (await notices({...notice,id:crypto.randomUUID(),visible:true,target:'all'})).json()).accepted,1);
   assert.equal(sentCount,2);
   let requests=0;
   globalThis.fetch=async(url,opts)=>{
     requests++;
     if(opts.redirect!=='manual')throw Error('Unsupported redirect mode');
     return new Response(null,{status:307,headers:{location:'https://example.org'}})
   };
   const redirectResult=await (await notices({...notice,id:crypto.randomUUID()})).json();
   assert.equal(requests,1);assert.equal(redirectResult.failed,1);
   assert.deepEqual(redirectResult.errors,['HTTP 307']);
   sqlite.exec("UPDATE sessions SET email='teste@gmail.com',uid='google:123'");
   const inbox=await (await notices()).json();
   assert.equal(inbox.length,3);assert.equal(inbox[0].title,notice.title);assert.ok(!('target' in inbox[0]));
   const bin=b=>worker.fetch(req('/api?trash',session,b),env);
   const move={kind:'notice',item:notice.id,action:'move'};
   const asAdmin=()=>sqlite.exec("UPDATE sessions SET email='admin@example.com',uid='google:admin'");
   const asMember=()=>sqlite.exec("UPDATE sessions SET email='teste@gmail.com',uid='google:123'");
   assert.equal((await bin()).status,403);
   assert.equal((await bin(move)).status,403);
   asAdmin();
   const before=(await (await api()).json()).logs[0];
   const version={kind:'version',item:String(before.rev),action:'move'};
   const beforeData=sqlite.prepare('SELECT data FROM chapter').get().data;
   const snap=()=>worker.fetch(req('/api?backup='+before.rev,session),env);
   assert.equal((await snap()).status,200);
   assert.equal((await bin(move)).status,200);
   assert.equal((await bin(move)).status,409);
   assert.equal((await bin(version)).status,200);
   assert.equal((await snap()).status,404);
   assert.equal((await (await api()).json()).logs.some(x=>x.rev===before.rev),false);
   assert.equal((await (await worker.fetch(req('/api?history=99999',session),env)).json()).some(x=>x.rev===before.rev),false);
   const trash=await (await bin()).json();
   assert.equal(trash.length,2);
   assert.equal(trash.find(x=>x.kind==='notice').summary,notice.title);
   asMember();
   assert.equal((await (await notices()).json()).length,2);
   assert.equal((await bin({...version,action:'restore'})).status,403);
   assert.equal((await bin({...move,action:'restore'})).status,403);
   asAdmin();
   const previousDeliveries=deliveries;
   for(const x of [move,version])assert.equal((await bin({...x,action:'restore'})).status,200);
   assert.equal((await snap()).status,200);
   assert.equal(deliveries,previousDeliveries);
   assert.deepEqual(await (await bin()).json(),[]);
   assert.equal(sqlite.prepare('SELECT data FROM chapter').get().data,beforeData);
   asMember();
   assert.equal((await (await notices()).json()).length,3);
   console.log('OK: lixeira administrativa, acesso negado, restauração sem reenvio e sem alterar o capítulo');
   console.log('OK: notificações administrativas simuladas, destinatário, histórico privado e duplicidade');
   let attempts=0;
   globalThis.fetch=async(url,opt)=>{attempts++;assert.equal(opt.headers.Urgency,'high');return new Response(null,{status:opt.body?415:410})};
   const probe=await worker.fetch(req('/push',session,{action:'test',endpoint:apple,keys,receipt:crypto.randomUUID()}),env);
   assert.equal(probe.status,502);assert.equal(attempts,2);
   assert.equal((await (await push('status',apple)).json()).active,false);
   for(const bad of ['https://notify.windows.com.example.org/w/x','http://wns2-db5p.notify.windows.com/w/x','https://wns.notify.windows.com:8000/w','https://fake-notify.windows.com/w'])assert.equal(allowedEndpoint(bad),false);
   for(const ep of ['https://wns2-db5p.notify.windows.com/w/?token=test','https://wns2-bl2p.notify.windows.com/w/?token=test','https://fcm.googleapis.com/wp/android','https://fcm.googleapis.com/fcm/send/desktop','https://updates.push.services.mozilla.com/wpush/v2/desktop']){
     const padded={auth:keys.auth+'==',p256dh:keys.p256dh+'='};
     const enroll=()=>worker.fetch(req('/push',session,{action:'add',endpoint:ep,keys:padded}),env);
     globalThis.fetch=async()=>new Response(null,{status:410});
     assert.equal((await enroll()).status,502);
     assert.equal((await (await push('status',ep)).json()).active,false);
     globalThis.fetch=async()=>{throw Error('offline')};
     assert.deepEqual(await (await enroll()).json(),{active:true,provider:0});
     globalThis.fetch=async(url,opt)=>{assert.equal(url,ep);assert.equal(opt.body.length,105);return new Response(null,{status:201})};
     assert.equal((await push('test',ep)).status,200);
     assert.equal((await push('remove',ep)).status,200);
   }
   console.log('OK: WNS, FCM e Firefox simulados, falha de rede, expiração e teste');
 }finally{globalThis.fetch=oldFetch}
 const d={events:[],members:[],money:[{type:'Mensalidade',paid:'Pendente',month:'2027-02',member:'a'}]};
 assert.ok(due(d,'a','2027-02-05'));assert.ok(!due(d,'b','2027-02-05'));
 d.events.push({date:'2028-01-01'});assert.ok(due(d,'b','2027-12-31'));
 const data={members:[{id:'a'}],lists:[{id:'l',marks:{}}]};
 const body={op:'syncCall',id:'l',values:{marks:{a:'Presente'}}};
 assert.throws(()=>mutate(data,body,{call:false}));
 mutate(data,body,{call:true});
 assert.equal(data.lists[0].marks.a,'Presente');
 assert.equal((await api({action:'portal',...body,rev:-1})).status,409);
 const events={},self={location:{origin},addEventListener:(k,f)=>events[k]=f};
 const cache={match:async path=>'offline '+path};
 vm.runInNewContext(fs.readFileSync('dist/sw.js','utf8'),{self,URL,caches:{open:async()=>cache}});
 let feedback;
 self.clients={matchAll:async()=>[{postMessage:m=>feedback=m}]};
 const sample={id:'local-test',title:'Teste',text:'Mensagem',test:true};
 for(const shown of [true,false]){
   self.registration={showNotification:async()=>{if(!shown)throw Error('blocked')}};
   let promise;
   events.push({data:{json:()=>sample},waitUntil:p=>promise=p});
   await promise;assert.equal(feedback.receipt,sample.id);assert.equal(feedback.shown,shown);
 }
 console.log('OK: confirmação por aparelho e bloqueio de exibição simulados');
 const scriptPath=fs.readFileSync('dist/index.html','utf8').match(/src="([/]portal-[a-f0-9]+[.]js)"/)[1];
 for(const path of ['/api','/auth/start','/push','/api?file=1',scriptPath,'/']){
   let result;
   events.fetch({request:new Request(origin+path),respondWith:value=>result=value});
   assert.equal(await result,[scriptPath,'/'].includes(path)?'offline '+path:undefined);
 }
 console.log('OK: cache offline, permissão de chamada, conflito, inscrição, VAPID simulado, avisos e cancelamento');
}
{
 const values={name:'Reunião de teste',type:'Ritualística',place:'Sede',date:'2025-01-08',status:'Confirmado',list:'new',planned:[member.mid]};
 const submitMeeting=rev=>api({action:'portal',op:'meeting',values,rev});
 assert.notEqual((await submitMeeting((await (await api()).json()).rev)).status,200);
 sqlite.exec("UPDATE sessions SET email='admin@example.com',uid='google:admin'");
 const prior=await (await api()).json();
 assert.equal((await submitMeeting(prior.rev)).status,200);
 const after=await (await api()).json();
 const meeting=after.data.sessions.at(-1);
 assert.equal(after.data.events.find(e=>e.id===meeting.id).name,values.name);
 assert.equal(after.data.lists.find(l=>l.id===meeting.list).time,'');
 assert.equal((await submitMeeting(prior.rev)).status,409);
 sqlite.exec("UPDATE sessions SET email='teste@gmail.com',uid='google:123'");
}
{
 const pin=async(op,values={})=>api({action:'portal',op,values,rev:(await(await api()).json()).rev});
 assert.notEqual((await pin('pin',{target:'fees',until:'2099-12-31'})).status,200);
 assert.equal((await api({action:'monthlySummary',month:'2025-01'})).status,403);
 sqlite.exec("UPDATE sessions SET email='admin@example.com',uid='google:admin'");
 assert.equal((await pin('pin',{target:'agenda',text:'Agenda',until:'2099-12-31'})).status,200);
 assert.equal((await pin('pin',{target:'fees',text:'privado',month:'fevereiro',until:'2099-12-31'})).status,200);
 const featured=await (await worker.fetch(req('/api?featured',session),env)).json();
 assert.match(featured.featured.text,/fevereiro/);assert.doesNotMatch(featured.featured.text,/privado/);
 assert.equal((await pin('unpin')).status,200);
 assert.equal((await (await api()).json()).data.featured,null);
 sqlite.exec("UPDATE sessions SET email='teste@gmail.com',uid='google:123'");
}
await auth(req('/auth/logout',session,{}),env);
assert.equal((await api()).status,401);
console.log('OK: assinatura local, nonce, repetição, e-mail, audiência, sessão, aprovação, cargo e logout');

import { frequency, frequencyCsv } from './app/insights.js';
{
 const members=[{id:'a',status:'Ativo',name:'=Teste',grade:'Iniciático',cohort:'2026/2'},
 {id:'b',status:'Ativo',name:'Outro',grade:'DeMolay',cohort:'2025/1'}];
 const lists=['2027-01-10','2026-12-02','2027-01-12','2027-01-13','2027-02-01','2027-01-11']
 .map((date,i)=>({date,marks:{a:['Ausente','Presente','Ausente','Ausente','Presente',null][i],b:'Presente'}}));
 const run=(filters={},rights={call:true,manage:true})=>frequency({members,lists},rights,'a',filters,'2027-01-15');
 assert.equal(run().summary.total,9);
 assert.equal(run().alerts[0].streak,3);
 assert.equal(run().delta,-43);
 assert.equal(run({grade:'DeMolay'}).summary.rate,100);
 assert.equal(run({cohort:'2026/2'}).summary.rate,25);
 assert.equal(run({id:'a'}).delta,-100);
 assert.equal(run({end:'2026-12'}).delta,null);
 assert.equal(run({end:'2026-10'}).summary.rate,null);
 assert.equal(run({recent:'6'}).series[0].key,'2026-08');
 assert.equal(run({}, {call:true}).alerts.length,0);
 const own=run({id:'b'},{call:false});
 assert.equal(own.rows.length,1);
 assert.equal(own.rows[0].m.id,'a');
 assert.ok(!frequencyCsv(own).includes('Outro'));
 assert.ok(frequencyCsv(own).includes("'=Teste"));
 lists[2].marks.a='Justificada';
 assert.equal(run().alerts.length,0);
 assert.equal(run().summary.justified,1);
 assert.equal(run().summary.total,9);
 console.log('OK: filtros, virada do ano, comparação, justificativas, alertas, privacidade e CSV');
}

import {compose,wordFile,kinds} from './app/documents.js';
import {mutate} from './app/api/portal.js';
import {unzipSync,strFromU8} from 'fflate';
{
 const d={term:'2027/1',members:[{id:'a',name:'Teste & <A>'}],lists:[{id:'l',name:'Sessão',date:'2025-03-01',marks:{a:'Presente'}}],events:[],docs:[],money:[
 {type:'Receita',date:'2025-03-10',value:30},{type:'Despesa',date:'2025-03-11',value:5},
 {type:'Mensalidade',date:'2025-03-01',value:99,paid:'Pendente'}]};
 const r={secretary:true,finance:true,admin:true};
 const f={title:'Sessão',recipient:'Diretoria',signer:'',office:'',notes:'Teste',month:'2025-03',member:'a',event:'l',kind:kinds[4]};
 for(const kind of kinds)assert.ok(compose(d,r,{...f,kind}).length);
 assert.match(compose(d,r,{...f,kind:kinds[6]}),/25,00/);
 assert.throws(()=>compose(d,{secretary:true},{...f,kind:kinds[6]}));
 assert.throws(()=>compose(d,{},f));
 const doc={kind:f.kind,title:f.title,text:compose(d,r,f),level:'Secretaria'};
 const save={op:'record',k:'docs',values:doc};
 assert.throws(()=>mutate(d,save,{}));
 mutate(d,save,r);
 assert.match(d.docs[0].serial,/^001\//);
 mutate(d,{...save,id:d.docs[0].id},r);
 assert.equal(d.docSerial,1);
 const bytes=wordFile(d.docs[0],new Uint8Array(fs.readFileSync('public/logo.jpeg')));
 const xml=strFromU8(unzipSync(bytes)['word/document.xml']);
 assert.ok(xml.includes('Teste &amp; &lt;A&gt;') && xml.includes(d.docs[0].serial));
 d.lists[0].date='2099-01-01';assert.throws(()=>compose(d,r,f));
 d.lists[0].date='2025-03-01';d.lists[0].marks.a='Ausente';assert.throws(()=>compose(d,r,f));
 console.log('OK: sete modelos, visibilidade, numeração, presença, financeiro e Word');
}

import {seats,syncMeetings} from './app/ritual.js';
import {report as monthlyReport} from './app/core.js';
import {view as meetingView} from './app/api/portal.js';
{
 const d={members:[{id:'a',status:'Ativo',position:'Tesoureiro'},{id:'b',status:'Ativo',position:'Sem cargo'}],sessions:[],events:[],access:[],responses:[],money:[],teams:[],history:[],docs:[{id:'i',kind:'Informativo',level:'Todos'},{id:'m',kind:'Ata',level:'Secretaria'}],lists:[{id:'l',date:'2025-05-04',marks:{a:'Presente'}}]};
 const fixed=JSON.stringify(d.members),admin={call:true,manage:true,admin:true},clerk={call:true,secretary:true};
 const values={name:'Reunião',date:'2025-05-04',time:'',place:'Sede',type:'Ritualística',status:'Pré-agendado',leader:'a',bulletin:'i',planned:['a'],list:'l'};
 const save=(r,id,v)=>mutate(d,{op:'meeting',id,values:v},r);
 assert.equal(seats.length,23);
 assert.throws(()=>save({},null,values));
 save(admin,null,values);
 const id=d.events[0].id;
 assert.equal(d.lists.length,1);assert.equal(d.lists[0].place,'Sede');
 assert.throws(()=>save(clerk,id,{...values,date:'2025-05-05'}));
 const done={...values,status:'Realizado',actual:['b']};
 save(clerk,id,done);
 assert.equal(d.sessions[0].actual[0],'b');assert.equal(d.sessions[0].planned[0],'a');
 assert.equal(d.members[1].position,'Sem cargo');assert.equal(JSON.stringify(d.members),fixed);
 assert.match(monthlyReport(d,'2025-05',false),/Ata pendente/);
 save(clerk,id,{...done,minutes:'m'});
 assert.doesNotMatch(monthlyReport(d,'2025-05',false),/Ata pendente/);
 assert.equal(meetingView(d,'Membro','b',{}).sessions[0].minutes,'restricted');
 d.events[0].time='14:00';syncMeetings(d);assert.equal(d.lists[0].time,'14:00');
 assert.equal(d.lists[0].marks.a,'Presente');
 save(admin,null,{...values,date:'2025-06-02',list:'new'});
 assert.equal(d.lists.length,2);
 assert.throws(()=>save(admin,null,{...values,name:'Outra'}));
 assert.throws(()=>save(admin,null,{...done,date:'2099-06-04'}));
 console.log('OK: 23 posições, substituição, cargos, permissões, documentos, chamada e fechamento');
}

import {monthly,digest,safeOrder,makePin} from './app/monthly.js';
import {rights as monthlyRights} from './app/api/portal.js';
{
 const d={settings:{},members:[{id:'a',position:'Segundo Conselheiro',status:'Ativo'}],sessions:[{id:'done',minutes:'doc'}],events:[
 {id:'done',date:'2027-03-01',status:'Realizado'},
 {id:'old',date:'2027-03-02',status:'Realizado'},
 {id:'sat',date:'2027-03-06',place:'A definir'},
 {id:'later',date:'2027-03-21',place:'Sede',placeState:'Provisório'},
 {id:'ok',date:'2027-03-09',place:'Sede'},
 {id:'cancel',date:'2027-03-06',status:'Cancelado'},
 {id:'other',date:'2027-04-01'}],
 money:[{id:'x',date:'2027-03-03',type:'Despesa'},{id:'y',date:'2027-03-01',type:'Despesa',hasReceipt:true},{id:'z',date:'2027-03-01',type:'Despesa',proof:'arquivo'}]};
 const items=monthly(d,'2027-03','2027-03-04');
 assert.deepEqual(items.map(x=>x.id),['sat','old','x','later']);
 const groups=digest(items,'2027-03-04');
 assert.deepEqual(safeOrder(groups,'[1,2,0]'),[0,1,2]);
 assert.throws(()=>safeOrder(groups,'[1,2,9]'));
 assert.throws(()=>makePin({until:'2027-03-01',target:'fees'},'2027-03-04'));
 assert.equal(monthlyRights(d,'Diretoria','a').triad,true);
 assert.equal(monthlyRights(d,'Membro','a').triad,false);
 console.log('OK: aviso único, privacidade, prazo, filtros mensais, prioridade e validação da IA');
}

import {charge as chargeFees} from './app/api/portal.js';
{
 const d={members:[],money:[],settings:{fee:'10.00',start:'2027-02',enabled:true}};
 assert.equal(chargeFees(d,'2027-01'),false);
 assert.equal(chargeFees(d,'2027-02'),true);
 d.members.push({id:'a',status:'Ativo',joined:'2027-02-03'},{id:'b',status:'Inativo'},{id:'c',status:'Ativo',joined:'2027-04-01'});
 assert.equal(chargeFees(d,'2027-02'),true);
 assert.deepEqual(d.money.map(x=>x.member),['a']);
 assert.equal(chargeFees(d,'2027-02'),false);
 d.money=[]; // lançamento excluído pela tesouraria
 assert.equal(chargeFees(d,'2027-02'),false);
 d.members[1].status='Ativo';
 d.money.push({member:'b',month:'2027-02',type:'Mensalidade',paid:'Pago'});
 chargeFees(d,'2027-02');
 assert.equal(d.money.length,1);
 assert.equal(d.money[0].paid,'Pago');
 chargeFees(d,'2027-04');
 assert.equal(d.money.length,6);
 d.settings.enabled=false;
 assert.equal(chargeFees(d,'2027-05'),false);
 assert.equal(d.money.length,6);
 const shell=fs.readFileSync('dist/sw.js','utf8').match(/const shell=\[(.*?)\]/)[1];
 for(const file of ['/palacio.svg','/logo.jpeg','/brasao.svg'])assert.ok(shell.includes(file));
 for(const path of shell.matchAll(/'([^']+)'/g))assert.ok(fs.existsSync('dist'+path[1]));
 await worker.scheduled({},env);
 console.log('OK: admissão tardia, exclusão, pagamento manual, pausa, cache e agendamento');
}

import {workbook,reportPdf,backupReport,attendanceReport} from './app/reports.js';
{
 const data={term:'2027/1',members:[{id:'1',name:'=Teste & revisão',status:'Ativo'}],money:[{type:'Receita',value:'45.50',date:'2027-03-21'}]};
 const report=backupReport(data,'Semana de teste');
 const excel=unzipSync(workbook(report));
 assert.ok(strFromU8(excel['xl/worksheets/s2.xml']).includes('=Teste &amp; revisão'));
 assert.ok(!strFromU8(excel['xl/worksheets/s2.xml']).includes('<f>'));
 assert.match(strFromU8(excel['xl/worksheets/s1.xml']),/45.5<\/v>/);
 assert.ok(strFromU8(excel['xl/workbook.xml']).includes('Calendário'));
 assert.match(strFromU8(reportPdf(report)),/^%PDF-1.4/);
 const a=attendanceReport({rows:[],series:[],summary:{total:0,rate:null},calls:0},'Teste');
 assert.equal(a.tabs.length,3);
 console.log('OK: planilhas com valores numéricos e texto seguro, relatório PDF e frequência');
}

import {elapsed,confirmBirth,promote,award,archiveAwards,dailySenior} from './app/trajectory.js'
{
 const m={id:'x',status:'Ativo',birthday:'12-17',position:'Tesoureiro'}
 const d={members:[m],access:[{member:'x',role:'Diretoria'}],term:'2026/2',lists:[]}
 const now='2026-12-17'
 assert.equal(promote(d,now),false)
 assert.throws(()=>confirmBirth(m,{date:'2005-02-29'},now))
 confirmBirth(m,{date:'2005-12-17',hold:'on'},now)
 assert.equal(promote(d,now),false)
 confirmBirth(m,{date:'2005-12-17'},now)
 assert.equal(promote(d,'2026-12-16'),false)
 assert.equal(promote(d,now),true)
 assert.equal(promote(d,now),false)
 assert.equal(m.status,'Sênior')
 assert.equal(d.access[0].role,'Membro')
 assert.equal(m.position,'Sem cargo')
 confirmBirth(m,{date:'2006-12-17'},now)
 assert.equal(m.status,'Ativo')
 assert.equal(elapsed('2025-06-17',now),'1 ano e 6 meses')
 d.lists=[1,1,1,0].map(x=>({date:'2026-01-01',marks:{x:x?'Presente':'Ausente'}}))
 assert.equal(award(d,'x',now),75)
 const next={...structuredClone(d),term:'2027/1'}
 archiveAwards(d,next)
 assert.equal(award(next,'x',now),0)
 assert.equal(next.members[0].pastAwards[0].level,75)
 const original=sqlite.prepare('SELECT * FROM chapter').get()
 const live=JSON.parse(original.data)
 const sample=live.members[0]
 Object.assign(sample,{birthDate:'1990-01-01',status:'Ativo',holdSenior:false})
 sqlite.prepare('UPDATE chapter SET data=?').run(JSON.stringify(live))
 await dailySenior(db)
 assert.equal(JSON.parse(sqlite.prepare('SELECT data FROM chapter').get().data).members[0].status,'Sênior')
 console.log('OK: idade, exceção, correção, permissões, agendamento, trajetória e insígnias')
}
{
 const d=JSON.parse(sqlite.prepare('SELECT data FROM chapter').get().data)
 const mid=d.members[0].id
 for(const role of ['Membro','Diretoria']){
  const r={manage:role==='Diretoria',secretary:false}
  assert.equal(meetingView(d,role,'other',r).members[0].birthDate,undefined)
  assert.throws(()=>mutate(d,{op:'confirmBirth',id:mid,values:{date:'2000-01-01'}},r,'other'))
 }
 assert.equal(meetingView(d,'Membro',mid,{}).members[0].birthDate,'1990-01-01')
 assert.equal(meetingView(d,'Escrivão','other',{secretary:true}).members[0].birthDate,'1990-01-01')
 console.log('OK: privacidade e confirmação restrita à Secretaria')
}
{
 const d={members:[{id:'a'}],events:[{id:'e'}],responses:[{op:'rsvp',id:'e',member:'a'},{op:'rsvp',id:'e',member:'b'},{op:'sign',id:'l',member:'a'}]}
 mutate(d,{op:'withdraw',id:'e'},{},'a')
 assert.equal(d.responses.length,2)
 assert.equal(d.responses[0].member,'b')
 assert.throws(()=>mutate(d,{op:'launchCleanup',values:{count:1,confirm:'LIMPAR'}},{admin:false},'a'))
 assert.equal(d.responses[1].op,'sign')
}

import {summary as councilSummary,days as requiredDays} from './app/council.js'
import {council} from './app/api/council.js'
{
 const d={term:'2027/1',settings:{},members:[{id:'x',name:'Exemplo',status:'Ativo',position:'Segundo Conselheiro'}],lists:['2027-02-01','2027-02-15','2027-03-12'].map(date=>({date,marks:{x:'Ausente'}})),events:[],money:[]}
 const r=monthlyRights(d,'Diretoria','x')
 assert.ok(r.council)
 assert.equal(monthlyRights(d,'Administrador','y').council,false)
 assert.equal((await council(db,d,{},true)).status,403)
 const rev=sqlite.prepare('SELECT rev FROM chapter').get().rev
 const state=await (await council(db,d,r,true)).json()
 assert.equal((await council(db,d,r,false,state,rev)).status,200)
 assert.equal((await council(db,d,r,false,state,rev)).status,409)
 const b=state.board,s=councilSummary(d,b,b.start,b.end,'2027-02-20')
 assert.equal(s.alerts[0].streak,2)
 assert.equal(s.timeline[0][1],null)
 assert.equal(s.timeline[2][1],0)
 assert.equal(requiredDays.length,9)
 assert.equal(s.required.length,5)
 assert.ok(reportPdf(s.report).length>500)
 assert.ok(workbook(s.report).length>500)
 console.log('OK: painel, restrição de acesso, concorrência, datas, alertas e relatórios')
}
import {agenda,isReminder} from './app/council.js'
{
 const board={start:'2026-12-12',end:'2027-08-07',items:[{title:'X',date:'2027-03-18',kind:'Tarefa',status:'Planejado'}]}
 for(const n of [0,1,7,15,30,12]){
 const date=new Date(Date.parse('2027-03-18')-n*86400000).toISOString().slice(0,10)
 assert.equal(isReminder(agenda(board,date).find(x=>x.title==='X')),n!==12)
 }
 board.items[0].status='Concluído'
 assert.ok(!agenda(board,'2027-03-11').some(x=>x.title==='X'))
 console.log('OK: lembretes de prazos e exclusão de tarefas concluídas')
}

// Isolated account lifecycle with synthetic identities and a local signing key.
{
 sqlite.exec('SAVEPOINT signup_cases');
 try{
 const cfg={...env,APPLE_SERVICE_ID:'org.example.test',PASSWORD_SECRET:'fa'.repeat(32)};
 async function fresh(provider,email,sub,options={}){
   const start=await auth(req('/auth/start'),cfg);
   const data=await start.json(),ck=start.headers.get('set-cookie').split(';')[0];
   const apple=provider==='apple';
   const credential=await new SignJWT({sub,email,email_verified:apple?'true':true,nonce:data.nonce,aud:apple?cfg.APPLE_SERVICE_ID:cfg.GOOGLE_CLIENT_ID,...options})
    .setIssuer(apple?'https://appleid.apple.com':'https://accounts.google.com').setProtectedHeader({alg:'RS256'}).setIssuedAt().setExpirationTime('5m').sign(privateKey);
   return extra=>auth(req('/auth/'+provider,ck,{credential,state:data.state,...extra}),cfg,publicKey,publicKey);
 }
 const cookieOf=res=>res.headers.getSetCookie()[0].split(';')[0];
 const email='sample03@example.org',password='abcd1234',second='Novo1234';
 const local={...cfg,GOOGLE_CLIENT_ID:null,APPLE_SERVICE_ID:null,BREVO_API_KEY:'mock',MAIL_FROM:'test@example.org'};
 const marker=await tag(local,"email:"+email);
 assert.equal(marker.length,43);
 assert.notEqual(marker,await tag(local,"email:other@example.org"));
 const call=(path,data)=>auth(req('/auth/'+path,'',{email,...data}),local);
 const mail=async()=>{
   const saved=globalThis.fetch;
   let code;
   try{
     globalThis.fetch=async(url,init)=>{
       code=JSON.parse(init.body).textContent.match(/\d{8}/)[0];
       return new Response('{}',{status:201});
     };
     assert.equal((await call('code',{})).status,200);
     return code;
   }finally{globalThis.fetch=saved}
 };
 const expired=await mail();
 sqlite.exec("UPDATE mail_codes SET expires=0");
 assert.equal((await call("verify",{code:expired})).status,401);
 const code=await mail();
 assert.equal((await call('enroll',{code,password})).status,401);
 assert.equal((await call('verify',{code:'broken'})).status,401);
 const approved=await call('verify',{code});assert.equal(approved.status,200);
 assert.equal((await call('verify',{code})).status,401);
 let ticket=cookieOf(approved);
 const enroll=data=>auth(req('/auth/enroll',ticket,{email,...data}),local);
 for(const weak of ['abc1234','abcdefgh','12345678'])assert.equal((await enroll({password:weak})).status,400);
 assert.equal((await enroll({email:'other@example.org',password})).status,401);
 const entered=await enroll({password});assert.equal(entered.status,200);
 assert.equal((await enroll({password:second})).status,401);
 const login=p=>call('password',{password:p});
 assert.equal((await login(second)).status,401);
 const signed=await login(password);assert.equal(signed.status,200);
 const before=cookieOf(signed);
 const who=await identity(req('/api',before),db,local);
 assert.match(who.userId,/^email:/);assert.equal(who.email,email);
 for(const table of ['portal_passwords','sessions','mail_codes']){
   const stored=JSON.stringify(sqlite.prepare('SELECT * FROM '+table).all());
   assert.ok(!stored.includes(email)&&!stored.includes(password));
 }
 ticket=cookieOf(await call("verify",{code:await mail()}));
 assert.equal((await enroll({password:second})).status,200);
 assert.equal(await identity(req('/api',before),db,local),null);
 assert.equal((await login(password)).status,401);
 assert.equal((await login(second)).status,200);
 const startApple=await fresh('apple','relay@privaterelay.appleid.com','sample');
 assert.equal((await startApple({state:'invalid'})).status,401);
 const apple=await startApple();assert.equal(apple.status,200);
 assert.equal((await startApple()).status,401);
 const appleSession=cookieOf(apple);
 assert.equal((await identity(req('/api',appleSession),db)).userId,'apple:sample');
 const adminLogin=await fresh('google',env.ADMIN_EMAIL,'admin');
 const adminCookie=cookieOf(await adminLogin());
 const elder=await fresh('google','older@gmail.com','older');
 const olderSession=cookieOf(await elder());
 const forms=[
   [appleSession,{grade:'Maçom',name:'Membro Local',birthDate:'1981-03-01',lodge:'Loja Exemplo'}],
   [olderSession,{grade:'Sênior',name:'Sênior Local',birthDate:'1999-04-01',code:'E002',joined:'2015-07-01',cohort:'2015/2'}]
 ];
 for(const [ck,form] of forms){
   assert.equal((await api({...form,action:'apply',...(form.lodge?{lodge:''}:{birthDate:'2010-01-01',joined:'2025-07-01'})},ck)).status,400);
   const sent=await api({...form,action:'apply'},ck);
   assert.equal(sent.status,200);
   const ticket=await sent.json();
   const pending=await (await api(undefined,adminCookie)).json();
   assert.ok(pending.requests.some(x=>x.requestId===ticket.requestId));
   const grant=await api({action:'portal',op:'grant',rev:pending.rev,values:{email:ticket.email,requestId:ticket.requestId,member:'new'}},adminCookie);
   assert.equal(grant.status,200);
   const approved=await (await api(undefined,ck)).json();
   const m=approved.data.members.find(x=>x.id===approved.mid);
   assert.equal(m.status,form.grade);assert.equal(m.position,'Sem cargo');
   assert.equal(approved.role,'Membro');
   assert.ok(!approved.rights.council&&!approved.rights.finance&&!approved.rights.call&&!approved.rights.admin);
   if(form.lodge){assert.equal(m.lodge,form.lodge);assert.equal(m.demolay,'')}
   const copy=structuredClone(approved.data);copy.settings.enabled=true;copy.settings.start='2027-02';copy.settings.last='';
   chargeFees(copy,'2027-02');assert.ok(!copy.money.some(x=>x.member===m.id));
 }
 const [first,secondMember]=await Promise.all(forms.map(async ([ck])=>{
   const result=await api(undefined,ck);
   assert.equal(result.status,200);
   const profile=await result.json();
   assert.equal((await worker.fetch(req('/api?administrators',ck),env)).status,403);
   assert.equal((await worker.fetch(req('/api?weekly-check=1',ck),env)).status,403);
   return profile.mid;
 }));
 assert.ok(first && secondMember && first!==secondMember);
 assert.equal((await worker.fetch(req('/api?weekly-check=1',adminCookie),env)).status,200);
 console.log('OK: criação e recuperação, sessões, Apple simulada, Loja, Sênior, aprovação e mensalidades');
 }finally{sqlite.exec('ROLLBACK TO signup_cases; RELEASE signup_cases')}
}

{
 const migration=fs.readFileSync('migrations/001_guard.sql','utf8');
 sqlite.exec(migration);
 sqlite.exec(migration);
 const isolated=new DatabaseSync(':memory:');
 isolated.exec(fs.readFileSync('schema.sql','utf8'));
 isolated.exec(migration);
 const taskEnv={DB:{prepare(sql){
   const stmt=isolated.prepare(sql);
   let args=[];
   return {bind(...values){args=values;return this},first:()=>stmt.get(...args),
     run:()=>({meta:stmt.run(...args)}),all:()=>({results:stmt.all(...args)})};
 }}};
 const call=(method,token,check=false)=>worker.fetch(new Request(origin+'/reminders',{
   method,headers:{...(token?{Authorization:'Bearer '+token}:{}),...(check?{'x-reminder-check':'1'}:{})}
 }),taskEnv);
 const gh='https://token.actions.githubusercontent.com';
 const repository='Aahd25003/pelotas03',ref='refs/heads/main';
 const sign=overrides=>new SignJWT({repository,ref,repository_id:'1499806342',runner_environment:'github-hosted',
    event_name:'schedule',workflow_ref:repository+'/.github/workflows/lembretes.yml@'+ref,...overrides})
   .setIssuer(gh).setSubject('repo:'+repository+':ref:'+ref).setAudience('https://pelotas03.pages.dev/reminders')
   .setProtectedHeader({alg:'RS256',kid:'sample'}).setIssuedAt().setExpirationTime('5m').sign(privateKey);
 const original=globalThis.fetch;
 try{
   const jwk=await crypto.subtle.exportKey('jwk',publicKey);
   globalThis.fetch=async url=>{
     assert.equal(String(url),gh+'/.well-known/jwks');
     return Response.json({keys:[{...jwk,kid:'sample',alg:'RS256'}]});
   };
   assert.equal((await call('GET',await sign({}))).status,403);
   assert.equal((await call('POST')).status,403);
   for(const mismatch of [{ref:'refs/heads/dev'},{workflow_ref:'other'},{event_name:'push'},{repository_id:'0'}])
     assert.equal((await call('POST',await sign(mismatch))).status,403);
   const check=await call('POST',await sign({event_name:'push'}),true);
   assert.equal((await check.json()).status,'verified');
   const result=await call('POST',await sign({}));
   assert.equal(result.status,200);
   assert.ok(['outside-window','ok'].includes((await result.json()).status));
 }finally{globalThis.fetch=original}
 isolated.close();
 assert.equal(await quota(db,'test','one',1),true);
 assert.equal(await quota(db,'test','one',1),false);
 assert.equal(await quota(db,'test','two',1),true);
 const fee={id:'x',type:'Mensalidade',date:'2027-02-01',month:'2027-02',member:'a',paid:'Pago',value:10};
 const check=entries=>validMoney(entries,new Map(),[{id:'a'}]);
 assert.ok(check([fee]));
 for(const invalid of [[null],null,[fee,{...fee,id:'b'}],[{...fee,value:1.123}],[{...fee,date:'2027-02-29'}]])assert.equal(check(invalid),false);
 assert.equal((await api({action:'portal',op:'save',rev:1.2})).status,400);
 assert.equal((await worker.fetch(req('/auth/google','',{credential:'a'.repeat(16001)}),env)).status,413);
 console.log('OK: contas distintas, migração repetível, lembretes, cotas, financeiro e limites');
}

{
 const old=db.prepare('SELECT rev FROM chapter WHERE id=1').first().rev;
 assert.throws(()=>db.batch([
   db.prepare('UPDATE chapter SET rev=rev+1 WHERE id=1'),
   db.prepare('INSERT INTO chapter SELECT * FROM chapter WHERE id=1')
 ]),/UNIQUE/);
 assert.equal(db.prepare('SELECT rev FROM chapter WHERE id=1').first().rev,old);
 for(const invalid of [
   {action:'ask',cloud:'true',question:'Teste'},
   {action:'calendar',year:2027,text:[]},
   {action:'draft',text:'Teste',system:'extra'},
   {action:'add',scope:'Brasil',name:{},text:'Teste'},
   {action:'connect',token:'teste',free:1}
 ])assert.equal((await api(invalid)).status,400);
 const badPush=await worker.fetch(req('/push',session,{action:'status',endpoint:42}),env);
 assert.equal(badPush.status,400);
 assert.equal((await worker.fetch(req('/auth/logout'),env)).status,405);
 for(const cookie of r.headers.getSetCookie())for(const name of ['Secure','HttpOnly','SameSite=Lax','Path=/'])assert.ok(cookie.includes(name));
 console.log('OK: reversão de lote, entradas de IA, push, métodos e cookies');
}
