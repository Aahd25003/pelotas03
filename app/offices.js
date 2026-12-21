import {isMeeting} from './insights.js'
import {when,br} from './core.js'
export const stages=['Planejado','Em andamento','Aguardando comprovação','Concluído']
export const campaignFields=['id','title','date','owner','status','event','list','people','hours','amount','notes','institution','goods','proof']
export const campaignView=x=>Object.fromEntries(campaignFields.map(k=>[k,x[k]??'']))
export function officeOverview(d,start,end){
 const inside=x=>x.date>=start&&x.date<=end
 const meetings=d.events.filter(e=>inside(e)&&e.status==='Realizado'&&(isMeeting(e)||d.sessions?.some(s=>s.id===e.id)))
 const pending=meetings.filter(e=>!d.sessions?.find(s=>s.id===e.id)?.minutes)
 const docs=(d.docs||[]).filter(x=>inside(x)&&(!x.term||x.term===d.term)&&x.level!=='Administrador')
 return {pending,meetings,docs,rows:[['Documentos registrados',docs.length],['Atas registradas',docs.filter(x=>x.kind==='Ata').length],['Informativos',docs.filter(x=>x.kind==='Informativo').length],['Reuniões realizadas',meetings.length],['Reuniões sem ata vinculada',pending.length]]}
}
export function socialOverview(items){
 const done=items.filter(x=>x.status==='Concluído')
 const sum=k=>done.reduce((n,x)=>n+Math.round(100*(Number(x[k])||0)),0)/100
 const rows=[['Ações em aberto',items.length-done.length],['Ações concluídas',done.length],['Beneficiados informados',sum('people')],['Horas voluntárias',sum('hours')],['Arrecadação informada',br(sum('amount'))]]
 const impact={name:'Impacto social',cols:['Campanha','Beneficiados','Horas','Arrecadação','Resultados'],widths:[26,16,12,18,30],formats:{},rows:done.map(x=>[x.title,x.people,x.hours,br(+x.amount||0),x.notes])}
 return {rows,impact,tab:{name:'Hospitalaria',cols:['Data','Campanha','Instituição','Responsável','Situação','Doações'],widths:[15,21,18,17,16,13],formats:{},rows:items.map(x=>[when(x.date),x.title,x.institution||'—',x.owner,x.status,x.goods||'—'])}}
}
