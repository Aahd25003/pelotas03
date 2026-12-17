import {useState,useEffect} from 'react';
import {Trash2,RotateCcw,FileText,Sheet,Download} from 'lucide-react';
import {backupReport,workbook,reportPdf} from './reports.js';
const stamp=x=>new Date(x).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'});
async function read(url){
 const r=await fetch(url,{cache:'no-store'});
 if(!r.ok)throw Error('Não foi possível abrir o registro. Atualize a página.');
 return r.json();
}
export function Exports({data,url,name,label,report,technical=true}){
 const [busy,set]=useState(''),[err,error]=useState('');
 async function save(ext){
  set(ext);error('');
  try{
   const d=data||(url?await read(url):null);
   const r=report||backupReport(d,label);
   const content=ext==='xlsx'?workbook(r):ext==='pdf'?reportPdf(r):JSON.stringify(d,null,2);
   const type={pdf:'application/pdf',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',json:'application/json'}[ext];
   const a=document.createElement('a');
   a.href=URL.createObjectURL(new Blob([content],{type}));a.download=name+'.'+ext;
   document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  }catch{error('Não foi possível exportar. Confira a conexão e tente novamente.')}
  finally{set('')}
 }
 return <div className="export03">{[['pdf','PDF',FileText],['xlsx','Excel',Sheet],...(technical?[['json','JSON',Download]]:[])].map(([ext,title,Icon])=>
  <button key={ext} type="button" disabled={!!busy} title={title+' · '+label} onClick={()=>save(ext)}><Icon/>{busy===ext?'Gerando…':title}</button>)}
 {err&&<small role="alert">{err}</small>}</div>
}
export function BinAction({kind,id,restore=false,done}){
 const [busy,set]=useState(false),[msg,error]=useState('');
 const notice=kind==='notice';
 async function change(){
  const prompt=restore?(notice?'Restaurar o aviso no portal sem reenviar a notificação?':'Restaurar o registro no histórico sem alterar os dados atuais?'):
    notice?'Mover este aviso para a lixeira? Ele sairá do portal. Alertas já entregues nos aparelhos não podem ser recolhidos.':'Mover esta versão para a lixeira? Os dados atuais e os backups semanais serão preservados.';
  if(!window.confirm(prompt))return;
  set(true);error('');
  try{
   const res=await fetch('/api?trash',{method:'POST',headers:{'Content-Type':'application/json','x-capitulo':'03'},body:JSON.stringify({kind,item:String(id),action:restore?'restore':'move'})});
   if(!res.ok)throw Error((await res.json()).error||'Falha ao atualizar.');
   done?.();
   window.dispatchEvent(new CustomEvent('trash03',{detail:{kind,restore,id:String(id)}}));
  }catch(e){error(e.message||'Confirme o estado do registro antes de tentar novamente.')}
  finally{set(false)}
 }
 return <div><button className={restore?'soft':'discard03'} type="button" onClick={change} disabled={busy}>{restore?<RotateCcw/>:<Trash2/>}{busy?'Aguarde…':restore?'Restaurar':'Mover para a lixeira'}</button>{msg&&<small role="alert">{msg}</small>}</div>
}
export function Trash(){
 const [rows,set]=useState([]),[msg,error]=useState(''),[filter,choose]=useState('all'),[open,toggle]=useState(false);
 useEffect(()=>{
  let seq=0;
  async function load(){
   const n=++seq;
   try{const items=await read('/api?trash');if(!Array.isArray(items))throw Error("Lixeira indisponível.");if(n===seq){set(items);error('')}}
   catch(e){if(n===seq)error(e.message)}
  }
  if(open)load();
  const update=e=>{if(!e.detail.restore)toggle(true);if(open)load()};
  window.addEventListener('trash03',update);
  return ()=>{seq++;window.removeEventListener('trash03',update)}
 },[open]);
 const list=rows.filter(x=>filter==='all'||x.kind===filter);
 return <section className="audit03"><details open={open} onToggle={e=>toggle(e.currentTarget.open)}>
  <summary>Lixeira da administração</summary>
  <p>Somente administradores podem consultar e restaurar estes registros. Restaurar não reenvia avisos nem substitui os dados atuais. A disponibilidade das cópias antigas segue o prazo do histórico.</p>
  <select aria-label="Filtrar lixeira" value={filter} onChange={e=>choose(e.target.value)}><option value="all">Todos os registros</option><option value="notice">Notificações</option><option value="version">Versões</option></select>
  {msg?<p role="alert">{msg}</p>:!list.length?<p>Nenhum registro nesta seleção.</p>:list.map(x=><div className="row" key={x.kind+x.item}><div className="grow"><small>{x.kind==='notice'?'Notificação':'Versão '+(Number(x.item)+1)} · {stamp(x.at)}</small><b>{x.summary}</b><small>Movido em {stamp(x.removed)}{x.kind==='version'&&!x.available?' · Apenas registro, sem cópia':''}</small></div><BinAction kind={x.kind} id={x.item} restore/></div>)}
 </details></section>
}
