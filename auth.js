import {createRemoteJWKSet,jwtVerify} from "jose";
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
export async function identity(req,db){
 const s=read(req,sid);
 if(!s)return null;
 const user=await db.prepare("SELECT uid,email,name FROM sessions WHERE digest=? AND expires>?").bind(await hash(s),Date.now()).first();
 return user?{userId:user.uid,email:user.email,fullName:user.name}:null;
}
export async function auth(req,env,keys=remote){
 const url=new URL(req.url),db=env.DB;
 if(!db)return reply({error:"Portal temporariamente indisponível."},503);
 if(req.method==='POST'&&(req.headers.get('origin')!==url.origin||req.headers.get('x-capitulo')!=='03'))return reply({},403);
 if(req.method==='POST'&&url.pathname==='/auth/logout'){
   const old=read(req,sid);
   if(old)await db.prepare('DELETE FROM sessions WHERE digest=?').bind(await hash(old)).run();
   return reply({ok:true},200,[cookie(sid,'',0),cookie(challenge,'',0)]);
 }
 const client=env.GOOGLE_CLIENT_ID;
 if(!client?.endsWith('.apps.googleusercontent.com'))return reply({error:'Login do Google em configuração.'},503);
 if(url.pathname==='/auth/start'&&req.method==='GET'){
   const n=token();
   return reply({client,nonce:await hash(n)},200,[cookie(challenge,n,600)]);
 }
 if(url.pathname!=='/auth/google'||req.method!=='POST')return reply({},404);
 const n=read(req,challenge);
 if(!n||Number(req.headers.get('content-length'))>16000)return reply({},401);
 let payload;
 try{
   const {credential}=await req.json();
   if(typeof credential!=='string'||credential.length>12000)throw Error();
   ({payload}=await jwtVerify(credential,keys,{algorithms:['RS256'],audience:client,issuer:['accounts.google.com','https://accounts.google.com'],requiredClaims:['sub','iat','exp','nonce'],maxTokenAge:'10m',clockTolerance:5}));
   if(payload.nonce!==await hash(n)||payload.email_verified!==true||!payload.email||!payload.sub||payload.azp&&payload.azp!==client)throw Error();
 }catch{return reply({error:'Verificação inválida. Inicie a entrada novamente.'},401)}
 const email=payload.email.toLowerCase(),s=token(),now=Date.now();
 const statements=[
 db.prepare('DELETE FROM sessions WHERE expires<=?').bind(now),
 db.prepare('DELETE FROM consumed WHERE expires<=?').bind(now),
 db.prepare('INSERT OR IGNORE INTO consumed VALUES(?,?,?)').bind(payload.nonce,now+900000,await hash(s)),
 db.prepare('INSERT INTO sessions SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM consumed WHERE nonce=? AND digest=?)').bind(await hash(s),'google:'+payload.sub,email,String(payload.name||'').slice(0,100),now+43200000,payload.nonce,await hash(s))
 ];
 const result=await db.batch(statements);
 if(!result[3].meta.changes)return reply({},401);
 return reply({ok:true},200,[cookie(sid,s,43200),cookie(challenge,'',0)]);
}
