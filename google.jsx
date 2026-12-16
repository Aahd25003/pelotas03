import {useEffect,useState,useRef} from 'react';
export async function post(path,body={}){
 const r=await fetch('/auth/'+path,{method:'POST',headers:{'Content-Type':'application/json','x-capitulo':'03'},body:JSON.stringify(body)});
 if(!r.ok)throw Error('Não foi possível confirmar a sessão. Tente novamente.');
 if(path==="logout"){sessionStorage.removeItem("p03-call");try{const sub=await (await navigator.serviceWorker?.getRegistration())?.pushManager?.getSubscription();await sub?.unsubscribe()}catch{}}
 location.replace('/');
}
export function Google(){
 const host=useRef(null),[msg,set]=useState('Carregando Google…');
 useEffect(()=>{
 let active=true;
 const script=document.createElement('script');
 async function start(){
 const r=await fetch('/auth/start',{cache:'no-store'});
 const {client,nonce,error}=await r.json();
 if(!active)return;
 if(!r.ok)return set(error||'Tente novamente.');
 script.src='https://accounts.google.com/gsi/client';
 script.onerror=()=>set('Abra este endereço no Safari ou Chrome e tente novamente.');
 script.onload=()=>{
 if(!active)return;
 window.google.accounts.id.initialize({client_id:client,nonce,auto_select:false,callback:({credential})=>{
 set('Verificando sua conta…');post('google',{credential}).catch(e=>set(e.message))}});
 window.google.accounts.id.renderButton(host.current,{type:'standard',size:'large',theme:'filled_black',shape:'pill',text:'continue_with',locale:'pt-BR',width:Math.min(320,host.current.clientWidth)});
 set('');
 };
 document.head.append(script);
 }
 start().catch(()=>set('Não foi possível carregar a entrada.'));
 return ()=>{active=false;script.remove()};
 },[]);
 return <><div ref={host} style={{width:'100%',maxWidth:320,margin:'6px auto',minHeight:44,display:'flex',justifyContent:'center',alignItems:'center',colorScheme:'light'}}/>{msg&&<p role="status">{msg} <button onClick={()=>location.reload()}>Recarregar</button></p>}
 <p className="guide03">Use a conta Google que deseja vincular ao Capítulo. Se abriu pelo WhatsApp, abra o link no Safari ou Chrome.</p></>
}
