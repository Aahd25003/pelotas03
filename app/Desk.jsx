import {useState} from 'react'
import {Users,CalendarDays,ChartNoAxesCombined,ShieldCheck,ArrowUpRight,Sparkles,ChevronRight,Bell,Clock3,CheckCircle2,Target,HeartHandshake,Files,LayoutDashboard} from 'lucide-react'
import {agenda,offices,days} from './council.js'
import {when,today} from './core.js'
import {monthly,categories} from './monthly.js'
export const symbols=[LayoutDashboard,ChartNoAxesCombined,ShieldCheck,Target,HeartHandshake,Files,Sparkles]
export function Trend({rows}){
 const [pick,P]=useState(-1)
 const row=rows[pick]
 return <div className="ctTrend">
 <div className="ctPlot">{rows.map(([m,v],i)=><button type="button" aria-pressed={i===pick} key={m} onClick={()=>P(i)} title={when(m)+' · '+(v==null?'Sem registros':v+'%')}><small>{v==null?'–':Math.round(v)+'%'}</small><i><em style={{height:(v||0)+'%'}}/></i><span>{new Date(m+'-01T12:00').toLocaleDateString('pt-BR',{month:'short'}).replace('.','')}</span></button>)}</div>
 <p>{row?when(row[0])+' · '+(row[1]==null?'Sem registros':row[1]+'% de presença'):'Selecione um mês para ver a taxa. Traços indicam meses sem registros.'}</p></div>
}
export function Desk({d,b,all,jump,go,active,edit}){
 const now=today(),up=all.events.filter(x=>x.date>=now&&x.status!=='Cancelado')
 const tasks=agenda(b).filter(x=>x.gap<=30||x.period).slice(0,5)
 const goals=b.items.filter(x=>x.kind==='Meta'),done=goals.filter(x=>x.status==='Concluído')
 const issues=monthly(d,now.slice(0,7))
 return <>
 <div className="ctTiles">{[[0,ChartNoAxesCombined,1,'Frequência geral'],[2,Users,1,'Membros ativos'],[12,ShieldCheck,2,'Dias obrigatórios'],[1,Target,3,'Metas concluídas']].map(([i,Icon,n,t])=><button key={t} onClick={()=>jump(n)}><span><Icon size={19}/><ArrowUpRight size={15}/></span><strong>{i===1?done.length+' de '+goals.length:all.stats[i][1]}</strong>{t}</button>)}</div>
 <div className="gcGrid">
 <section><div className="ctHead"><h2>Participação</h2><button onClick={()=>jump(1)}>Detalhar <ChevronRight size={14}/></button></div><Trend rows={all.timeline}/></section>
 <section><div className="ctHead"><h2>Prioridades</h2><Bell size={19}/></div>
 {tasks.map(x=><button className="ctRow" key={x.id} onClick={()=>{jump(x.kind==='Dia obrigatório'?2:x.kind==='Filantropia'?4:3);edit(x.period?{kind:x.kind,title:x.title}:x)}}><Clock3 size={17}/><span><b>{x.title}</b><small>{x.period||when(x.date)+' · '+x.owner}</small></span><em>{x.period?'Planejar':x.gap<0?'Atrasado':x.gap===0?'Hoje':x.gap+' d'}</em></button>)}
 {!tasks.length&&<p>Sem prazos nos próximos 30 dias.</p>}
 <div className="gcActions"><button onClick={()=>go(16)}>{issues.length} pendências do mês</button><button onClick={()=>jump(1)}>{all.alerts.length} alertas de faltas</button></div></section>
 <section><div className="ctHead"><h2>Próximos encontros</h2><button onClick={()=>go(2)}>Calendário</button></div>{up.slice(0,4).map(x=><div className="ctRow" key={x.id}><strong>{when(x.date).slice(0,5)}</strong><span><b>{x.name}</b><small>{[x.time||'Horário a definir',x.place].filter(Boolean).join(' · ')}</small></span></div>)}{!up.length&&<p>Sem eventos futuros na gestão.</p>}</section>
 <section><div className="ctHead"><h2>Responsáveis</h2><Users size={19}/></div>{offices.map(o=>{const m=active.find(x=>x.position===o);return <div className="ctRow" key={o}><strong>{o===offices[0]?'MC':o===offices[1]?'1º C':'2º C'}</strong><span><b>{m?.name||'Cargo vago'}</b><small>{o}</small></span><em>{b.items.filter(x=>x.owner===o&&x.status!=='Concluído').length} em aberto</em></div>})}<button onClick={()=>jump(6)}><Sparkles size={16}/> Analisar gestão</button></section>
 </div></>
}
export function Briefing({b,all,jump}){
 const [output,S]=useState(''),[busy,B]=useState(false)
 const items=agenda(b).filter(x=>!x.period)
 const options=['Próximas prioridades','Participação','Metas','Transição']
 const hints=[items.length?'Revise primeiro '+items[0].title+' · '+when(items[0].date):'Defina as datas dos Dias Obrigatórios e os responsáveis.',all.alerts.length?'Confira os '+all.alerts.length+' alertas de faltas e registre os contatos.':all.calls.length?'Sem faltas consecutivas para acompanhar.':'Preencha a primeira chamada antes de avaliar a frequência.',b.items.some(x=>x.kind==='Meta')?'Confira os percentuais e atualize o prazo das metas abertas.':'Cadastre a primeira meta com responsável e prazo.','Revise as pendências, registre recomendações em Transição e exporte o relatório geral.']
 async function ask(topic){
 B(true);S('')
 try{const res=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json','x-capitulo':'03'},body:JSON.stringify({action:'councilBrief',topic})});const data=await res.json();if(!res.ok)throw Error()
 S(data.text?'Análise da IA\n\n'+data.text:'Orientação local\n\n'+hints[topic])}catch{S('Orientação local\n\n'+hints[topic])}finally{B(false)}
 }
 return <section><h2>Assistente da Tríade</h2><p>Escolha um tema. A Groq recebe apenas totais e indicadores da gestão, sem nomes ou anotações pessoais.</p>
 <div className="gcActions">{options.map((o,i)=><button key={o} disabled={busy} onClick={()=>ask(i)}>{o}</button>)}</div>
 <div className="ctOutput" role="status">{busy?'Analisando a gestão…':output||'As recomendações aparecem aqui. Se a IA estiver indisponível, você verá orientações locais.'}</div>
 <div className="gcActions"><button onClick={()=>jump(3)}>Abrir planejamento</button><button onClick={()=>jump(5)}>Ver relatórios</button></div></section>
}
