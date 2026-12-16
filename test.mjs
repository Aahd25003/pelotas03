import assert from 'node:assert/strict';
import {generateKeyPair,SignJWT} from 'jose';
import {auth,identity} from './auth.js';
import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import worker from './dist/_worker.js';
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
    return stmts.map((s) => s.run());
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
const form=await api({action:'apply',name:'Teste Local',code:'123',birthday:'12-05',grade:'Iniciático',cohort:'2026/2',role:'Administrador'});
assert.equal(form.status,200);
const sent=await form.json();
sqlite.exec("UPDATE sessions SET email='admin@example.com',uid='google:admin'");
const admin=await (await api()).json();
assert.equal(admin.role,'Administrador');assert.equal(admin.requests.length,1);
assert.equal((await api({action:'portal',op:'grant',rev:admin.rev,values:{email:sent.email,requestId:sent.requestId,member:'new'}})).status,200);
sqlite.exec("UPDATE sessions SET email='teste@gmail.com',uid='google:123'");
const member=await (await api()).json();assert.equal(member.role,'Membro');assert.equal(member.data.members[0].position,'Sem cargo');
await auth(req('/auth/logout',session,{}),env);
assert.equal((await api()).status,401);
console.log('OK: assinatura local, nonce, repetição, e-mail, audiência, sessão, aprovação, cargo e logout');
