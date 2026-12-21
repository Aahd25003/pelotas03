import {EncryptJWT,jwtDecrypt,base64url} from "jose";
const bytes=value=>new TextEncoder().encode(value);
const cryptoAPI=crypto.subtle;
export const available=env=>/^[a-f0-9]{64}$/i.test(env.PASSWORD_SECRET||"");
export const validPassword=p=>typeof p==="string"&&p.length<=128&&p.trim().length>=8&&/\p{L}/u.test(p)&&/[0-9]/.test(p);
export async function initPasswords(db){
 await db.prepare("CREATE TABLE IF NOT EXISTS portal_passwords(email TEXT PRIMARY KEY,uid TEXT UNIQUE NOT NULL,address TEXT,salt TEXT NOT NULL,verifier TEXT NOT NULL)").run();
}
export async function limitAttempts(db,key,limit){
 const now=Date.now(),period=900000;
 await db.prepare("CREATE TABLE IF NOT EXISTS login_limits(bucket TEXT PRIMARY KEY,attempts INTEGER,until_ms INTEGER)").run();
 await db.prepare("DELETE FROM login_limits WHERE until_ms<=?").bind(now).run();
 const row=await db.prepare("INSERT INTO login_limits VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET attempts=attempts+1 RETURNING attempts").bind(key,now+period).first();
 return row.attempts<=limit;
}
async function verifierKey(env,password,salt){
 const secret=await cryptoAPI.importKey("raw",bytes(env.PASSWORD_SECRET),"HKDF",false,["deriveKey"]);
 const pepper=await cryptoAPI.deriveKey({name:"HKDF",hash:"SHA-256",salt:bytes(salt),info:bytes("pelotas03/portal-password/v1")},secret,{name:"HMAC",hash:"SHA-256",length:256},false,["sign"]);
 const key=await cryptoAPI.sign("HMAC",pepper,bytes(password));
 const base=await cryptoAPI.importKey("raw",key,"PBKDF2",false,["deriveBits"]);
 const result=await cryptoAPI.deriveBits({name:"PBKDF2",salt:bytes(salt),hash:"SHA-256",iterations:100000},base,256);
 return cryptoAPI.importKey("raw",result,{name:"HMAC",hash:"SHA-256"},false,["sign","verify"]);
}
export async function makePassword(env,email,password){
 const salt=crypto.randomUUID();
 const signature=await cryptoAPI.sign("HMAC",await verifierKey(env,password,salt),bytes(email));
 return {salt,verifier:btoa(String.fromCharCode(...new Uint8Array(signature)))};
}
export async function checkPassword(env,email,password,row){
 const key=await verifierKey(env,password,row?.salt||crypto.randomUUID());
 const sig=row?Uint8Array.from(atob(row.verifier),c=>c.charCodeAt(0)):new Uint8Array(32);
 return await cryptoAPI.verify("HMAC",key,sig,bytes(email))&&!!row;
}

export const mailReady=env=>available(env)&&!!(env.BREVO_API_KEY&&env.MAIL_FROM);
export const validEmail=email=>email.length<=254&&/^[a-z0-9!#$%&'*+/=?^_\x60{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_\x60{|}~-]+)*@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(email);
async function derive(env,label){
 const key=await cryptoAPI.importKey("raw",bytes(env.PASSWORD_SECRET),"HKDF",false,["deriveBits"]);
 return new Uint8Array(await cryptoAPI.deriveBits({name:"HKDF",hash:"SHA-256",salt:bytes("pelotas03"),info:bytes(label)},key,256));
}
export async function tag(env,value){
 const key=await cryptoAPI.importKey("raw",await derive(env,"index"),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 return base64url.encode(new Uint8Array(await cryptoAPI.sign("HMAC",key,bytes(value))));
}
export async function seal(env,email,uid){
 return new EncryptJWT({email,sub:uid}).setProtectedHeader({alg:"dir",enc:"A256GCM"}).encrypt(await derive(env,"address"));
}
export async function unseal(env,data,uid){
 return (await jwtDecrypt(data,await derive(env,"address"),{subject:uid,keyManagementAlgorithms:["dir"],contentEncryptionAlgorithms:["A256GCM"]})).payload.email;
}
export async function sendCode(env,email,code){
 const res=await fetch("https://api.brevo.com/v3/smtp/email",{method:"POST",redirect:"manual",signal:AbortSignal.timeout(10000),
 headers:{"api-key":env.BREVO_API_KEY,"Content-Type":"application/json"},
 body:JSON.stringify({sender:{name:"Capítulo Pelotas nº 03",email:env.MAIL_FROM},to:[{email}],
 subject:"Confirmação de acesso ao Capítulo Pelotas nº 03",
 textContent:"Teu código para criar ou redefinir a senha é "+code+". Vale por 10 minutos. Não compartilhe o código. Se não pediu, ignore este e-mail."})});
 if(res.ok)return true;
 const detail=await res.json().catch(()=>({}));
 if(/unrecognised IP|unauthorized IP|unrecognized IP/i.test(detail.message))return "IP";
 return String(res.status);
}
