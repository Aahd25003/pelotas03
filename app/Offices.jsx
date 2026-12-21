import {useState,useEffect} from 'react'
import {HeartHandshake,Plus,ArrowRight,ClipboardCheck,FileText} from 'lucide-react'
import {campaignView,stages,socialOverview,officeOverview} from './offices.js'
import {bounds,offices} from './council.js'
import {when,br} from './core.js'
import {Exports} from './archive.jsx'
import './offices.css'

async function request(payload){
 const res=await fetch('/api?hospital=1',{cache:'no-store',...(payload?{method:'POST',headers:{'Content-Type':'application/json','x-capitulo':'03'},body:JSON.stringify(payload)}:{})})
 const data=await res.json()
 if(!res.ok)throw Error(data.error||'Falha ao acessar as campanhas.')
 return data
}
function Metrics({rows}){
 return <div className="officeMetrics">{rows.map(([key,value])=><div key={key}><small>{key}</small><b>{value}</b></div>)}</div>
}
export function SecretaryDesk({d,go,startDoc}){
 const [start,end]=bounds(d.term)
 const [range,setRange]=useState([start,end])
 useEffect(()=>{let alive=true
 fetch('/api?secretary=1',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(v=>{if(alive&&v?.term===d.term)setRange([v.start,v.end])}).catch(()=>{})
 return ()=>{alive=false}},[d.term])
 const {rows,pending}=officeOverview(d,...range)
 return <section className="office03">
 <div className="officeBanner"><FileText/><div><small>GESTÃO {d.term}</small><h2>Documentos e atas</h2></div><button onClick={()=>startDoc()}><Plus/>Novo documento</button></div>
 <div className="officeLine"><h3>Atas pendentes · {pending.length}</h3><button onClick={()=>go(3)}><ClipboardCheck/>Presenças</button></div>
 {!pending.length&&<p>Nenhuma reunião realizada sem ata neste período.</p>}
 {pending.map(x=><div key={x.id} className="officePending"><b>{x.name}</b><small>{when(x.date)}</small>
 <div className="officeLine"><button className="primary" onClick={()=>startDoc(x)}>Criar ata</button><button onClick={()=>go(15,x)}>Vincular existente<ArrowRight/></button></div></div>)}
 <details className="officeFold"><summary>Resumo da Secretaria</summary><Metrics rows={rows}/></details>
 <div className="officeLine"><button onClick={()=>go(15)}>Ver reuniões</button><button onClick={()=>document.getElementById('officeDocs')?.scrollIntoView()}>Biblioteca de documentos</button></div>
 </section>
}
export function Hospital({d,go,council}){
 const [data,set]=useState(null),[edit,open]=useState(null),[err,error]=useState(''),[busy,lock]=useState(false),[filter,choose]=useState(''),[query,search]=useState(''),[msg,notice]=useState('')
 useEffect(()=>{let alive=true;request().then(v=>{if(alive)set(v)}).catch(e=>{if(alive)error(e.message)});return()=>{alive=false}},[d.term])
 if(!data)return <section role="status">{err||'Carregando campanhas…'}</section>
 if(data.term!==d.term)return <section>Atualize a gestão para continuar.</section>
 const {items,term,version,start,end}=data
 const {rows,tab,impact}=socialOverview(items.filter(x=>x.date>=start&&x.date<=end))
 const report={title:'Hospitalaria',subtitle:term+' · '+when(start)+' a '+when(end),tabs:[{name:'Resumo',cols:['Indicador','Total'],rows,widths:[65,35],formats:{}},tab,impact]}
 function select(x){open(x);error('');notice('');window.scrollTo(0,0)}
 async function submit(payload){
   if(busy)return
   lock(true);error('')
   try{set(await request({term,version,...payload}));select(null);choose('');search('');notice(payload.action==='save'?'Campanha salva.':'Campanha excluída.')}
   catch(e){error(e.message)}finally{lock(false)}
 }
 const visible=items.filter(x=>(!filter||x.status===filter)&&[x.title,x.institution,x.owner].join(' ').toLowerCase().includes(query.trim().toLowerCase())).sort((a,b)=>b.date.localeCompare(a.date))
 return <div className="office03 gc03">
 <div className="officeBanner"><HeartHandshake/><div><small>GESTÃO {term}</small><h2>Campanhas e ações sociais</h2></div>
 {!edit&&<button onClick={()=>select({...campaignView({}),owner:'Hospitaleiro',status:stages[0]})}><Plus/>Nova campanha</button>}</div>
 {msg&&<p role="status">{msg}</p>}
 {edit?<section><form className="gcForm" onSubmit={e=>{e.preventDefault();submit({action:'save',item:{...Object.fromEntries(new FormData(e.currentTarget)),id:edit.id}})}}>
 <h2>{edit.id?'Editar campanha':'Nova campanha'}</h2>
 <small className="gcWide">Para começar, informe o nome e a data. Complete os resultados depois.</small>
 <label>Nome da ação<input name="title" required maxLength={120} defaultValue={edit.title}/></label>
 <label>Instituição (opcional)<input name="institution" maxLength={160} defaultValue={edit.institution}/></label>
 <label>Data da ação<input type="date" name="date" min={start} max={end} required defaultValue={edit.date}/></label>
 {[['status','Situação',stages],['owner','Responsável',['Hospitaleiro','Tríade',...offices]]].map(([key,title,values])=><label key={key}>{title}<select name={key} defaultValue={edit[key]}>{values.map(x=><option key={x}>{x}</option>)}</select></label>)}
 <details className="gcWide officeFold" open={!!(edit.people||edit.hours||edit.amount||edit.goods)}><summary>Doações e resultados</summary>
 <div className="officeFields">
{[['people','Pessoas beneficiadas'],['hours','Horas voluntárias'],['amount','Arrecadação (R$)']].map(([key,label])=><label key={key}>{label}<input name={key} type="number" min="0" step={key==='people'?1:0.01} defaultValue={edit[key]}/></label>)} <label className="gcWide">Doações e quantidades<input name="goods" maxLength={500} placeholder="Ex. 40 brinquedos e 12 cestas" defaultValue={edit.goods}/></label></div></details>
 <details className="gcWide officeFold"><summary>Evento e chamada</summary><div className="officeFields">
 {[['event','Evento',d.events],['list','Chamada',d.lists]].map(([key,label,options])=><label key={key}>{label}<select name={key} defaultValue={edit[key]}><option value="">Sem vínculo</option>{options.map(x=><option key={x.id} value={x.id}>{when(x.date)} · {x.name}</option>)}</select></label>)}</div></details>
 <details className="gcWide officeFold"><summary>Comprovação e anotações</summary>
 <label className="gcWide">Comprovação (link HTTPS)<input type="url" name="proof" maxLength={800} placeholder="https://" defaultValue={edit.proof}/></label> <label className="gcWide">Resultados e próximos passos<textarea rows={4} maxLength={2400} name="notes" defaultValue={edit.notes}/></label></details>
 <small className="gcWide">Registre quantidades sem identificar beneficiários. A arrecadação informada não movimenta o caixa.</small>
 {err&&<p className="gcWide" role="alert">{err}</p>}
 <div className="gcActions gcWide"><button className="primary" disabled={busy}>Salvar campanha</button><button type="button" disabled={busy} onClick={()=>select(null)}>Cancelar</button>
 {edit.id&&<button type="button" disabled={busy} onClick={()=>{if(prompt('Digite APAGAR para excluir esta campanha dos relatórios e da Hospitalaria.')==='APAGAR')submit({action:'remove',id:edit.id,confirm:'APAGAR'})}}>Excluir</button>}</div>
 </form></section>:<>
 <Metrics rows={rows.slice(0,2)}/><details className="officeFold"><summary>Impacto social da gestão</summary><Metrics rows={rows.slice(2)}/><p>Ações concluídas entre {when(start)} e {when(end)}. A arrecadação não altera o caixa.</p></details>
 <section>{!!items.length&&<div className="gcActions"><label>Buscar<input type="search" placeholder="Ação, instituição ou responsável" value={query} onChange={e=>search(e.target.value)}/></label><label>Situação<select value={filter} onChange={e=>choose(e.target.value)}><option value="">Todas</option>{stages.map(x=><option key={x}>{x}</option>)}</select></label></div>}
 {!visible.length&&<p>{items.length?'Nenhuma ação com esses filtros.':'Comece registrando uma campanha da gestão.'}</p>}
 {visible.map(x=><div key={x.id} className="gcItem"><div className="officeLine"><b>{x.title}</b><span>{x.status}</span></div>
 <p>{when(x.date)} · {x.owner} {x.institution&&'· '+x.institution}</p>
 <p>{x.people||0} beneficiados · {x.hours||0} h · {br(+x.amount||0)}</p>
 {x.goods&&<p>{x.goods}</p>}{x.notes&&<p style={{whiteSpace:'pre-wrap'}}>{x.notes}</p>}
 <div className="gcActions">{/^https:\/\//i.test(x.proof)&&<a href={x.proof} rel="noreferrer" target="_blank">Comprovação</a>}<button onClick={()=>select(x)}>Editar campanha</button></div></div>)}</section>
 <details className="officeFold"><summary>Relatório da Hospitalaria</summary><Exports report={report} name="Hospitalaria-Pelotas03" label="Hospitalaria" technical={false}/>{council&&<button onClick={()=>go(18,null,4)}>Relatórios da gestão <ArrowRight/></button>}</details>
 </>}
 </div>
}
