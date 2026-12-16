export function balance(d){return d.money.reduce((s,m)=>s+(m.type==='Despesa'?-1:m.paid==='Pendente'?0:1)*Math.round(100*m.value),0)/100}
export function project(d,role,mid){
 if(role==='Administrador')return d
 if(role==='Diretoria')return {...d,access:[]}
 const clerk=role==='Escrivão'
 return {...d,access:[],balance:balance(d),money:d.money.filter(m=>mid&&m.member===mid&&m.type==='Mensalidade'),members:d.members.map(({id,name,status,position,demolay})=>({id,name,status,position,demolay})),lists:d.lists.map(e=>({...e,marks:clerk?e.marks:mid&&e.marks?.[mid]?{[mid]:e.marks[mid]}:{}}))}
}
export function update(d,data,role){
 const lists=data.lists.map(e=>({id:e.id,...Object.fromEntries(['name','date','time','type','place','note'].map(k=>[k,String(e[k]||'').slice(0,1000)])),marks:Object.fromEntries(d.members.filter(m=>['Presente','Ausente','Justificada'].includes(e.marks?.[m.id])).map(m=>[m.id,e.marks[m.id]]))}))
 if(role==='Escrivão')return {...d,lists:[...lists,...d.lists.filter(e=>!lists.some(x=>x.id===e.id))]}
 if(role==='Diretoria')return {...d,money:data.money,events:data.events,lists}
 if(role==='Administrador')return data
 throw Error()
}
export const positions=['Sem cargo','Mestre Conselheiro','Primeiro Conselheiro','Segundo Conselheiro','Tesoureiro','Escrivão / Secretário','Orador','Hospitaleiro']
export function syncRole(m){
 if(!m||m.status!=='Ativo')return 'Membro'
 const i=positions.indexOf(m.position)
 return i>0&&i<5?'Diretoria':i===5?'Escrivão':'Membro'
}
export function validate(next){
 const ids=new Set(),roles=new Set(),emails=new Set(),links=new Set()
 for(const m of next.members){
 const id=String(m.demolay||'').toLowerCase().trim()
 if(id&&ids.has(id))return 'Este ID DeMolay já está cadastrado.'
 if(id)ids.add(id)
 if(m.status==='Ativo'&&positions.indexOf(m.position)>0){
 if(roles.has(m.position))return 'Cargo já ocupado. Libere o cargo atual antes da troca.'
 roles.add(m.position)
 }
 }
 for(const a of next.access){
 if(emails.has(a.email.toLowerCase())||links.has(a.member))return 'Acesso já vinculado.'
 emails.add(a.email.toLowerCase());links.add(a.member)
 }
}
