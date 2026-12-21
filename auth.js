import {createRemoteJWKSet,jwtVerify} from "jose";
import {available,mailReady,validEmail,tag,seal,unseal,sendCode,validPassword,initPasswords,limitAttempts,makePassword,checkPassword} from "./credentials.js";
const appleKeys=createRemoteJWKSet(new URL("https://appleid.apple.com/auth/keys"));
const remote=createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
const sid='__Host-p03', challenge='__Host-p03n';
const cookie=(name,value,age)=>name+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+age;
const read=(req,key)=>(req.headers.get('cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(key+'='))?.slice(key.length+1);
const token=()=>crypto.randomUUID()+crypto.randomUUID();
const hash=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),v=>v.toString(16).padStart(2,'0')).join('');
const reply=(obj,status=200,cookies=[])=>{
 const headers=new Headers({'Cache-Control':'private, no-store'});
 for(const v of cookies)headers.append('Set-Cookie',v);
 return Response.json(obj,{status,headers});
};
export async function identity(req,db,env){
 const s=read(req,sid);
 if(!s)return null;
 const user=await db.prepare("SELECT uid,email,name FROM sessions WHERE digest=? AND expires>?").bind(await hash(s),Date.now()).first();
 if(user?.uid.startsWith('email:'))user.email=await unseal(env,user.email,user.uid);
 return user?{userId:user.uid,email:user.email,fullName:user.name}:null;
}
export async function auth(req,env,keys=remote,applePublic=appleKeys){
 const url=new URL(req.url),db=env.DB;
 if(!db)return reply({error:"Portal temporariamente indisponível."},503);
 if(req.method==='POST'&&(req.headers.get('origin')!==url.origin||req.headers.get('x-capitulo')!=='03'))return reply({},403);
 if(req.method==='POST'&&url.pathname==='/auth/logout'){
   const old=read(req,sid);
   if(old)await db.prepare('DELETE FROM sessions WHERE digest=?').bind(await hash(old)).run();
   return reply({ok:true},200,[cookie(sid,'',0),cookie(challenge,'',0)]);
 }
 const path=url.pathname, google=env.GOOGLE_CLIENT_ID, apple=env.APPLE_SERVICE_ID?.trim();
 if(path==='/auth/start'&&req.method==='GET'){
   const n=token();
   return reply({client:google?.endsWith('.apps.googleusercontent.com')?google:null,
     apple:apple||null, password:available(env),mail:mailReady(env),nonce:await hash(n),state:await hash('apple:'+n)},200,[cookie(challenge,n,600)]);
 }
 if(req.method!=='POST'||!['/auth/code','/auth/verify','/auth/google','/auth/apple','/auth/enroll','/auth/password'].includes(path))return reply({},404);
 if(Number(req.headers.get('content-length'))>16000)return reply({},413);
 const body=await req.json().catch(()=>null);
 if(!body)return reply({},400);
 const verify=path==='/auth/verify',grant='__Host-p03grant',enroll=path==='/auth/enroll',passwordLogin=path==='/auth/password',isApple=path==='/auth/apple';
 const now=Date.now(),s=token(),digest=await hash(s),expires=now+43200000;
 const done=()=>reply({ok:true},200,[cookie(sid,s,43200),cookie(challenge,'',0)]);
 const retry=()=>reply({error:'Muitas tentativas. Aguarda 15 minutos ou entra com o Google.'},429);
 if(verify||enroll||passwordLogin||path==='/auth/code'){
   if(!available(env)||(!passwordLogin&&!mailReady(env)))return reply({error:'Serviço de e-mail indisponível.'},503);
   const email=String(body.email||'').trim().toLowerCase();
   if(!validEmail(email))return reply({error:'Confere o endereço de e-mail.'},400);
   const index=await tag(env,'email:'+email),ip=req.headers.get('CF-Connecting-IP')||'local';
   if(!await limitAttempts(db,await tag(env,'ip:'+ip),60))return retry();
   await initPasswords(db);
   if(passwordLogin){
     const denied=()=>reply({error:'E-mail ou senha incorretos.'},401);
     if(typeof body.password!=='string'||!body.password||body.password.length>128)return denied();
     if(!await limitAttempts(db,index,8))return retry();
     const row=await db.prepare("SELECT * FROM portal_passwords WHERE email=?").bind(index).first();
     if(!await checkPassword(env,index,body.password,row))return denied();
     const result=await db.prepare("INSERT INTO sessions SELECT ?,uid,address,'',? FROM portal_passwords WHERE email=? AND verifier=?").bind(digest,expires,index,row.verifier).run();
     if(!result.meta.changes)return denied();
     await db.prepare('DELETE FROM sessions WHERE expires<=?').bind(now).run();
     return done();
   }
   await db.prepare("CREATE TABLE IF NOT EXISTS mail_codes(account TEXT PRIMARY KEY,proof TEXT,expires INTEGER)").run();
   if(!enroll&&!verify){
     if(!await limitAttempts(db,'send:'+index,3)||!await limitAttempts(db,await tag(env,'send-ip:'+ip),10))return retry();
     let random;
     do{random=crypto.getRandomValues(new Uint32Array(1))[0]}while(random>=4200000000);
     const code=String(random%100000000).padStart(8,'0');
     const proof=await tag(env,index+':'+code);
     await db.prepare("DELETE FROM mail_codes WHERE expires<=?").bind(now).run();
     await db.prepare("INSERT OR REPLACE INTO mail_codes VALUES(?,?,?)").bind(index,proof,now+600000).run();
     const delivery=await sendCode(env,email,code).catch(()=>'REDE');
     if(delivery!==true){
       await db.prepare("DELETE FROM mail_codes WHERE proof=?").bind(proof).run();
       return reply({error:'Falha ao enviar o código. Tenta mais tarde. Ref. '+delivery},503);
     }
     return reply({ok:true});
   }
   const invalid=()=>reply({error:'Código inválido ou expirado. Confere os dígitos ou solicita outro.'},401);
   if(verify){
     if(!await limitAttempts(db,'verify:'+index,6))return retry();
     if(typeof body.code!=='string'||!/^\d{8}$/.test(body.code))return invalid();
     const proof=await tag(env,index+':'+body.code);
     const ticket=token();
     const changed=await db.prepare('UPDATE mail_codes SET proof=?,expires=? WHERE account=? AND proof=? AND expires>?')
       .bind(await tag(env,'verified:'+index+':'+ticket),now+600000,index,proof,now).run();
     if(!changed.meta.changes)return invalid();
     return reply({ok:true},200,[cookie(grant,ticket,600)]);
   }
   if(!validPassword(body.password))return reply({error:'Usa de 8 a 128 caracteres com letras e números.'},400);
   const ticket=read(req,grant);
   if(!ticket)return invalid();
   const proof=await tag(env,'verified:'+index+':'+ticket);
   const claim='EXISTS(SELECT 1 FROM mail_codes WHERE account=? AND proof=? AND expires>?)';
   if(!(await db.prepare('SELECT 1 WHERE '+claim).bind(index,proof,now).first()))return invalid();
   const old=await db.prepare("SELECT uid FROM portal_passwords WHERE email=?").bind(index).first();
   const uid=old?.uid||'email:'+crypto.randomUUID();
   const {salt,verifier}=await makePassword(env,index,body.password),encrypted=await seal(env,email,uid);
   const args=[index,proof,Date.now()];
   const result=await db.batch([
     db.prepare('DELETE FROM sessions WHERE uid=? AND '+claim).bind(uid,...args),
     db.prepare('INSERT OR REPLACE INTO portal_passwords SELECT ?,?,?,?,? WHERE '+claim).bind(index,uid,encrypted,salt,verifier,...args),
     db.prepare('DELETE FROM login_limits WHERE bucket IN (?,?) AND '+claim).bind(index,'verify:'+index,...args),
     db.prepare("INSERT INTO sessions SELECT ?,?,?,'',? WHERE "+claim).bind(digest,uid,encrypted,expires,...args),
     db.prepare("DELETE FROM mail_codes WHERE account=? AND proof=? AND expires>?").bind(...args)
   ]);
   return result.at(-1).meta.changes?reply({ok:true},200,[cookie(sid,s,43200),cookie(challenge,'',0),cookie(grant,'',0)]):invalid();
 }
 const client=isApple?apple:google,n=read(req,challenge);
 if(!client||!n)return reply({error:'Inicia o acesso novamente.'},401);
 let payload;
 try{
   const {credential}=body;
   if(typeof credential!=='string'||credential.length>12000)throw Error();
   if(isApple&&body.state!==await hash('apple:'+n))throw Error();
   ({payload}=await jwtVerify(credential,isApple?applePublic:keys,{algorithms:['RS256'],audience:client,
     issuer:isApple?'https://appleid.apple.com':['accounts.google.com','https://accounts.google.com'],
     requiredClaims:['sub','iat','exp','nonce'],maxTokenAge:'10m',clockTolerance:5}));
   if(payload.nonce!==await hash(n)||!(payload.email_verified===true||isApple&&payload.email_verified==='true')||
     typeof payload.email!=='string'||!payload.email.includes('@')||!payload.sub||payload.azp&&payload.azp!==client)throw Error();
 }catch{return reply({error:'Verificação inválida ou expirada. Inicia a entrada novamente.'},401)}
 const email=payload.email.toLowerCase(),uid=(isApple?'apple:':'google:')+payload.sub,name=String(payload.name||'').slice(0,100);
 const statements=[
 db.prepare('DELETE FROM sessions WHERE expires<=?').bind(now),
 db.prepare('DELETE FROM consumed WHERE expires<=?').bind(now),
 db.prepare('INSERT OR IGNORE INTO consumed VALUES(?,?,?)').bind(payload.nonce,now+900000,digest)
 ];
 const claim='EXISTS(SELECT 1 FROM consumed WHERE nonce=? AND digest=?)';
 statements.push(db.prepare('INSERT INTO sessions SELECT ?,?,?,?,? WHERE '+claim).bind(digest,uid,email,name,expires,payload.nonce,digest));
 const result=await db.batch(statements);
 if(!result.at(-1).meta.changes)return reply({error:'Verificação já utilizada. Tenta novamente.'},401);
 return done();
}
