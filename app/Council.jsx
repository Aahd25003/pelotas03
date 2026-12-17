import {useState,useEffect} from 'react'
import {today,when,br} from './core.js'
import {days,summary,months,rate,pct,offices} from './council.js'
import {Exports} from './archive.jsx'
import {wordFile} from './documents.js'
import './council.css'
const tabs=['Resumo','Frequência','Dias obrigatórios','Planejamento','Filantropias','Relatórios']
const kinds=['Meta','Tarefa','Escola de Iniciáticos','Acompanhamento','Ideia','Transição','Filantropia','Dia obrigatório']
const statuses=['Planejado','Em andamento','Aguardando comprovação','Concluído']
const fields=e=>Object.fromEntries(new FormData(e.currentTarget))
async function request(body){
 const res=await fetch('/api?council=1',{cache:'no-store',...(body?{method:'POST',headers:{'Content-Type':'application/json','x-capitulo':'03'},body:JSON.stringify(body)}:{})})
 const data=await res.json()
 if(!res.ok)throw Error(data.error||'Falha ao abrir o painel.')
 return data
}
function Bars({rows}){
 return <div>{rows.map(([name,v],i)=><div className="gcBar" key={i}><span>{name}</span><meter aria-label={name} value={v||0} min="0" max="100"/><b>{pct(v)}</b></div>)}</div>
}
function Editor({rec,d,save,close,busy}){
 const [kind,K]=useState(rec.kind),day=kind==='Dia obrigatório',social=kind==='Filantropia'
 return <form className="gcForm" onSubmit={e=>{e.preventDefault();let v=fields(e);save({...v,id:rec.id||crypto.randomUUID(),kind,title:day?rec.title:v.title.trim()})}}>
 <h2>{day?rec.title:rec.id?'Editar registro':'Novo registro'}</h2>
 {!day&&!social&&<label>Categoria<select value={kind} onChange={e=>K(e.target.value)}>{kinds.slice(0,6).map(k=><option key={k}>{k}</option>)}</select></label>}
 {!day&&<label>Nome<input required maxLength={120} name="title" defaultValue={rec.title}/></label>}
 <label>Responsável<select name="owner" defaultValue={rec.owner}><option>Tríade</option>{offices.map(o=><option key={o}>{o}</option>)}</select></label>
 <label>Data ou prazo<input type="date" required name="date" defaultValue={rec.date||today()}/></label>
 <label>Situação<select name="status" defaultValue={rec.status}>{statuses.map(x=><option key={x}>{x}</option>)}</select></label>
 {kind==='Meta'&&<label>Progresso (%)<input type="number" min="0" max="100" name="progress" defaultValue={rec.progress||0}/></label>}
 {social&&[['people','Pessoas beneficiadas'],['hours','Horas voluntárias'],['amount','Arrecadação (R$)']].map(([k,t])=><label key={k}>{t}<input type="number" min="0" step={k==='people'?1:0.01} name={k} defaultValue={rec[k]}/></label>)}
 {[['event','Evento',d.events],['list','Chamada',d.lists]].map(([k,t,arr])=><label key={k}>{t}<select name={k} defaultValue={rec[k]}><option value="">Sem vínculo</option>{arr.map(x=><option key={x.id} value={x.id}>{when(x.date)} · {x.name}</option>)}</select></label>)}
 <label className="gcWide">Resultados, próximos passos e links de comprovação<textarea name="notes" rows={3} maxLength={2400} defaultValue={rec.notes}/></label>
 <div className="gcActions"><button disabled={busy} className="primary">Salvar</button><button type="button" onClick={close}>Cancelar</button></div>
 </form>
}
export function Council({d,go}){
 const [state,S]=useState(null),[err,E]=useState(''),[busy,B]=useState(false),[tab,T]=useState(0),[edit,F]=useState(null),[month,M]=useState(''),[focus,H]=useState(''),[kind,K]=useState(''),[owner,O]=useState(''),[grade,G]=useState(''),[cohort,C]=useState(''),[previous,P]=useState(null)
 useEffect(()=>{request().then(x=>{if(x.term!==d.term)throw Error('Atualize a gestão.');S(x)}).catch(e=>E(e.message))},[d.term])
 if(!state)return <section>{err||'Carregando a gestão…'}</section>
 const b=state.board,now=today(),range=months(b.start,b.end),all=summary(d,b,b.start,b.end)
 const from=month?([b.start,month+'-01'].sort()[1]):b.start,to=month?[b.end,new Date(Date.UTC(+month.slice(0,4),+month.slice(5),0)).toISOString().slice(0,10)].sort()[0]:b.end
 const s=month?summary(d,b,from,to):all
 const report={...s.report,tabs:focus?s.report.tabs.filter(t=>t.name===focus):s.report.tabs}
 const name='Pelotas03-'+d.term.replace('/','-')+'-'+(month||'gestao')+'-'+(focus||'geral')
 async function persist(board){
 B(true);E('')
 try{S(await request({...state,board}));F(null);M('')}catch(e){E(e.message)}finally{B(false)}
 }
 function save(x){
 if(x.date<b.start||x.date>b.end)return E('Escolha uma data dentro da gestão.')
 if(!x.title)return E('Informe um nome.')
 if(x.status==='Concluído'&&x.date>now)return E('A data de conclusão não pode ser futura.')
 if(x.kind==='Meta'&&x.status==='Concluído')x.progress='100'
 persist({...b,items:[x,...b.items.filter(y=>y.id!==x.id)]})
 }
 function jump(n){T(n);F(null);E('');H('')}
 const active=d.members.filter(m=>m.status==='Ativo')
 const progress=Math.min(100,Math.max(0,Math.floor(100*(Date.parse(now)-Date.parse(b.start))/Math.max(86400000,Date.parse(b.end)-Date.parse(b.start)))))
 const due=b.items.filter(x=>x.kind!=='Dia obrigatório'&&x.status!=='Concluído').sort((x,y)=>x.date.localeCompare(y.date))
 const visible=b.items.filter(x=>tab===4?x.kind==='Filantropia':!['Dia obrigatório','Filantropia'].includes(x.kind)&&(!kind||kind===x.kind)&&(!owner||x.owner===owner))
 const people=all.people.filter(x=>(!grade||grade===x.grade)&&(!cohort||cohort===x.cohort))
 const trend=all.timeline.map(([m])=>[when(m),rate(all.calls.filter(l=>l.date.startsWith(m)).flatMap(l=>people.map(p=>l.marks[p.id]).filter(Boolean)))])
 const contact=(x)=><button onClick={()=>{jump(3);F({kind:'Acompanhamento',title:'Contato · '+x.name})}}>Acompanhar</button>
 const editor=edit&&<Editor key={edit.id||edit.title||edit.kind} rec={edit} d={d} save={save} busy={busy} close={()=>F(null)}/>
 async function word(){
 try{const r=await fetch('/logo.jpeg');if(!r.ok)throw Error()
 const text=[report.subtitle,...report.tabs.flatMap(t=>['',t.name,t.cols.join('  ·  '),...t.rows.map(row=>row.join('  ·  '))])].join('\n')
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([wordFile({kind:'Relatório',title:report.title,term:d.term,text},new Uint8Array(await r.arrayBuffer()))]));a.download=name+'.docx';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}catch{E('Não foi possível gerar o Word.')}
 }
 return <div className="gc03">
 <div className="gcHero"><div><small>CAPÍTULO PELOTAS Nº 03　 /　 TRÍADE</small><h2>Gestão {d.term}</h2><span>{when(b.start)} — {when(b.end)}</span></div><div><strong>{progress}% do período</strong><progress value={progress} max="100"/><span>{Math.max(0,(Date.parse(b.end)-Date.parse(now))/86400000)} dias restantes</span></div></div>
 <div className="gcNav">{tabs.map((t,i)=><button key={t} aria-pressed={tab===i} onClick={()=>jump(i)}>{t}</button>)}</div>
 {err&&<p role="alert">{err}</p>}
 {tab===0&&<>
 <div className="gcStats">{[0,2,1,12].map(i=><section key={i}><small>{all.stats[i][0]}</small><strong>{all.stats[i][1]}</strong></section>)}</div>
 <div className="gcGrid"><section><h2>Frequência por mês</h2><Bars rows={all.timeline.map(([m,v])=>[when(m),v])}/><small>— indica que ainda não há chamada preenchida.</small></section>
 <section><h2>Próximos passos</h2>{due.slice(0,4).map(x=><p key={x.id}>{x.date<now?'Em atraso · ':''}{when(x.date)} · {x.title}</p>)}
 {all.required.filter(x=>x.status!=='Concluído').map(x=><p key={x.title}><b>{x.title}</b> · {x.date?when(x.date):x.period}</p>)}
 {all.required.filter(x=>x.date&&x.status!=='Concluído'&&(Date.parse(x.date)-Date.parse(now))<=30*86400000).map(x=><p key={x.title}>⚑ {x.title} · {x.date<now?'Em atraso':Math.round((Date.parse(x.date)-Date.parse(now))/86400000)+' dias restantes'}</p>)}
 <div className="gcActions"><button onClick={()=>jump(1)}>{all.alerts.length} com faltas seguidas</button><button onClick={()=>go(16)}>Pendências mensais</button></div></section>
 <section><h2>Agenda da gestão</h2>{all.events.filter(x=>x.date>=now).slice(0,5).map(x=><p key={x.id}>{when(x.date)} · {x.name}</p>)}<button onClick={()=>go(2)}>Abrir calendário</button></section>
 <section><h2>Tríade</h2>{offices.map(o=><p key={o}><b>{o}</b><br/>{active.find(m=>m.position===o)?.name||'Cargo vago'}</p>)}<button onClick={()=>jump(5)}>Baixar relatório</button></section></div>
 <section><details><summary>Ajustar datas da gestão</summary><form className="gcForm" onSubmit={e=>{e.preventDefault();persist({...b,...fields(e)})}}><label>Posse<input required type="date" name="start" defaultValue={b.start}/></label><label>Encerramento<input required type="date" name="end" defaultValue={b.end}/></label><button disabled={busy}>Salvar período</button></form></details></section></>}
 {tab===1&&<>
 <section><h2>Acompanhamento da gestão</h2><p>Duas ou mais faltas consecutivas sem justificativa entre as últimas marcações. Nenhuma penalidade automática.</p>
 {!all.alerts.length&&<small>Nenhum alerta no período.</small>}{all.alerts.map(x=><div className="gcLine" key={x.id}><b>{x.name} · {x.streak} faltas</b>{contact(x)}</div>)}</section>
 <section><div className="gcActions"><label>Grau<select value={grade} onChange={e=>G(e.target.value)}><option value="">Todos</option><option>Iniciático</option><option>DeMolay</option></select></label>
 <label>Turma<select value={cohort} onChange={e=>C(e.target.value)}><option value="">Todas</option>{[...new Set(active.map(x=>x.cohort))].map(x=><option key={x}>{x}</option>)}</select></label></div><p>Presenças divididas pelo total de marcações, incluindo justificadas. Chamadas futuras ficam de fora.</p>
 <h2>Por mês</h2><Bars rows={trend}/><h2>Por reunião</h2><Bars rows={all.calls.map(l=>[when(l.date)+' · '+l.name,rate(people.map(m=>l.marks[m.id]).filter(Boolean))])}/>
 <h2>Por membro</h2><Bars rows={people.map(p=>[p.name,pctValue(p)])}/></section></>}
 {tab===2&&<section><h2>Dias obrigatórios</h2><p>Comunique a todos os membros. Justificativas de ausência dependem do Conselho Consultivo. Confirme a divisão do Dia dos Pais com a próxima gestão.</p>
 <a href="https://www.gcemg.org.br/wp-content/uploads/2026/01/Vade-Mecum-DeMolay.pdf#page=93" target="_blank" rel="noreferrer">Regulamento Geral · arts. 216 a 224</a>
 {days.slice().sort((x,y)=>((+x[0]-Number(b.start.slice(5,7))+12)%12)-((+y[0]-Number(b.start.slice(5,7))+12)%12)).map(([m,t,p,desc])=>{
 const x=b.items.find(y=>y.kind==='Dia obrigatório'&&y.title===t)
 const gap=x?(Date.parse(x.date)-Date.parse(now))/86400000:null
 return <div className="gcItem" key={t}><div className="gcLine"><b>{t}</b><span>{x?.status|| (range.some(k=>k.endsWith('-'+m))?'Não planejado':'Fora do período')}</span></div><small>{p}</small><p>{desc}</p>
 {x&&<p>{when(x.date)} · {x.owner} {gap<=30&&x.status!=='Concluído'?(gap<0?' · Prazo ultrapassado':' · Faltam '+gap+' dias'):''}<br/>{x.notes}</p>}
 {edit?.title===t?editor:<button onClick={()=>F(x||{kind:'Dia obrigatório',title:t})}>{x?'Editar atividade':'Planejar'}</button>}</div>})}</section>}
 {(tab===3||tab===4)&&<section><div className="gcLine"><h2>{tab===4?'Impacto social':'Caderno da Tríade'}</h2><button className="primary" onClick={()=>F({kind:tab===4?'Filantropia':kind||'Meta'})}>{tab===4?'Nova campanha':'Novo registro'}</button></div>
 {tab===3?<div className="gcActions"><select aria-label="Filtrar categoria" value={kind} onChange={e=>K(e.target.value)}><option value="">Todas as categorias</option>{kinds.slice(0,6).map(x=><option key={x}>{x}</option>)}</select><select aria-label="Filtrar responsável" value={owner} onChange={e=>O(e.target.value)}><option value="">Todos os responsáveis</option>{['Tríade',...offices].map(x=><option key={x}>{x}</option>)}</select></div>:<p>{all.stats[10][1]} ações concluídas · {all.stats[11][1]} beneficiados informados</p>}
 {editor}{!visible.length&&!edit&&<p>Nenhum registro nesta seleção.</p>}
 {visible.map(x=><div className="gcItem" key={x.id}><small>{x.kind} · {when(x.date)} · {x.owner}</small><div className="gcLine"><b>{x.title}</b><span>{x.status}</span></div>
 {x.kind==='Meta'&&<progress max="100" value={+x.progress||0}/>}
 {tab===4&&<p>{x.people||0} beneficiados · {x.hours||0} h · {br(+x.amount||0)}</p>}
 <p>{x.notes}</p><div className="gcActions"><button onClick={()=>{F(x);window.scrollTo(0,0)}}>Editar</button><button disabled={busy} onClick={()=>{if(confirm('Excluir este registro do painel?'))persist({...b,items:b.items.filter(y=>y.id!==x.id)})}}>Excluir</button></div></div>)}</section>}
 {tab===5&&<section><h2>Central de relatórios</h2><p>Os arquivos incluem dados internos. A transição oficial preserva a gestão encerrada. Registros pessoais de acompanhamento ficam fora do relatório histórico.</p><div className="gcActions"><label>Período<select value={month} onChange={e=>M(e.target.value)}><option value="">Gestão inteira</option>{range.map(x=><option key={x} value={x}>{when(x)}</option>)}</select></label>
 <label>Conteúdo<select value={focus} onChange={e=>H(e.target.value)}><option value="">Relatório geral</option>{s.report.tabs.map(t=><option key={t.name}>{t.name}</option>)}</select></label></div>
 <p>{report.subtitle}</p><div className="gcActions"><Exports report={report} name={name} label="Relatório da gestão" technical={false}/><button onClick={word}>Word</button></div>
 {state.archives?.length>0&&<details className="gcItem"><summary>Gestões anteriores</summary>{state.archives.map(x=><button key={x.rev} onClick={async()=>{try{const r=await fetch('/api?council=1&previous='+encodeURIComponent(x.rev));if(!r.ok)throw Error();P(await r.json())}catch{E('Histórico indisponível.')}}}>{x.term}</button>)}{previous&&<><p>{previous.subtitle}</p><Exports report={previous} name="Historico-Pelotas03" label="Gestão anterior" technical={false}/></>}</details>}
 {report.tabs.map(t=><details className="gcItem" key={t.name} open={t.name==='Resumo'}><summary>{t.name} · {t.rows.length}</summary><div className="gcScroll"><table><thead><tr>{t.cols.map(c=><th key={c}>{c}</th>)}</tr></thead><tbody>{t.rows.map((row,i)=><tr key={i}>{row.map((v,j)=><td key={j}>{v??'—'}</td>)}</tr>)}</tbody></table></div></details>)}</section>}
 </div>
}
function pctValue(p){return rate(p.marks)}
