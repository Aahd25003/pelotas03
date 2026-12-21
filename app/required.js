import {days,months} from './council.js'
export function requiredDays(board,now){
 const range=months(board.start,board.end)
 return days.map(([m,title,period,description])=>{
   const record=board.items.find(x=>x.kind==='Dia obrigatório'&&x.title===title)
   const month=range.find(k=>k.endsWith('-'+m))
   const active=record?.date?record.date>=board.start&&record.date<=board.end:!!month
   const done=record?.status==='Concluído'
   const gap=record?.date?(Date.parse(record.date)-Date.parse(now))/86400000:null
   const late=active&&!done&&record?.status!=='Aguardando comprovação'&&gap!==null&&gap<0
   const hint=!active?'Fora da gestão':done?'Concluído':record?.status==='Aguardando comprovação'?'Registrar comprovação':
     !record?.date?(month<now.slice(0,7)?'Revisar período':month===now.slice(0,7)?'Planejar neste mês':'Sem data'):
     late?'Revisar prazo':gap===0?'Hoje':gap===1?'Amanhã':'Em '+gap+' dias'
   return {title,period,description,record,active,done,late,hint,month:month||record?.date?.slice(0,7),m,
     order:record?.date||month+'-01'}
 }).sort((a,b)=>Number(b.active)-Number(a.active)||Number(a.done)-Number(b.done)||a.order.localeCompare(b.order))
}
