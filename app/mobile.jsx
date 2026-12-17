import {useState,useEffect} from 'react';
import {Download, Bell, RefreshCw} from 'lucide-react';
const ios=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const installed=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone;
export function InstallCard({install,compact=false}){
  const [done,D]=useState(!!installed()),[hidden,H]=useState(localStorage.getItem('p03-install')==='later'),[guide,G]=useState(false);
  useEffect(()=>{const ok=()=>D(true);window.addEventListener('appinstalled',ok);return()=>window.removeEventListener('appinstalled',ok)},[]);
  if(compact&&(done||hidden||(!ios()&&!install&&!/Android/.test(navigator.userAgent))))return null;
  async function promptInstall(){
    if(!install||ios()||guide)return G(true);
    try{await install.prompt();if((await install.userChoice).outcome==='accepted')D(true);else G(true)}catch{G(true)}
  }
  return <section className="install03">
    <div className="intro03"><img width="50" height="50" src="/icon-192.png" alt=""/><div>
    <h2>{done?'Pelotas 03 instalado':'Pelotas 03 na tela inicial'}</h2>
    <small>{done?'As atualizações chegam pelo próprio aplicativo.':'Abre direto pelo ícone, sem precisar de uma loja.'}</small></div></div>
    {!done&&<>
      <a href="/instalar">Ver guia de instalação</a>
      {(!install||ios()||guide)&&<p>{ios()?'No Safari, toca em Compartilhar → Adicionar à Tela de Início. Se aparecer, ativa “Abrir como App” e toca em Adicionar.':'No Chrome, abre o menu ⋮ e escolhe Adicionar à tela inicial → Instalar aplicativo. No computador, procura o ícone de instalação na barra de endereço.'}</p>}
      <div className="actions">
      {install&&!ios()&&!guide&&<button className="primary" onClick={promptInstall}><Download/>Instalar aplicativo</button>}
      {compact&&<button onClick={()=>{localStorage.setItem('p03-install','later');H(true)}}>Agora não</button>}
      </div>
    </>}
  </section>
}
export function Updates(){
  const [waiting,W]=useState(null),[offline,O]=useState(!navigator.onLine);
  useEffect(()=>{
    const network=()=>O(!navigator.onLine);
    let reg,live=true;
    function watch(){const sw=reg.installing;if(sw)sw.addEventListener('statechange',()=>{if(live&&sw.state==='installed'&&navigator.serviceWorker.controller)W(sw)})}
    function check(){if(document.visibilityState==='visible'&&navigator.onLine)reg?.update().catch(()=>{})}
    navigator.serviceWorker?.register('/sw.js',{updateViaCache:'none'}).then(x=>{
      if(!live)return;reg=x;if(x.waiting)W(x.waiting);watch();reg.addEventListener('updatefound',watch)
    }).catch(()=>{});
    window.addEventListener('online',network);window.addEventListener('offline',network);
    document.addEventListener('visibilitychange',check);
    return()=>{live=false;reg?.removeEventListener('updatefound',watch);window.removeEventListener('online',network);window.removeEventListener('offline',network);document.removeEventListener('visibilitychange',check)}
  },[]);
  if(offline)return <div className="banner03" role="status">Sem internet · Podes continuar uma chamada já aberta. Mantém o app aberto até sincronizar.</div>;
  if(!waiting)return null;
  return <div className="banner03">Nova versão disponível<button onClick={()=>{
    if(!confirm('Salva as alterações antes de atualizar. Recarregar agora?'))return;
    if(waiting.state==='activated'||waiting.state==='redundant')return location.reload();
    navigator.serviceWorker.addEventListener('controllerchange',()=>location.reload(),{once:true});waiting.postMessage('update03')
  }}><RefreshCw size={15}/>Atualizar</button></div>
}
async function pushApi(action,endpoint,keys,receipt){
  const res=await fetch('/push',{method:'POST',headers:{'Content-Type':'application/json','x-capitulo':'03'},body:JSON.stringify({action,endpoint,keys,receipt})});
  if(res.status===429&&action==='test')throw Error('Espera um minuto antes de repetir o teste.');
  const data=await res.json().catch(()=>({}));
  if(!res.ok){
    if(data.code==='endpoint')throw Error('Serviço de avisos incompatível com este navegador. Tenta pelo Chrome atualizado. ('+action+' · endpoint)');
    const label={401:'Entra de novo com tua conta.',403:'Confere se tua conta está vinculada a um membro ativo.',400:'Inscrição inválida. Tenta ativar novamente.',429:'Limite de aparelhos atingido.',502:'O serviço de notificações não aceitou o teste.',503:'O servidor de avisos está indisponível.'};
    const expired=[404,410].includes(data.provider);
    const error=Error((expired?'Inscrição vencida. Toca em Ativar avisos novamente.':label[res.status]||'Falha no servidor.')+' ('+action+' · '+res.status+' · '+(data.code||data.provider||'portal')+')');
    error.expired=expired;throw error
  }
  return data
}
export function PushWelcome({member}){
  const [open,show]=useState(false);
  const key='p03-notify-v1-'+member;
  useEffect(()=>{
    let live=true;
    async function invite(){
      if(!navigator.onLine||!navigator.serviceWorker||!window.PushManager||!window.Notification||
         Notification.permission==='denied'||(ios()&&!installed()))return;
      try{
        if(localStorage.getItem(key))return;
        const reg=await navigator.serviceWorker.ready;
        const sub=await reg.pushManager.getSubscription();
        if(sub&&(await pushApi('status',sub.endpoint)).active)return;
        if(live&&!localStorage.getItem(key))show(true);
      }catch{}
    }
    const retry=()=>{if(installed())invite()};
    retry();
    window.addEventListener('appinstalled',invite);
    window.addEventListener('online',retry);
    return()=>{live=false;window.removeEventListener('appinstalled',invite);window.removeEventListener('online',retry)}
  },[key]);
  function dismiss(){try{localStorage.setItem(key,'seen')}catch{}show(false)}
  if(!open)return null;
  return <dialog aria-label="Avisos do Capítulo" onCancel={dismiss}
    ref={el=>{if(el&&!el.open)el.showModal()}}
    style={{width:'min(90vw,410px)',padding:0,border:0,borderRadius:22,background:'transparent',color:'inherit',boxShadow:'0 0 0 100vmax #08182e99'}}>
    <PushCard dismiss={dismiss}/>
  </dialog>
}
export function PushCard({dismiss}){
  const [active,A]=useState(false),[busy,B]=useState(false),[msg,M]=useState('');
  const can='serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
  useEffect(()=>{if(can&&!dismiss)navigator.serviceWorker.ready.then(r=>r.pushManager.getSubscription()).then(async s=>{
    if(s)A((await pushApi('status',s.endpoint)).active)
  }).catch(()=>M('Não foi possível verificar os avisos.'))},[]);
  function deviceKeys(sub){
    const encode=name=>{
      const value=sub.getKey?.(name);
      if(!value)return sub.toJSON?.()?.keys?.[name];
      return btoa(String.fromCharCode(...new Uint8Array(value))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
    };
    const auth=encode('auth'),p256dh=encode('p256dh');
    if(!auth||!p256dh)throw Error('O navegador não forneceu as chaves dos avisos. Atualiza o navegador e tenta novamente.');
    return {auth,p256dh}
  }
  async function test(){
    B(true);M('');
    try{
      const sub=await (await navigator.serviceWorker.ready).pushManager.getSubscription();
      if(!sub||Notification.permission!=='granted'){A(false);throw Error('Verifica a permissão do aparelho e ativa os avisos novamente.')}
      const receipt=crypto.randomUUID();
      let finish,timer;
      const arrived=new Promise(resolve=>{finish=resolve});
      const received=e=>{if(e.data?.receipt===receipt)finish(e.data.shown?'shown':'blocked')};
      navigator.serviceWorker.addEventListener('message',received);
      try{
        await pushApi('test',sub.endpoint,deviceKeys(sub),receipt);
        M('Envio aceito. Aguardando confirmação deste aparelho…');
        timer=setTimeout(()=>finish('timeout'),12000);
        const result=await arrived;
        M(result==='shown'?'O app recebeu o teste e pediu ao sistema para mostrar o aviso. Se não apareceu, confere os banners, o som e o modo Não Perturbe.':result==='blocked'?'O teste chegou, mas o aparelho bloqueou a exibição. Confere as permissões de notificação.':'O serviço aceitou o envio, mas o app não confirmou a chegada em 12 segundos. Confere a conexão e as notificações do navegador. Se persistir, desativa e ativa os avisos novamente.');
      }catch(e){if(e.expired)await sub.unsubscribe().catch(()=>{});throw e}
      finally{clearTimeout(timer);navigator.serviceWorker.removeEventListener('message',received)}
    }catch(e){if(e.expired)A(false);M(e.message)}finally{B(false)}
  }
  async function toggle(){
    B(true);M('');
    try{
      if(!active&&Notification.permission!=='granted'&&await Notification.requestPermission()!=='granted')throw Error('Permite as notificações nas configurações do navegador ou do aparelho.');
      const reg=await navigator.serviceWorker.getRegistration();
      if(!reg?.active)throw Error('Reabre o aplicativo conectado à internet.');
      let sub=await reg.pushManager.getSubscription();
      if(active){
        if(sub){await pushApi('remove',sub.endpoint);await sub.unsubscribe()}
        A(false);M('Avisos desligados neste aparelho.');return
      }
      const {key}=await pushApi('key');
      const raw=Uint8Array.from(atob(key.replaceAll('-','+').replaceAll('_','/')+'='),c=>c.charCodeAt(0));
      const current=sub?.options?.applicationServerKey;
      if(current&&(current.byteLength!==raw.length||new Uint8Array(current).some((b,i)=>raw[i]!==b))){
        await sub.unsubscribe();sub=null
      }
      let result;
      for(let attempt=0;attempt<2;attempt++){
        if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:raw});
        try{result=await pushApi('add',sub.endpoint,deviceKeys(sub));break}
        catch(e){
          if(!e.expired)throw e;
          await sub.unsubscribe();sub=null;
          if(attempt)throw e
        }
      }
      A(true);
      M(result.existing?'Este aparelho já estava inscrito.':result.provider>=200&&result.provider<300?'Teste aceito pelo serviço de notificações.':'Aparelho registrado. O teste falhou ('+(result.provider||'conexão')+'). Repete o teste em Configurações → Avisos no aparelho.');
    }catch(e){M(e.name==='Error'?e.message:e.name==='NotAllowedError'?'Libera as notificações do portal no navegador e nos ajustes do aparelho.':'Falha ao ativar os avisos. Confere a conexão e tenta novamente. ('+e.name+')')}finally{B(false)}
  }
  return <section className={dismiss?'install03':undefined} style={dismiss?{margin:0}:undefined}>
    <h2>{dismiss?(active?'Aparelho registrado':'Quer receber avisos do Capítulo?'):'Avisos no aparelho'}</h2>
    <p>Recebe lembretes diários e avisos de mudanças na agenda, documentos, frequência, cadastro e tesouraria, conforme teu acesso. A administração pode optar por exibir o texto dos comunicados no aparelho.</p>
    {dismiss&&(active||Notification.permission==="denied")?null:ios()&&!installed()?<p>Instala o app e abre pelo ícone para ativar os avisos.</p>:can?<button className="primary" disabled={busy} onClick={toggle}><Bell/>{busy?'Aguarde…':active?'Desativar avisos':'Ativar avisos'}</button>:<p>Este navegador não oferece notificações push.</p>}
    {active&&!dismiss&&<button disabled={busy} onClick={test}>Testar notificações</button>}
    {msg&&<p role="status">{msg}</p>}
    {dismiss&&<><button disabled={busy} onClick={dismiss}>{active||msg?'Fechar':'Agora não'}</button>
    <small>Podes mudar essa escolha em Configurações.</small></>}</section>
}

import {Share,PlusSquare,MoreVertical,Smartphone,CheckCircle,Monitor,ArrowRight,Copy} from 'lucide-react';
export function Installation(){
 const [platform,set]=useState(ios()?'iPhone':/Android/.test(navigator.userAgent)?'Android':'Computador');
 const [prompt,save]=useState(null),[done,finish]=useState(false),[note,tell]=useState('');
 const apple=platform==='iPhone',desktop=platform==='Computador';
 const embedded=/FBAN|FBAV|Instagram|WhatsApp|; wv\)/i.test(navigator.userAgent);
 useEffect(()=>{
   document.title='Instalar Pelotas 03 • Portal dos membros';
   const capture=e=>{e.preventDefault();save(e)},ok=()=>{finish(true);save(null)};
   addEventListener('beforeinstallprompt',capture);addEventListener('appinstalled',ok);
   return()=>{removeEventListener('beforeinstallprompt',capture);removeEventListener('appinstalled',ok)}
 },[]);
 async function installNow(){
   if(prompt&&!apple){
    try{await prompt.prompt();if((await prompt.userChoice).outcome==='accepted')tell('Confirma a instalação no aparelho e procura o ícone Pelotas 03.')}
    catch{tell('Usa o menu do navegador para instalar.')}
    save(null);
   }else{const guide=document.getElementById('guide03');guide.focus();guide.scrollIntoView({block:'center'})}
 }
 const steps=apple?[[Share,'Compartilhar','Abre esta página no Safari e toca no quadrado com a seta para cima. Se necessário, abre o menu … primeiro.'],[PlusSquare,'Adicionar à Tela de Início','Desliza pelas ações e escolhe essa opção. Se ela não aparecer, procura em Editar Ações.'],[CheckCircle,'Adicionar','Se aparecer “Abrir como App”, deixa ativado. Toca em Adicionar e abre Pelotas 03 pelo ícone.']]:
 [[MoreVertical,'Abre o menu do Chrome',desktop?'Clica nos três pontos no canto superior direito.':'Toca nos três pontos no canto superior direito.'],[Download,'Instalar aplicativo',desktop?'Procura a opção de instalação em Transmitir, salvar e compartilhar ou usa o ícone de instalação na barra de endereço.':'Escolhe “Adicionar à tela inicial” e depois “Instalar”. Se aparecer “Instalar aplicativo”, toca direto nessa opção.'],[CheckCircle,'Abre o Pelotas 03','Confirma a instalação e abre o app pelo novo ícone.']];
 return <div className="get03"><div className="sheet03">
 <div className="cover03"><img src="/icon-512.png" alt="" width="94" height="94"/><div className="label03">ORDEM DEMOLAY</div>
 <h1>Capítulo Pelotas nº 03</h1><p>Agenda, presença e tesouraria na tua tela inicial.</p>
 <button onClick={installNow} hidden={done}>{apple?<Share/>:<Download/>}{prompt&&!apple?'Instalar Pelotas 03':'Como instalar no '+(desktop?'computador':platform)}</button>
 {done&&<p role="status">Instalado! Abre o Pelotas 03 pelo ícone.</p>}
 <a href="/">Entrar no portal <ArrowRight size={16}/></a></div>
 <div className="guide03" id="guide03" tabIndex="-1">
 <div className="choices03">{['Android','iPhone','Computador'].map(x=><button key={x} aria-pressed={platform===x} onClick={()=>set(x)}>{x==='Computador'?<Monitor/>:<Smartphone/>}{x}</button>)}</div>
 <h2>Instalação no {desktop?'computador':platform}</h2>
 {steps.map(([Icon,title,desc],i)=><div className="step03" key={title}><span><Icon/></span><div><b>{i+1}. {title}</b><p>{desc}</p></div></div>)}
 <div className="tip03"><Bell size={19}/><div><b>Recebe um aviso de teste</b><p>Entra no app com tua conta de membro ativo. Toca em “Ativar avisos” e depois em “Permitir”. Para repetir o teste, abre Configurações → Avisos no aparelho.{apple?' Requer iOS 16.4 ou superior.':''}</p></div></div>
 {!desktop&&<p>{embedded?'Abre o link fora deste aplicativo.':'Veio pelo WhatsApp?'} Copia o link e abre no {apple?'Safari':'Chrome'}.</p>}
 <button className="copy03" onClick={async()=>{try{await navigator.clipboard.writeText(location.origin+'/instalar');tell('Link de instalação copiado.')}catch{tell(location.origin+'/instalar')}}}><Copy size={16}/>Copiar link de instalação</button><div role="status">{note}</div>
 </div></div></div>
}
