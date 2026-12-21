import {officeOverview,socialOverview} from "./offices.js"
import {today,income,br,when} from './core.js'
export const offices=['Mestre Conselheiro','Primeiro Conselheiro','Segundo Conselheiro']
export const days=[
 ['03','Dia Devocional','Próximo a 18 de março','Participar de cerimônia religiosa ou visitar um templo.'],
 ['03','Memória a Jacques DeMolay','Próximo a 18 de março','Homenagear Jacques DeMolay e sua história.'],
 ['05','Dia das Mães','Perto da segunda semana de maio','Convidar e homenagear as mães em reunião especial.'],
 ['08','Dia dos Pais','Perto da segunda semana de agosto','Convidar e homenagear os pais em reunião especial.'],
 ['09','Dia do Patriota','Setembro','Relembrar acontecimentos patrióticos em reunião especial.'],
 ['10','Dia Educacional','Outubro','Valorizar a educação e a escola pública.'],
 ['11','Dia do Meu Governo','Novembro','Organizar uma atividade sobre o governo do País.'],
 ['11','Memória a Frank S. Land','Próximo a 8 de novembro','Homenagear o fundador e arrecadar fundos para uma entidade maçônica de caridade.'],
 ['12','Dia DeMolay de Conforto','Próximo ao Natal','Visitar uma entidade de assistência a crianças, idosos ou pessoas com deficiência.']]
export function bounds(term){
 if(term==='2027/1')return ['2026-12-12','2027-08-07']
 const year=/^\d{4}/.exec(term)?.[0]||today().slice(0,4)
 return term.endsWith('/2')?[year+'-07-01',year+'-12-31']:[year+'-01-01',year+'-06-30']
}
export function months(a,b){
 const out=[]
 for(let m=a.slice(0,7);m<=b.slice(0,7)&&out.length<24;){
 out.push(m);const t=new Date(m+'-01T12:00Z');t.setUTCMonth(t.getUTCMonth()+1);m=t.toISOString().slice(0,7)}
 return out
}
export const rate=arr=>arr.length?Math.round(1000*arr.filter(x=>x==='Presente').length/arr.length)/10:null
export const pct=v=>v==null?'—':v.toLocaleString('pt-BR')+'%'
export function summary(d,board,a,b,now=today()){
 const inRange=s=>s>=a&&s<=b,dated=x=>inRange(x.date)
 const calls=d.lists.filter(x=>dated(x)&&x.date<=now&&(!x.term||x.term===d.term)&&Object.keys(x.marks||{}).length).sort((x,y)=>y.date.localeCompare(x.date))
 const all=calls.flatMap(x=>Object.values(x.marks))
 const people=d.members.map(m=>{
 const marks=calls.map(x=>x.marks[m.id]).filter(Boolean)
 const streak=marks.findIndex(x=>x!=='Ausente')
 return {...m,marks,streak:streak<0?marks.length:streak}})
 const alerts=people.filter(m=>m.status==='Ativo'&&m.streak>=2).sort((a,b)=>b.streak-a.streak)
 const money=d.money.filter(dated),events=d.events.filter(dated).sort((x,y)=>x.date.localeCompare(y.date))
 const signed=money.map(income),sum=arr=>arr.reduce((s,v)=>s+v,0)
 const items=board.items.filter(x=>dated(x)||(!x.date&&a===board.start&&b===board.end))
 const campaigns=items.filter(x=>x.kind==='Filantropia'&&x.status==='Concluído')
 const timeline=months(a,b).map(m=>[m,rate(calls.filter(x=>x.date.startsWith(m)).flatMap(x=>Object.values(x.marks)))])
 const required=days.map(([month,title,period])=>{
 const rec=board.items.find(x=>x.kind==='Dia obrigatório'&&x.title===title)
 return {month,title,period,...rec}}).filter(x=>x.date?dated(x):timeline.some(([m])=>m.endsWith('-'+x.month)))
 const stats=[['Frequência',pct(rate(all))],['Chamadas com registros',calls.length],['Membros ativos hoje',people.filter(x=>x.status==='Ativo').length],['Eventos na agenda',events.length],['Iniciações',people.filter(x=>inRange(x.joined)).length],['Elevações',people.filter(x=>inRange(x.elevated)).length],['Entradas',br(sum(signed.filter(n=>n>0))/100)],['Saídas',br(-sum(signed.filter(n=>n<0))/100||0)],['Resultado do período',br(sum(signed)/100)],['Mensalidades pendentes',money.filter(x=>x.type==='Mensalidade'&&x.paid==='Pendente').length],['Filantropias concluídas',campaigns.length],['Beneficiados informados',sum(campaigns.map(x=>Number(x.people||0)))],['Dias cumpridos',required.filter(x=>x.status==='Concluído').length+' de '+required.length]]
 const tab=(name,cols,rows,widths)=>({name,cols,rows,widths,formats:{}})
 const office=officeOverview(d,a,b),social=socialOverview(items.filter(x=>x.kind==='Filantropia'))
 stats.push(...office.rows,...social.rows.slice(3))
 const tabs=[tab('Resumo',['Indicador','Resultado'],stats,[55,45]),
 tab('Evolução',['Mês','Frequência'],timeline.map(([m,v])=>[when(m),pct(v)]),[50,50]),
 tab('Frequência',['Membro','Grau atual','Presente','Ausente','Justificada','Frequência'],people.map(m=>[m.name,m.grade,...['Presente','Ausente','Justificada'].map(v=>m.marks.filter(x=>x===v).length),pct(rate(m.marks))]),[34,18,12,12,13,15]),
 tab('Agenda',['Data','Evento','Local'],events.map(x=>[when(x.date),x.name,x.place]),[18,55,27]),
 tab('Financeiro',['Data','Tipo','Descrição','Situação','Valor'],money.map(x=>[when(x.date),x.type,x.name,x.paid,br(Number(x.value))]),[16,20,30,16,18]),
 tab('Dias obrigatórios',['Dia','Período','Responsável','Situação'],required.map(x=>[x.title,x.period,x.owner,x.status||'Não planejado']),[30,30,20,20]),
 tab('Plano e legado',['Tipo','Atividade','Responsável','Data','Situação','Registro'],items.map(x=>[x.kind,x.title,x.owner,x.date?when(x.date):'',x.status,x.notes]),[16,24,17,14,15,30]),
 tab('Secretaria',['Indicador','Resultado'],office.rows,[65,35]),
 social.tab,
 social.impact]
 return {stats,alerts,people,timeline,events,calls,required,report:{title:'Painel da Gestão',subtitle:d.term+'   |   '+when(a)+' a '+when(b),tabs}}
}

export function agenda(board,now=today()){
 const rows=board.items.filter(x=>x.status!=='Concluído')
 const list=rows.map(x=>({...x,gap:(Date.parse(x.date)-Date.parse(now))/86400000}))
 for(const month of months(board.start,board.end)){
  for(const [m,title,period] of days){
   if(!month.endsWith('-'+m)||board.items.some(x=>x.kind==='Dia obrigatório'&&x.title===title))continue
   const date=[board.start,month+'-01'].sort()[1]
   if(month<now.slice(0,7))continue
   list.push({id:title,title,kind:'Dia obrigatório',date,period,owner:'Tríade',gap:(Date.parse(date)-Date.parse(now))/86400000})
  }
 }
 return list.sort((a,b)=>a.gap-b.gap)
}
export const isReminder=x=>[30,15,7,1,0].includes(x.gap)
