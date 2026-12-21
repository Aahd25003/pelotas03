import {anniversary,elapsed} from './trajectory.js'
const medals={25:'Bronze',50:'Prata',75:'Ouro',100:'Diamante'}
const br=d=>d?d.split('-').reverse().join('/'):'Sem data registrada'
import {BookOpen,ShieldCheck,Crown,Check,Star,Gem,Shield,Landmark} from 'lucide-react'
export function Pass03({m,term,children}){
 return <div className="pass03">
  <div className="issuer03"><img src="/brasao.svg" alt=""/><div>Ordem DeMolay<b>Capítulo Pelotas nº 03</b></div></div>
  <div className="holder03">{children}<div><b>{m.name}</b>{m.position&&m.position!=='Sem cargo'?m.position:'Membro do Capítulo'}</div></div>
  <div className="serial03">{[m.grade==='Maçom'?['Loja',m.lodge]:['ID DeMolay',m.demolay],['Vínculo',m.grade],['Situação',m.status]].map(([k,v])=><div key={k}>{k}<b>{v||'—'}</b></div>)}</div>
  <div className="edge03">Identificação interna <span>Gestão {term}</span></div>
 </div>
}
function Medal({n,level}){
 const Icon=({25:Shield,50:Star,75:Crown,100:Gem})[n]
 return <div className={'award03 a'+n+(level>=n?' earned03':'')}>
  <div className="coin03"><Icon size={25} strokeWidth={1.7}/>{level>=n&&<i><Check size={12}/></i>}</div>
  <b>{medals[n]}</b><span>{n}%</span><small>{level>=n?'Conquistada':'Pendente'}</small>
 </div>
}
export function Journey({m,term,history}){
 if(m.grade==="Maçom")return <div className="life03"><h2>Vínculo maçônico</h2><p>{m.lodge}</p></div>
 const senior=m.status==='Sênior'
 const rows=[
  [BookOpen,'Grau Iniciático',br(m.joined),!!m.joined],
  [ShieldCheck,'Grau DeMolay',m.elevated?br(m.elevated):m.grade==='Iniciático'?'Aguardando elevação':'Sem data registrada',!!m.elevated||m.grade==='DeMolay'],
  [Crown,'Sênior · 21 anos',senior?'Etapa alcançada':m.holdSenior?'Em análise':m.birthDate?br(anniversary(m.birthDate)):'Sem previsão disponível',senior],
  [Landmark,'Situação atual',m.status,true]]
 return <>
 <div className="life03">
 <h2>Minha vida DeMolay</h2>
 <div className="duration03">Tempo de Ordem<b>{elapsed(m.joined)}</b></div>
 {rows.map(([Icon,title,value,done])=><div className={'milestone03'+(done?' done03':'')} key={title}><i><Icon size={17}/></i><b>{title}</b><span>{value}</span></div>)}
 {history.length>0&&<details><summary>Histórico capitular</summary>{history.map(h=><p key={h.id}>{br(h.date)} · {h.title}</p>)}</details>}
 </div>
 <div className="collection03">
 <div className="title03"><h2>Insígnias de presença</h2><span>Gestão {term}</span></div>
 <div className="gallery03">{Object.keys(medals).map(n=><Medal key={n} n={n} level={m.level||0}/>)}</div>
 {!!m.pastAwards?.length&&<details><summary>Gestões anteriores</summary>{m.pastAwards.map(a=><p key={a.term}>{a.term} · {medals[a.level]} · {a.level}% ou mais</p>)}</details>}
 </div></>
}
