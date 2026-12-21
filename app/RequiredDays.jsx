import {useState,useEffect} from 'react'
import {Bell,CalendarDays,CheckCircle2,ChevronRight,Users,FileCheck2} from 'lucide-react'
import {requiredDays} from './required.js'
import {when} from './core.js'
import {offices} from './council.js'
import './required.css'
const monthNames='Janeiro Fevereiro Março Abril Maio Junho Julho Agosto Setembro Outubro Novembro Dezembro'.split(' ')
export function RequiredDays({b,d,now,edit,open,editor,go}){
 const [filter,setFilter]=useState('Todos'),[owner,setOwner]=useState('')
 const rows=requiredDays(b,now),active=rows.filter(r=>r.active),outside=rows.filter(r=>!r.active)
 const done=active.filter(r=>r.done).length
 const subset=active.filter(r=>!owner||(r.record?.owner||'Tríade')===owner)
 const views={'Todos':()=>true,'Sem data':r=>!r.record?.date,'Em aberto':r=>!r.done,'Comprovar':r=>r.record?.status==='Aguardando comprovação','Concluídos':r=>r.done}
 const visible=subset.filter(views[filter])
 useEffect(()=>{if(edit)document.querySelector('.rd03 .gcForm')?.scrollIntoView({block:'center'})},[edit])
 function card({title,period,description,record:x,month,m,hint,done,late,active:inside}){
   const event=d.events.find(e=>e.id===x?.event),list=d.lists.find(l=>l.id===x?.list)
   const editing=edit?.title===title
   return <div role="group" aria-label={title} className="rdCard" key={title}>
     <div className="rdTop"><div className="rdMonth">{monthNames[+m-1]} {month?.slice(0,4)}</div>
     <span className={'rdBadge '+(done?'rdDone':late||hint==='Planejar neste mês'||hint==='Revisar período'?'rdAttention':'')}>{done&&<CheckCircle2/>}{hint}</span></div>
     <h3>{title}</h3><strong>{period}</strong><p>{description}</p>
     {m==='08'&&inside&&b.end.slice(0,7)===month&&<p className="rdAttention rdNote">A gestão termina em {when(b.end)}. Combine com a próxima Tríade quem organizará a homenagem.</p>}
     {(inside||x)&&<div className="rdMeta">
       <span><CalendarDays/>{x?.date?when(x.date):'Data a definir'}</span>
       <span><Users/>{x?.owner||'Tríade'}</span>
       {!done&&<span><FileCheck2/>{x?.status||'Não planejado'}</span>}
     </div>}
     {event&&<p>Evento · {event.name} ({when(event.date)})</p>}
     {list&&<p>Chamada · {list.name} ({when(list.date)})</p>}
     {x?.notes&&<details><summary>Resultados e comprovação</summary><p style={{whiteSpace:'pre-wrap'}}>{x.notes}</p></details>}
     {editing?editor:(inside||x)&&<button className="rdEdit" disabled={!!edit} onClick={()=>open(x||{kind:'Dia obrigatório',title})}>{x?'Editar atividade':'Planejar atividade'}<ChevronRight/></button>}
   </div>
 }
 return <section className="rd03">
  <div className="rdHead"><div><small>GESTÃO {d.term}</small><h2>Dias obrigatórios</h2><span>{when(b.start)} a {when(b.end)}</span></div>
  <div className="rdMeter"><b>{done} de {active.length} concluídos</b><progress aria-label="Dias concluídos" max={active.length||1} value={done}/></div></div>
  <div className="rdTools"><div>{Object.entries(views).map(([name,test])=><button key={name} disabled={!!edit} aria-pressed={filter===name} onClick={()=>setFilter(name)}>{name} · {subset.filter(test).length}</button>)}</div>
  <select aria-label="Filtrar por responsável" disabled={!!edit} value={owner} onChange={e=>setOwner(e.target.value)}><option value="">Todos os responsáveis</option>{['Tríade',...offices].map(o=><option key={o}>{o}</option>)}</select></div>
  {visible.map(card)}
  {!visible.length&&<p role="status">{active.length?'Nenhuma atividade com esses filtros.':'Nenhum dia obrigatório previsto neste período.'}</p>}
  {!!outside.length&&<details className="rdOther"><summary>Fora desta gestão · {outside.length}</summary>{outside.map(card)}</details>}
  <details className="rdOther"><summary>Orientações e lembretes</summary><p>Avise os membros. As justificativas de ausência dependem do Conselho Consultivo.</p>
  <p>Aparelhos inscritos recebem avisos 30, 15, 7 e 1 dia antes e no próprio dia. Sem data, a referência é o início do mês ou da gestão, o que vier depois.</p>
  <button onClick={()=>go(12)}><Bell/>Configurar avisos</button>
  <a href="https://www.gcemg.org.br/wp-content/uploads/2026/01/Vade-Mecum-DeMolay.pdf#page=93" target="_blank" rel="noreferrer">Regulamento Geral · arts. 216 a 224</a></details>
 </section>
}
