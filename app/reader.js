export const norm=t=>t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim()
export async function readFile(file){
 if(file.size>20e6)throw Error('Escolha um arquivo de até 20 MB.')
 if(/\.txt$/i.test(file.name))return file.text()
 const url='/pdf.min.mjs'
 const pdf=await import(/* @vite-ignore */url)
 pdf.GlobalWorkerOptions.workerSrc='/pdf.worker.min.mjs'
 const doc=await pdf.getDocument({data:await file.arrayBuffer(),isEvalSupported:false}).promise
 let lines=[]
 try{
 for(let i=1;i<=doc.numPages;i++){
 const page=await doc.getPage(i),items=(await page.getTextContent()).items,rows=[]
 for(const item of items){
 if(!item.str?.trim())continue
 const y=item.transform[5]
 let row=rows.find(r=>Math.abs(r.y-y)<3)
 if(!row){row={y,list:[]};rows.push(row)}
 row.list.push(item)
 }
 lines.push(...rows.sort((a,b)=>b.y-a.y).map(r=>r.list.sort((a,b)=>a.transform[4]-b.transform[4]).map(t=>t.str.trim()).join(' ')))
 }
 }finally{await doc.destroy()}
 if(!lines.length)throw Error('PDF sem texto legível. Use uma versão pesquisável ou cole o texto.')
 return lines.join('\n')
}
export function parseEvents(text,year){
 const months='janeiro fevereiro marco abril maio junho julho agosto setembro outubro novembro dezembro'.split(' ')
 text=text.replace(/\f/g,'\n').replace(/^(\s*\d{1,2})\s*\/\s*(\d{1,2})\/([0-9]{0,2})[ \t]+([^\n]+)\n[ \t]*(\d{2,4})\b/gm,'$1/$2/$3$5 $4 ').replace(/^(\s*\d{1,2})\s*\/[ \t]+([^\n]+)\n[ \t]*(\d{2}\/\d{4})/gm,'$1/$3 $2')
 let result=[],month=0
 for(const raw of text.split(/\n/)){
 const line=raw.trim(),simple=norm(line)
 const heading=months.findIndex(m=>simple===m||simple.match(new RegExp('^'+m+' 20[0-9]{2}$')))
 if(heading>=0){month=heading+1;year=+simple.slice(-4)||year;continue}
 let m=line.match(/\b(\d{1,2})[./-](\d{1,2})(?:[./-](\d{4}|\d{2}))?\b/)||line.match(/\b(\d{1,2})\s+(?:de\s+)?(janeiro|fevereiro|março|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)(?:\s+(?:de\s+)?(20\d\d))?\b/i)
 if(!m&&month){m=line.match(/^\d{1,2}(?=\s)/);if(m)m=[m[0],m[0],month]}
 if(!m)continue
 const y=m[3]?+m[3]+(m[3].length===2?2000:0):year,mo=+m[2]||months.indexOf(norm(m[2]))+1,day=+m[1]
 const date=[y,mo,day].map(v=>String(v).padStart(2,'0')).join('-'),time=line.match(/\b([01]?\d|2[0-3])\s*(?:h(?:oras)?\s*([0-5]\d)?|:([0-5]\d))\b/i)
 const valid=!isNaN(Date.parse(date))&&new Date(date).toISOString().startsWith(date)
 const name=line.replace(m[0],'').replace(time?.[0]||'','').replace(/\bàs\s*/gi,' ').replace(/\s+/g,' ').replace(/^[\s|–—,:-]+|[\s|–—,:-]+$/g,'').trim()
 result.push({name,date:valid?date:'',time:time?time[1].padStart(2,'0')+':'+(time[2]||time[3]||'00'):'',raw:line,selected:!!(valid&&name),assumed:!m[3]})
 }
 return result
}
export const sameEvent=(a,b)=>a.date===b.date&&norm(a.name).replace('concelho','conselho').split(' periodo de indicacao e sindicancia')[0].replace(/ grande lazer j$/,' grande lazer')===norm(b.name).replace('concelho','conselho').split(' periodo de indicacao e sindicancia')[0].replace(/ grande lazer j$/,' grande lazer')
