import {anniversary,elapsed} from './trajectory.js'
import {today} from './core.js'
const medals={25:'Bronze',50:'Prata',75:'Ouro',100:'Diamante'}
const br=d=>d?d.split('-').reverse().join('/'):'Sem data registrada'
export function Journey({m,term,edit,run}){
 const senior=m.status==='Sênior'
 return <div className="journey03">
 <h2>Minha vida DeMolay</h2>
 <strong>{elapsed(m.joined)}</strong> · Tempo de Ordem
 <ol>
 <li>Grau Iniciático<small>{br(m.joined)}</small></li>
 <li>Grau DeMolay<small>{m.elevated?br(m.elevated):m.grade==='Iniciático'?'Aguardando elevação':'Sem data registrada'}</small></li>
 <li>Sênior · 21 anos<small>{senior?'Etapa alcançada':m.holdSenior?'Em análise pela Secretaria':m.birthDate?br(anniversary(m.birthDate)):'Sem previsão disponível'}</small></li>
 <li>Situação atual<small>{m.status}</small></li>
 </ol>
 <h3>Insígnias de presença</h3>
 <p>Gestão atual · {term}</p>
 <div className="medals03">{Object.entries(medals).map(([n,title])=>
 <div key={n} data-earned={m.level>=Number(n)}>
 <img src="/brasao.svg" alt=""/><b>{title}</b>{n}%<small>{m.level>=Number(n)?'Conquistada':'Pendente'}</small>
 </div>)}</div>
 {m.pastAwards?.length>0&&<details><summary>Gestões anteriores</summary>{m.pastAwards.map(a=><p key={a.term}>{a.term} · {medals[a.level]} · {a.level}% ou mais</p>)}</details>}
 {edit&&<details key={m.id+m.birthDate+String(m.holdSenior)}><summary>Secretaria · Nascimento e exceções</summary>
 <form className="plain" onSubmit={e=>{e.preventDefault();run('confirmBirth',Object.fromEntries(new FormData(e.currentTarget)),m.id)}}>
 <label>Data de nascimento confirmada<input type="date" name="date" min="1900-01-01" max={today()} defaultValue={m.birthDate||''}/></label>
 <small>Sem data completa, a mudança automática fica suspensa. A confirmação pode alterar o status imediatamente.</small>
 <label><input type="checkbox" name="hold" defaultChecked={m.holdSenior}/> Suspender passagem automática para Sênior</label>
 <button>Salvar confirmação</button></form></details>}
 </div>
}
