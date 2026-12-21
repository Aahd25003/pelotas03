import {ChartNoAxesCombined,ShieldCheck,Bell,Clock3,Target,Files,LayoutDashboard} from 'lucide-react'
import {agenda} from './council.js'
import {when,today} from './core.js'
import {monthly} from './monthly.js'
export const symbols=[LayoutDashboard,ChartNoAxesCombined,ShieldCheck,Target,Files]
export function Desk({d,b,all,jump,go,edit}){
 const now=today(),up=all.events.filter(x=>x.date>=now&&!['Cancelado','Realizado'].includes(x.status)).sort((a,b)=>(a.date+(a.time||'99')).localeCompare(b.date+(b.time||'99')))
 const tasks=agenda(b).filter(x=>x.gap<=30).slice(0,5)
 const issues=monthly(d,now.slice(0,7))
 return <>
 <div className="gcGrid">
 <section><div className="ctHead"><h2>Prioridades</h2><Bell size={19}/></div>
 {tasks.map(x=><button className="ctRow" key={x.id} onClick={()=>{jump(x.kind==='Dia obrigatório'?2:3);edit(x.period?{kind:x.kind,title:x.title}:x)}}><Clock3 size={17}/><span><b>{x.title}</b><small>{x.period||when(x.date)+' · '+x.owner}</small></span><em>{x.period?'Planejar':x.gap<0?'Em atraso':x.gap===0?'Hoje':x.gap+' d'}</em></button>)}
 {!tasks.length&&<p>Sem prazos nos próximos 30 dias.</p>}
 <div className="gcActions">{issues.length>0&&<button onClick={()=>go(16)}>{issues.length} {issues.length===1?"pendência":"pendências"} do mês</button>}{all.alerts.length>0&&<button onClick={()=>jump(1)}>{all.alerts.length} {all.alerts.length===1?"alerta":"alertas"} de faltas</button>}</div></section>
 <section><div className="ctHead"><h2>Próximos encontros</h2><button onClick={()=>go(2)}>Calendário</button></div>{up.slice(0,4).map(x=><div className="ctRow" key={x.id}><strong>{when(x.date).slice(0,5)}</strong><span><b>{x.name}</b><small>{[x.time||'Horário a definir',x.place].filter(Boolean).join(' · ')}</small></span></div>)}{!up.length&&<p>Sem eventos futuros na gestão.</p>}</section>
 </div></>
}
