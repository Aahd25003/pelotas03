import {useState} from 'react';
import {CalendarDays,ChevronRight,Plus,ArrowLeft,ClipboardCheck} from 'lucide-react';
import {seats,sameDetails} from './ritual.js';
import {isMeeting} from './insights';
import {today,when,monthNow} from './core';
const stages=['Pré-agendado','Confirmado','Realizado'],titles=['Previstas','Confirmadas','Realizadas'];
export function Gatherings({d,r,run,open,go,setPaper,selected,choose,busy}){
 const [month,H]=useState(monthNow()),[filter,F]=useState('');
 const rows=d.events.filter(e=>e.status!=='Cancelado'&&(isMeeting(e)||d.sessions.some(s=>s.id===e.id))).sort((a,b)=>a.date.localeCompare(b.date));
 const find=id=>d.sessions.find(s=>s.id===id);
 const closed=rows.filter(e=>e.date.startsWith(month)&&e.status==='Realizado');
 const pending=closed.filter(e=>!find(e.id)?.minutes);
 const event=d.events.find(e=>e.id===selected);
 if(selected&&(event||selected==='new'))return <Sheet key={selected} {...{d,r,run,open,go,setPaper,choose,event,busy}} saved={find(selected)}/>;
 return <div className="meet03">
 <section><header><h2>Encontros do Capítulo</h2>{r.manage&&<button className="primary" onClick={()=>choose('new')}><Plus/>Nova reunião</button>}</header>
 {r.call&&<label>Usar evento do calendário<select value="" onChange={e=>choose(e.target.value)}><option value="">Seleciona um evento existente</option>{[...d.events].filter(e=>e.status!=='Cancelado').sort((a,b)=>a.date.localeCompare(b.date)).map(e=><option key={e.id} value={e.id}>{when(e.date)} · {e.name}</option>)}</select></label>}
 <div className="actions">{['Todas',...titles].map((t,i)=><button key={t} aria-pressed={filter===(stages[i-1]||'')} className={filter===(stages[i-1]||'')?'primary':''} onClick={()=>F(stages[i-1]||'')}>{t}</button>)}</div>
 {rows.filter(e=>!filter||(e.status||stages[0])===filter).map(e=>{
 const s=find(e.id);
 return <button key={e.id} className="row wide" onClick={()=>choose(e.id)}><CalendarDays/><div className="grow"><b>{e.name}</b><small>{when(e.date)} · {e.time||'Horário a definir'} {e.place&&' · '+e.place}</small><small>{s?.leader?d.members.find(m=>m.id===s.leader)?.name:'Responsável a definir'}</small><span className="tag">{titles[stages.indexOf(e.status)]?.slice(0,-1)||'Prevista'}</span>{e.status==='Realizado'&&!s?.minutes&&<b className="late03"> Ata pendente</b>}</div><ChevronRight/></button>})}
 {!rows.some(e=>!filter||(e.status||stages[0])===filter)&&<p>Nenhuma reunião neste filtro.</p>}</section>
 <section><header><h2>Fechamento do mês</h2><input aria-label="Mês do fechamento" type="month" value={month} onChange={e=>H(e.target.value||monthNow())}/></header>
 <p>Realizadas · {closed.length}　 Com ata · {closed.length-pending.length}</p>
 {pending.map(e=><button key={e.id} className="row wide" onClick={()=>choose(e.id)}><div className="grow"><b className="late03">Ata pendente</b><small>{when(e.date)} · {e.name}</small></div><ChevronRight/></button>)}
 {!pending.length&&<p>{closed.length?'Todas as atas estão vinculadas.':'Nenhuma reunião realizada neste mês.'}</p>}</section>
 </div>
}
function Sheet({event,saved,d,r,run,open,go,setPaper,choose,busy}){
 const [v,V]=useState(()=>({...sameDetails(event||{date:today(),type:'Ritualística'}),placeState:event?.placeState||'Confirmado',status:event?.status||stages[0],leader:'',planned:[],actual:[],bulletin:'',minutes:'',list:'',...saved}));
 const [dirty,change]=useState(false);
 function patch(x){change(true);V(prev=>({...prev,...x}))}
 const field=k=>({value:v[k]||'',onChange:e=>patch({[k]:e.target.value})});
 const people=[...d.members].sort((a,b)=>a.name.localeCompare(b.name));
 const options=id=> <><option value="">A definir</option>{people.filter(x=>x.status==='Ativo'||x.id===id).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</>;
 const list=d.lists.find(x=>x.id===v.list);
 function doc(k,label){
  const row=d.docs.find(x=>x.id===v[k]);
  return <div key={k}><label>{label}<select disabled={!r.call||v[k]==='restricted'} {...field(k)}><option value="">Sem vínculo</option>{v[k]==='restricted'&&<option value="restricted">Documento restrito</option>}{d.docs.filter(x=>x.id===v[k]||!x.kind||x.kind===(k==='minutes'?'Ata':'Informativo')||x.kind==='Documento').map(x=><option key={x.id} value={x.id}>{x.serial} · {x.title}</option>)}</select></label>
  {row&&<button type="button" onClick={()=>setPaper([row.title,row.text,row])}>Abrir documento</button>}</div>
 }
 async function save(e){
  e.preventDefault();
  if(saved?.list&&saved.list!==v.list&&!confirm('Desvincular a chamada anterior? As presenças continuam na aba Presenças.'))return;
  if(list&&list.id!==saved?.list&&list.name!==v.name&&!confirm('A chamada passará a usar os dados deste encontro. Manter as presenças e vincular?'))return;
  if(await run('meeting',v,event?.id)){change(false);choose('')}
 }
 return <form className="plain meet03" onSubmit={save}>
 <header><button type="button" onClick={()=>{if(!dirty||confirm('Voltar sem salvar a ficha?'))choose('')}}><ArrowLeft/>Reuniões</button>{r.call&&<button disabled={busy} className="primary">Salvar ficha</button>}</header>
 <section><h2>{event?.name||'Nova reunião'}</h2>
 <div className="pair03">{[['name','Nome'],['type','Tipo de reunião'],['date','Data','date'],['time','Horário opcional','time'],['place','Local']].map(([k,t,type])=><label key={k}>{t}<input disabled={!r.manage} required={k==='name'||k==='date'} type={type||'text'} {...field(k)} onChange={e=>patch({[k]:e.target.value,...(k==='date'&&v.list!==saved?.list?{list:''}:{})})}/></label>)}
 <label>Local informado<select disabled={!r.manage} {...field("placeState")}><option>Confirmado</option><option>Provisório</option></select></label>
 <label>Responsável<select disabled={!r.call} {...field('leader')}>{options(v.leader)}</select></label>
 <label>Situação<select disabled={!r.call} {...field('status')}>{stages.map((x,i)=><option disabled={(!r.manage&&i!==2&&x!==(event?.status||stages[0]))||(i===2&&v.date>today())} value={x} key={x}>{titles[i].slice(0,-1)}</option>)}</select></label>
 {r.call&&<label>Chamada<select {...field('list')}><option value="">Sem vínculo</option><option value="new">Criar ao salvar a ficha</option>{d.lists.filter(l=>(l.date===v.date||l.id===saved?.list)&&!d.sessions.some(x=>x.list===l.id&&x.id!==event?.id)).map(l=><option key={l.id} value={l.id}>{l.name} · {Object.keys(l.marks||{}).length} registros</option>)}</select></label>}
 </div>
 {r.call&&list&&<button type="button" disabled={dirty} className="soft" onClick={()=>open(3,list)}><ClipboardCheck/>Fazer chamada</button>}
 {dirty&&list&&<small>Salva a ficha antes de abrir a chamada.</small>}
 </section>
 <section><h2>Documentos da Secretaria</h2><div className="pair03">{doc('bulletin','Informativo')}{doc('minutes','Ata')}</div>
 {v.status==='Realizado'&&!v.minutes&&<p className="late03">Ata pendente</p>}
 {r.call&&<small>Vincula documentos já salvos na aba Secretaria.</small>}</section>
 <section><header><h2>Escala ritualística</h2><span className="tag">{v.actual.filter(Boolean).length} de 23 registrados</span></header>
 <p>Todos os campos são opcionais. As substituições valem só para este encontro.</p>
 {r.call&&<button type="button" onClick={()=>patch({actual:seats.map((_,i)=>v.actual[i]||v.planned[i]||'')})}>Completar vagas com a escala prevista</button>}
 {seats.map((t,i)=><div key={t} className="seat03"><b>{i+1}. {t}</b>{v.actual[i]&&v.planned[i]&&v.actual[i]!==v.planned[i]&&<span className="tag">Substituição</span>}
 <div className="pair03">{['planned','actual'].map((k,j)=><label key={k}>{j?'Quem ocupou':'Previsto'}<select aria-label={t+(j?' · Quem ocupou':' · Previsto')} disabled={!r.call} value={v[k][i]||''} onChange={e=>{const a=[...v[k]];a[i]=e.target.value;patch({[k]:a})}}>{options(v[k][i])}</select></label>)}</div></div>)}
 {r.call&&<div className="actions"><button disabled={busy} className="primary">Salvar ficha</button>{saved&&r.manage&&<button type="button" disabled={busy} onClick={async()=>{if(confirm('Remover a escala e os vínculos? Evento, documentos e presenças serão mantidos.')&&await run('detachMeeting',{},saved.id))choose('')}}>Desvincular ficha</button>}</div>}</section>
 </form>
}
