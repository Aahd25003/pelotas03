import assert from 'node:assert/strict'
import {requiredDays} from './app/required.js'
const board={start:'2026-12-12',end:'2027-08-07',items:[]}
const read=()=>requiredDays(board,'2026-12-21')
const first=read()[0]
assert.equal(read().length,9)
assert.equal(read().filter(x=>x.active).length,5)
assert.equal(first.title,'Dia DeMolay de Conforto')
assert.equal(first.hint,'Planejar neste mês')
board.items.push({kind:'Dia obrigatório',title:first.title,date:'2026-12-20',status:'Planejado'})
assert.equal(read()[0].late,true)
board.items[0].status='Aguardando comprovação'
assert.equal(read()[0].late,false)
board.items[0].status='Concluído'
assert.equal(read().filter(x=>x.done).length,1)
assert.equal(read()[0].m,'03')
console.log('OK: nove dias, cinco na gestão, pendência, comprovação e conclusão')
