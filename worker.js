import {guard} from "./guard.js";
import {dailySenior} from "./app/trajectory.js";
import {pushRoute,daily,broadcast,recipients} from "./push.js";
import {auth,identity} from './auth.js';
import {handle} from './app/api/route.ts';
import {ensureWeekly} from './app/api/weekly.js';
function bucket(db){
 return {
 async get(k){const {results}=await db.prepare("SELECT data,mime FROM attachments WHERE key=? ORDER BY part").bind(k).all();
 if(!results.length)return null;
 return {body:new Blob(results.map(r=>new Uint8Array(r.data))),httpMetadata:{contentType:results[0].mime}}},
 async put(k,data,opt){const bytes=new Uint8Array(await new Response(data).arrayBuffer());const ops=[];
 for(let i=0;i<bytes.length;i+=400000)ops.push(db.prepare('INSERT INTO attachments VALUES(?,?,?,?)').bind(k,i,opt.httpMetadata.contentType,bytes.slice(i,i+400000).buffer));
 await db.batch(ops)},
 async delete(k){await db.prepare('DELETE FROM attachments WHERE key=?').bind(k).run()}
 };
}
export default {
 async fetch(req,env,ctx){
   let response;
   try{
     const checked=await guard(req,env);
     response=checked instanceof Response?checked:await servePortal(checked,env,ctx);
   }catch{response=Response.json({error:"Serviço indisponível."},{status:503})}
   const path=new URL(req.url).pathname;
   const headers=new Headers(response.headers);
   if(path==="/api" || path.startsWith("/auth/") || path==="/push" || path==="/reminders")
     headers.set("Cache-Control","private, no-store");
   headers.set("X-Content-Type-Options","nosniff");
   headers.set("Referrer-Policy","strict-origin-when-cross-origin");
   headers.set("Strict-Transport-Security","max-age=31536000");
   headers.set("Permissions-Policy","camera=(), microphone=(), geolocation=()");
   if(headers.get("Content-Type")?.includes("text/html")){
     headers.set("X-Frame-Options","DENY");
     headers.append("Content-Security-Policy","frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self' https://accounts.google.com https://appleid.apple.com; script-src 'self' 'wasm-unsafe-eval' https://accounts.google.com/gsi/client https://appleid.cdn-apple.com; worker-src 'self' blob:; frame-src 'self' https://accounts.google.com https://appleid.apple.com");
   }
   return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
 },
 async scheduled(_,env){
   // Always attempt both tasks, even if one service is unavailable.
   const results=await Promise.allSettled([ensureWeekly(env.DB),daily(env),dailySenior(env.DB)]);
   for(const result of results)if(result.status==="rejected")throw result.reason;
   if((await results[1].value.json()).status==="retry")throw Error("Falha ao entregar lembretes");
 }
}

async function servePortal(req,env,ctx){
 const url=new URL(req.url);
 try{
 if(url.pathname==="/push")return await pushRoute(req,env);
 if(url.pathname==="/reminders"&&req.method==="POST"){
   if(req.headers.get("x-reminder-check")==="1")return Response.json({status:"verified"});
   await dailySenior(env.DB);return await daily(env);
 }
 if(url.pathname.startsWith('/auth/'))return await auth(req,env);
 if(url.pathname==='/api'){
 if(!env.DB)return Response.json({error:"Configuração em andamento."},{status:503});
 if(req.method!=='GET'&&(req.method!=='POST'||req.headers.get("origin")!==url.origin))return new Response(null,{status:403});
 return await handle(req,{...env,notify:(old,next,owner,application)=>{
   if(ctx?.waitUntil)ctx.waitUntil(Promise.resolve().then(()=>broadcast(env,next,recipients(old,next,owner,env.ADMIN_EMAIL,application))).catch(()=>console.warn('Avisos indisponíveis')));
 },DB:env.DB,BUCKET:env.BUCKET||bucket(env.DB)},await identity(req,env.DB,env));
 }
 if(['/instalar','/instalar/'].includes(url.pathname))return env.ASSETS.fetch(new Request(new URL('/',url),req));
 return env.ASSETS.fetch(req);
 }catch{return Response.json({error:'Serviço indisponível. Tente novamente.'},{status:503})}
 }
