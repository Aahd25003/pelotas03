import {useEffect,useState,useRef} from 'react';
export async function post(path,body={}){
 const r=await fetch('/auth/'+path,{method:'POST',headers:{'Content-Type':'application/json','x-capitulo':'03'},body:JSON.stringify(body)});
 if(!r.ok)throw Error((await r.json().catch(()=>({}))).error||'Não foi possível confirmar a sessão. Tenta novamente.');
 if(path==="logout"){sessionStorage.removeItem("p03-call");try{const sub=await (await navigator.serviceWorker?.getRegistration())?.pushManager?.getSubscription();await sub?.unsubscribe()}catch{}}
 if(path==="code"||path==="verify")return;
 location.replace('/');
}
const scripts=new Map();
function loadSDK(src){
 if(!scripts.has(src))scripts.set(src,new Promise((resolve,reject)=>{
   const tag=document.createElement("script");
   tag.onload=resolve;
   tag.onerror=()=>{scripts.delete(src);tag.remove();reject(Error("Abre o portal pelo navegador e tenta novamente."))};
   tag.src=src;document.head.append(tag);
 }));
 return scripts.get(src);
}
export function Google({config,onVerified}){
 const host=useRef(null),[msg,set]=useState('Carregando Google…'),cb=useRef(onVerified);
 cb.current=onVerified;
 useEffect(()=>{
   let active=true,observer;
   loadSDK('https://accounts.google.com/gsi/client').then(()=>{
     if(!active)return;
     const sdk=window.google.accounts.id;
     sdk.initialize({client_id:config.client,nonce:config.nonce,auto_select:false,callback:({credential})=>{
       if(active)cb.current(credential);
     }});
     const target=host.current;
     let previousWidth=0;
     const render=()=>{
       const width=Math.min(400,Math.floor(target.clientWidth));
       if(!active||!width||width===previousWidth)return;
       previousWidth=width;
       target.replaceChildren();
       sdk.renderButton(target,{type:'standard',size:'large',theme:'filled_black',shape:'pill',text:'continue_with',locale:'pt-BR',width});
     };
     render();
     if(window.ResizeObserver){
       observer=new ResizeObserver(render);
       observer.observe(target);
     }
     set('');
   }).catch(()=>active&&set("Não foi possível carregar o Google. Abre pelo Chrome ou Safari."));
   return ()=>{active=false;observer?.disconnect()};
 },[config]);
 return <div className="provider03"><div ref={host}/>{msg&&<small role="status">{msg}</small>}</div>
}
export function Apple({config,onError}){
 const [ready,set]=useState(false);
 useEffect(()=>{
   let active=true;
   loadSDK('https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/pt_BR/appleid.auth.js').then(()=>{
     if(!active)return;
     window.AppleID.auth.init({clientId:config.apple,scope:'name email',redirectURI:location.origin+'/',state:config.state,nonce:config.nonce,usePopup:true});
     set(true);
   }).catch(()=>active&&onError('Não foi possível carregar a Apple.'));
   return ()=>{active=false};
 },[config]);
 async function enter(){
   try{
     const {authorization}=await window.AppleID.auth.signIn();
     if(authorization.state!==config.state)throw Error();
     await post('apple',{credential:authorization.id_token,state:authorization.state});
   }catch(e){onError(e.message||'A entrada com a Apple não foi concluída.')}
 }
 return <button type="button" className="apple03" disabled={!ready} onClick={enter}>Continuar com a Apple</button>
}
