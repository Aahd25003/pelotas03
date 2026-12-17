import {today} from './core.js'
export function anniversary(date,months=252){
 const d=new Date(date+'T00:00:00Z'), day=d.getUTCDate()
 d.setUTCMonth(d.getUTCMonth()+months,1)
 d.setUTCDate(Math.min(day,new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate()))
 return d.toISOString().slice(0,10)
}
export function elapsed(date,now=today()){
 if(!date||date>now||!Number.isFinite(Date.parse(date+'T00:00:00Z')))return 'Iniciação sem data confirmada'
 let n=(+now.slice(0,4)-date.slice(0,4))*12+(+now.slice(5,7)-date.slice(5,7))
 if(anniversary(date,n)>now)n--
 const y=Math.floor(n/12),m=n%12
 return [y&&y+(y===1?' ano':' anos'),m&&m+(m===1?' mês':' meses')].filter(Boolean).join(' e ')||'Menos de um mês'
}
export function confirmBirth(m,v,now=today()){
 const date=v.date||''
 if(date&&(!/^\d{4}-\d\d-\d\d$/.test(date)||date>now||date<'1900-01-01'||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date))throw Error('Confira a data de nascimento.')
 m.birthDate=date
 if(date)m.birthday=date.slice(5)
 m.holdSenior=v.hold==='on'
 if(m.autoSenior&&m.status==='Sênior'&&date&&anniversary(date)>now){
   m.status='Ativo'
   delete m.autoSenior
 }
}
export function promote(d,now=today()){
 let changed=false
 for(const m of d.members){
  if(m.status!=='Ativo'||!m.birthDate||m.holdSenior||anniversary(m.birthDate)>now)continue
  m.status='Sênior'
  m.autoSenior=true
  m.position='Sem cargo'
  for(const a of d.access)if(a.member===m.id)a.role='Membro'
  changed=true
 }
 return changed
}
export function award(d,id,now=today()){
 const eligible=d.lists.filter(l=>l.date&&l.date<=now&&(l.term||d.term)===d.term&&l.marks?.[id])
 const pct=eligible.length?100*eligible.filter(l=>l.marks[id]==='Presente').length/eligible.length:0
 return [100,75,50,25].find(t=>pct>=t)||0
}
export function archiveAwards(old,next){
 if(old.term===next.term)return
 for(const l of next.lists)l.term ||= old.term
 for(const m of next.members){
  const level=award(old,m.id)
  if(level)m.pastAwards=[{term:old.term,level},...(m.pastAwards||[]).filter(x=>x.term!==old.term)]
 }
}

export async function dailySenior(db){
 const row=await db.prepare('SELECT rev,data FROM chapter WHERE id=1').first()
 if(!row)return
 const d=JSON.parse(row.data)
 if(!promote(d))return
 const result=await db.batch([
  db.prepare('INSERT INTO revisions SELECT rev,?,?,?,data FROM chapter WHERE id=1 AND rev=?').bind('Sistema',new Date().toISOString(),'Passagem automática para Sênior',row.rev),
  db.prepare('UPDATE chapter SET data=?,rev=rev+1 WHERE id=1 AND rev=?').bind(JSON.stringify(d),row.rev)
 ])
 if(!result[1].meta.changes)throw Error('Atualização simultânea da gestão')
}
