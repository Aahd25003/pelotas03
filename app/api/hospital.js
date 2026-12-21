import {bounds,offices} from '../council.js'
import {campaignFields,campaignView,stages} from '../offices.js'
import {today} from '../core.js'
const kind='Filantropia'
const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private,no-store'}})
const invalid=()=>reply({error:'Confira os dados da campanha, os vínculos e a data da gestão.'},400)
const conflict=()=>reply({error:'O painel mudou. Reabra a Hospitalaria antes de salvar.'},409)
function valid(x,b,d){
 if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).some(k=>!campaignFields.includes(k)))return false
 if(campaignFields.some(k=>typeof x[k]!=='string'||x[k].length>(k==='notes'?2400:k==='proof'?800:k==='goods'?500:160)))return false
 if(!x.title.trim()||!stages.includes(x.status)||!['Hospitaleiro','Tríade',...offices].includes(x.owner))return false
 if(!/^20\d\d-\d\d-\d\d$/.test(x.date)||!Number.isFinite(Date.parse(x.date))||!new Date(x.date).toISOString().startsWith(x.date)||x.date<b.start||x.date>b.end||(x.status==='Concluído'&&x.date>today()))return false
 if(!/^\d{0,8}$/.test(x.people)||[x.hours,x.amount].some(v=>v&&!/^\d{1,9}(\.\d{1,2})?$/.test(v)))return false
 if(x.proof)try{const url=new URL(x.proof);if(url.protocol!=='https:'||url.username||url.password)return false}catch{return false}
 return (!x.event||d.events.some(e=>e.id===x.event))&&(!x.list||d.lists.some(l=>l.id===x.list))
}
export async function hospital(db,d,r,get,body,rev){
 if(!r.hospital)return reply({error:'Acesso restrito à Hospitalaria.'},403)
 await db.prepare('CREATE TABLE IF NOT EXISTS council03(term TEXT PRIMARY KEY,version INTEGER,data TEXT)').run()
 const row=await db.prepare('SELECT version,data FROM council03 WHERE term=?').bind(d.term).first()
 const [start,end]=bounds(d.term),b=row?JSON.parse(row.data):{start,end,items:[]}
 const version=row?.version||0
 const view=v=>reply({term:d.term,version:v,start:b.start,end:b.end,items:b.items.filter(x=>x.kind===kind).map(campaignView)})
 if(get)return view(version)
 if(!body||body.term!==d.term||body.version!==version)return conflict()
 if(Object.keys(body).some(k=>!['term','version','action','item','id','confirm'].includes(k)))return invalid()
 const id=body.action==='save'?body.item?.id:body.id
 const old=b.items.find(x=>x.kind===kind&&x.id===id)
 if(body.action==='remove'){
   if(!old||body.confirm!=='APAGAR')return invalid()
   b.items=b.items.filter(x=>x!==old)
 }else if(body.action==='save'){
   if((id&&!old)||!valid(body.item,b,d))return invalid()
   const x={...old,...body.item,id:id||crypto.randomUUID(),kind}
   b.items=[x,...b.items.filter(y=>y!==old)]
 }else return invalid()
 const json=JSON.stringify(b)
 if(json.length>200000)return reply({error:'Limite de registros da gestão atingido.'},400)
 const result=await db.prepare('INSERT INTO council03(term,version,data) SELECT ?,?,? WHERE EXISTS(SELECT 1 FROM chapter WHERE id=1 AND rev=?) ON CONFLICT(term) DO UPDATE SET version=excluded.version,data=excluded.data WHERE council03.version=?').bind(d.term,version+1,json,rev,version).run()
 return result.meta.changes?view(version+1):conflict()
}
