import {today} from './core.js';
export const categories=['Local a confirmar','Ata pendente','Despesa sem comprovante'];
export const actions=['Confirmar o local','Vincular a ata','Solicitar o comprovante'];
export function pendingPlace(e){
 const place=String(e.place||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
 return e.placeState==='Provisório'||!/[a-z0-9]/.test(place)||/\b(a definir|a confirmar|indefinido|pendente|nao confirmado|a combinar|sem local|a decidir|em definicao|tbd)\b/.test(place)
}
export function monthly(d,month,day=today(),now=Date.now()){
 const result=[];
 const add=(kind,x)=>result.push({kind,id:x.id,date:x.date,name:x.name});
 for(const e of d.events){
  if(!e.date?.startsWith(month+'-')||e.status==='Cancelado')continue;
  if(e.status==='Realizado'){
    if(!d.sessions?.find(s=>s.id===e.id)?.minutes)add(1,e);
  }else if((e.date>day||e.date===day&&(!e.time||Date.parse(day+'T'+e.time.slice(0,5)+':00-03:00')>=now))&&pendingPlace(e))add(0,e);
 }
 for(const x of d.money)if(x.type==='Despesa'&&x.date?.startsWith(month+'-')&&!x.proof&&!x.hasReceipt)add(2,x);
 const urgent=x=>x.kind===0&&Date.parse(x.date)-Date.parse(day)<=7*86400000;
 return result.sort((a,b)=>Number(urgent(b))-Number(urgent(a))||a.date.localeCompare(b.date)||a.kind-b.kind);
}
export function digest(items,day=today()){
 return categories.map((type,kind)=>{
   const rows=items.filter(x=>x.kind===kind);
   return {kind,type,total:rows.length,first:rows[0]?.date,urgent:kind===0&&rows.some(x=>Date.parse(x.date)-Date.parse(day)<=7*86400000)}
 }).filter(x=>x.total)
}
export function safeOrder(groups,output){
 const ids=JSON.parse(output);
 if(!Array.isArray(ids)||ids.length!==groups.length||groups.some(x=>!ids.includes(x.kind)))throw Error('format');
 return groups.some(x=>x.urgent)?[0,...ids.filter(x=>x!==0)]:ids
}
export const feeMonths=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
export function makePin(v,day=today()){
 const until=String(v.until||'');
 if(!/^\d{4}-\d\d-\d\d$/.test(until)||until<day||!Number.isFinite(Date.parse(until))||!new Date(until).toISOString().startsWith(until))throw Error('Escolhe uma data válida a partir de hoje.');
 if(!['fees','agenda','notices','none'].includes(v.target))throw Error('Escolhe o destino.');
 if(v.target==='fees'){
   const month=feeMonths.includes(v.month)?v.month:'';
   return {until,target:'fees',month,text:(month?'Mensalidade de '+month:'Mensalidades')+' · Confira em Minhas mensalidades.'};
 }
 const text=typeof v.text==='string'?v.text.trim():'';
 if(!text||text.length>200)throw Error('Escreve até 200 caracteres.');
 return {until,target:v.target,text};
}
