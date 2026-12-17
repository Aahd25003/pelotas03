import {BinAction} from "./archive";
import {useState,useEffect,useRef} from 'react';
import {Bell,Send} from 'lucide-react';
function summary(s){
 if(!s||s.unknown)return 'Registrado no portal. Resultado do envio indisponível.';
 return 'Contas no portal · '+s.accounts+'   |   Aparelhos com envio aceito · '+s.accepted+'   |   Falhas · '+s.failed+'   |   Inscrições vencidas · '+s.expired+(s.errors?.length?' · '+s.errors.join(', '):'');
}
export function Notices({state,history=false}){
 const [items,set]=useState([]),[draft,D]=useState(null),[review,R]=useState(false),[msg,M]=useState(''),[busy,B]=useState(false),lock=useRef(false);
 const data=state.data;
 const members=data.members.filter(m=>m.status==='Ativo'&&data.access.some(a=>a.member===m.id)).sort((a,b)=>a.name.localeCompare(b.name));
 const label=id=>{const m=data.members.find(x=>x.id===id);return id==='all'?'Todos os membros ativos com acesso':m?m.name+' · ID '+m.demolay:'Membro removido'};
 async function load(){
   try{
    const res=await fetch('/api?notices',{cache:'no-store',headers:history?{'x-history':'1'}:{}});
    if(!res.ok)throw Error();
    set(await res.json())
   }catch{M('Não foi possível consultar os avisos.')}
 }
 useEffect(()=>{
   load();
   const refresh=e=>{if(e.detail.kind==='notice')load()};
   window.addEventListener('trash03',refresh);
   const reload=e=>{if(e.data==='alerts03')load()};
   navigator.serviceWorker?.addEventListener('message',reload);
   return()=>{window.removeEventListener('trash03',refresh);navigator.serviceWorker?.removeEventListener('message',reload)}
 },[history]);
 async function send(){
   if(lock.current)return;
   lock.current=true;B(true);M('');
   try{
    const res=await fetch('/api?notices',{method:'POST',headers:{'Content-Type':'application/json','x-capitulo':'03'},body:JSON.stringify({...draft,rev:state.rev})});
    const result=await res.json();
    if(!res.ok){M(result.error||'Não foi possível enviar.');return}
    D(null);R(false);M(summary(result));await load()
   }catch{M('Sem confirmação do servidor. Confere o histórico antes de tentar novamente.')}
   finally{lock.current=false;B(false)}
 }
 const input=k=>({value:draft[k],onChange:e=>D({...draft,[k]:e.target.value})});
 const cards=items.map(x=><div key={x.id} className="record" style={{overflowWrap:'anywhere'}}><small>{new Date(x.created).toLocaleString('pt-BR')}{history?' · '+label(x.target):''}</small><b>{x.title}</b><p style={{whiteSpace:'pre-wrap'}}>{x.text}</p>{history&&<small>{summary(x.result)}</small>}{state.role==="Administrador"&&<BinAction kind="notice" id={x.id}/>}</div>);
 if(!history&&!items.length&&!msg)return null;
 return <section><header><h2>{history?'Notificações personalizadas':'Avisos da administração'}</h2>
 {history&&!draft&&<button className="primary" onClick={()=>{M('');D({id:crypto.randomUUID(),title:'',text:'',target:'',visible:false})}}><Bell/>Nova notificação</button>}</header>
 {draft&&(!review?<form className="plain" onSubmit={e=>{e.preventDefault();M('');R(true)}}>
 <label>Destinatário<select required {...input('target')}><option value="">Seleciona quem vai receber</option><option value="all">Todos os membros ativos com acesso ({members.length})</option>{members.map(m=><option key={m.id} value={m.id}>{m.name} · ID {m.demolay}</option>)}</select></label>
 <label>Título<input required maxLength={60} placeholder="Ex. Mudança de horário" {...input('title')}/></label>
 <label>Mensagem<textarea required maxLength={300} rows={4} style={{width:'100%'}} {...input('text')}/><small>{draft.text.length}/300</small></label>
 <label><input type="checkbox" style={{width:'auto'}} checked={draft.visible} onChange={e=>D({...draft,visible:e.target.checked})}/> Mostrar título e mensagem na tela bloqueada</label>
 <p>Deixa desmarcado para informações privadas. O destinatário recebe um alerta discreto e lê a mensagem no portal.</p>
 <div className="actions"><button type="button" onClick={()=>D(null)}>Cancelar</button><button className="primary" disabled={!draft.text.trim()||!draft.title.trim()}>Revisar envio</button></div></form>:
 <div style={{overflowWrap:'anywhere'}}><h3>Para {label(draft.target)}</h3><b>{draft.title}</b><p style={{whiteSpace:'pre-wrap'}}>{draft.text}</p>
 <div className="record"><small>Prévia no celular</small><b>{draft.visible?draft.title:'Capítulo Pelotas nº 03'}</b><p>{draft.visible?draft.text:'Novo aviso da administração. Abre o portal para ler.'}</p></div>
 <p>O envio é imediato. Só aparelhos com avisos ativados recebem a notificação. Todos os destinatários podem ler pelo sininho.</p>
 <div className="actions"><button disabled={busy} onClick={()=>R(false)}>Editar</button><button disabled={busy} className="primary" onClick={send}><Send/>{busy?'Enviando…':draft.target==='all'?'Confirmar envio a todos':'Confirmar envio individual'}</button></div></div>)}
 {msg&&<p role="status">{msg}</p>}
 {history&&<details><summary>Histórico de envios ({items.length})</summary><p>Envio aceito pelo serviço não confirma leitura.</p>{cards}</details>}
 {!history&&cards}</section>
}
