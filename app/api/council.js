import {agenda,bounds,months,summary} from '../council.js'
export async function council(db,d,r,get,body,rev,previous=null,home=false){
 const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private,no-store'}})
 if(!r.council)return reply({error:'Acesso exclusivo da Tríade.'},403)
 await db.prepare('CREATE TABLE IF NOT EXISTS council03(term TEXT PRIMARY KEY,version INTEGER,data TEXT)').run()
 if(get&&previous!==null){
  const archive=(d.archives||[]).find(x=>String(x.rev)===previous)
  if(!archive)return reply({error:'Gestão não encontrada.'},404)
  const record=await db.prepare("SELECT snapshot FROM revisions WHERE rev=? AND summary LIKE 'Transição%'").bind(archive.rev).first()
  if(!record?.snapshot)return reply({error:'Histórico indisponível.'},404)
  const old=JSON.parse(record.snapshot)
  const stored=await db.prepare('SELECT data FROM council03 WHERE term=?').bind(old.term).first()
  const [start,end]=bounds(old.term)
  const board=stored?JSON.parse(stored.data):{start,end,items:[]}
  board.items=board.items.filter(x=>!['Acompanhamento','Escola de Iniciáticos','Ideia'].includes(x.kind))
  return reply(summary(old,board,board.start,board.end).report)
 }
 const row=await db.prepare('SELECT * FROM council03 WHERE term=?').bind(d.term).first()
 const [start,end]=bounds(d.term)
 if(get&&home){
  const board=row?JSON.parse(row.data):{start,end,items:[]}
  const alerts=summary(d,board,board.start,board.end).alerts.length
  const tasks=agenda(board).slice(0,3).map(({id,title,owner,date,gap,period,kind})=>
    ({id,title,owner,date,gap,period,day:kind==='Dia obrigatório'}))
  return reply({term:d.term,alerts,tasks})
 }
 if(get)return reply({archives:(d.archives||[]).map(({term,rev})=>({term,rev})),term:d.term,version:row?.version||0,board:row?JSON.parse(row.data):{start,end,items:[]}})
 const b=body.board,valid=s=>typeof s==='string'&&/^20\d\d-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().startsWith(s)
 if(body.term!==d.term||body.version!==(row?.version||0))return reply({error:'Outra alteração foi salva. Reabra o painel.'},409)
 if(!b||!valid(b.start)||!valid(b.end)||b.start>b.end||months(b.start,b.end).length>12||!Array.isArray(b.items)||b.items.some(x=>!x||!x.title||!x.kind||!x.id||Object.values(x).some(v=>typeof v!=='string'||v.length>3000)||(x.date&&!valid(x.date)))||JSON.stringify(b).length>200000)return reply({error:'Confira os registros e o período de até 12 meses.'},400)
 const result=await db.prepare('INSERT INTO council03(term,version,data) SELECT ?,?,? WHERE EXISTS(SELECT 1 FROM chapter WHERE id=1 AND rev=?) ON CONFLICT(term) DO UPDATE SET version=excluded.version,data=excluded.data WHERE council03.version=?').bind(d.term,body.version+1,JSON.stringify(b),rev,body.version).run()
 return result.meta.changes?reply({term:d.term,version:body.version+1,board:b}):reply({error:'Atualize a página antes de salvar.'},409)
}
