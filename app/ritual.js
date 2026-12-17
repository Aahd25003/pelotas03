export const seats=['Mestre Conselheiro','Primeiro Conselheiro','Segundo Conselheiro','Primeiro Diácono','Segundo Diácono','Primeiro Mordomo','Segundo Mordomo','Mestre de Cerimônias','Capelão','Orador','Sentinela','Hospitaleiro','Tesoureiro','Escrivão (Secretário no Regimento)','Porta-Estandarte','Mestre de Harmonia',...['Primeiro','Segundo','Terceiro','Quarto','Quinto','Sexto','Sétimo'].map(n=>n+' Preceptor')];
export const sameDetails=e=>Object.fromEntries(['name','date','time','place','type'].map(k=>[k,e[k]||'']));
export function applyMeeting(d,id,v,r,today){
 const check=(ok,msg)=>{if(!ok)throw Error(msg)};
 const prev=d.sessions.find(s=>s.id===id);
 let event=d.events.find(e=>e.id===id);
 check(r.call&&(!id||event),'Reunião indisponível ou sem permissão.');
 const fields=sameDetails(v);
 for(const k of Object.keys(fields)){
  check(typeof fields[k]==='string'&&fields[k].length<=500,'Confira os campos da reunião.');
  fields[k]=fields[k].trim()
 }
 const {date,time,name}=fields;
 check(name&&/^\d{4}-\d\d-\d\d$/.test(date)&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().startsWith(date)&&(!time||/^([01]\d|2[0-3]):[0-5]\d$/.test(time)),'Confira nome, data e horário.');
 check(['Pré-agendado','Confirmado','Realizado'].includes(v.status)&&!(v.status==='Realizado'&&date>today),'Confira a situação e a data da reunião.');
 const details={...fields,status:v.status,placeState:r.manage?(v.placeState==="Provisório"?"Provisório":"Confirmado"):(event?.placeState||"Confirmado")};
 if(!r.manage)check(event&&Object.keys(fields).every(k=>fields[k]===(event[k]||'').trim())&&(event.status===v.status||v.status==='Realizado'||(!event.status&&v.status==='Pré-agendado')),'Somente a diretoria pode alterar a agenda.');
 check(!d.events.some(e=>e.id!==id&&e.date===date&&(e.time||'')===time&&e.name.trim().toLowerCase()===name.toLowerCase()),'Já existe esse encontro. Abra a ficha pelo calendário.');
 const record={id:id||crypto.randomUUID()};
 const member=(x,prior)=>{check(!x||d.members.some(m=>m.id===x&&(m.status==='Ativo'||x===prior)),'Confira os membros da escala.');return x||''};
 record.leader=member(v.leader,prev?.leader);
 for(const k of ['planned','actual'])record[k]=seats.map((_,i)=>member(v[k]?.[i],prev?.[k]?.[i]));
 for(const k of ['bulletin','minutes']){
  const old=prev?.[k],doc=d.docs.find(x=>x.id===v[k]);
  const readable=x=>x&&(r.admin||x.level==='Todos'||(r.secretary&&x.level==='Secretaria'));
  if(old&&!readable(d.docs.find(x=>x.id===old))){record[k]=old;continue}
  check(!v[k]||(readable(doc)&&(!doc.kind||doc.kind==='Documento'||doc.kind===(k==='minutes'?'Ata':'Informativo'))),'Documento restrito ou inexistente.');
  record[k]=v[k]||'';
 }
 check(!record.minutes||record.minutes!==record.bulletin,'Use documentos diferentes para a ata e o informativo.');
 record.list=v.list||'';
 if(record.list==='new'){
  check(!d.lists.some(l=>l.date===date&&l.name===name),'Vincule a chamada existente.');
  record.list=crypto.randomUUID();d.lists.push({...fields,id:record.list,marks:{}})
 }
 if(record.list){
  const list=d.lists.find(l=>l.id===record.list);
  check(list&&(prev?.list===list.id||list.date===date)&&!d.sessions.some(s=>s.id!==id&&s.list===list.id),'Escolha uma chamada disponível da mesma data.');
  Object.assign(list,fields)
 }
 if(event)Object.assign(event,details);else d.events.push({id:record.id,...details});
 if(prev)Object.assign(prev,record);else d.sessions.push(record);
 return d
}
export function syncMeetings(d){
 for(const s of d.sessions||[]){
  const event=d.events.find(e=>e.id===s.id),list=d.lists.find(l=>l.id===s.list);
  if(!event||s.list&&!list)throw Error('Desvincule a ficha de reunião antes de excluir o registro.');
  if(event.status==='Realizado'&&event.date>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date()))throw Error('A reunião ainda não ocorreu.');
  if(list)Object.assign(list,sameDetails(event))
 }
}
