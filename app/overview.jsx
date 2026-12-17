import {useState,useEffect} from 'react';
import {ChevronRight,Pin,Sparkles,CalendarDays,FileText,Receipt,ArrowLeft} from 'lucide-react';
import {feeMonths,monthly,digest,categories,actions} from './monthly.js';
import {today,monthNow,when,br} from './core.js';
import {Payment} from './extra.jsx';
const targets={fees:'Minhas mensalidades',agenda:'Calendário',notices:'Notificações',none:'Sem atalho'};
const destination={fees:17,agenda:2,notices:13};
export function Featured({pin,go}){
 const [item,S]=useState(pin);
 useEffect(()=>{
  let active=true;
  S(pin);
  async function sync(){
    if(!active||document.hidden)return;
    S(x=>x?.until>=today()?x:null);
    try{
      const res=await fetch('/api?featured',{cache:'no-store'});
      const data=await res.json();
      if(res.ok&&active)S(data.featured);
    }catch{}
  }
  sync();const clock=setInterval(sync,60000);
  document.addEventListener('visibilitychange',sync);
  return()=>{active=false;clearInterval(clock);document.removeEventListener('visibilitychange',sync)}
 },[pin]);
 if(!item||item.until<today())return null;
 const Tag=item.target==='none'?'div':'button';
 return <Tag className="headline03" onClick={()=>{if(destination[item.target])go(destination[item.target])}}><Pin/><span><small>IMPORTANTE · ATÉ {when(item.until)}</small><b>{item.text}</b></span>{Tag==='button'&&<ChevronRight/>}</Tag>
}
export function PinEditor({pin,run,busy}){
 const current=pin?.until>=today()?pin:null;
 const [v,V]=useState(null);
 const input=k=>({value:v[k]||'',onChange:e=>V({...v,[k]:e.target.value,...(k==="target"&&v.target==="fees"?{text:""}:{})})});
 return <section><header><h2>Aviso principal</h2>{!v&&<button className="primary" onClick={()=>V(current||{target:'fees',until:today(),text:''})}><Pin/>{current?'Editar aviso':'Fixar aviso'}</button>}</header>
 {current&&<p>{current.text} · Até {when(current.until)}</p>}
 {!v&&<p>Visível para todos na tela inicial. Não envia notificações ao celular.</p>}
 {v&&<form className="plain" onSubmit={async e=>{e.preventDefault();if(await run('pin',v))V(null)}}>
 <label>Ao tocar, abrir<select {...input('target')}>{Object.entries(targets).map(([k,t])=><option key={k} value={k}>{t}</option>)}</select></label>
 {v.target==='fees'?<><label>Mês do aviso<select {...input('month')}><option value="">Todas as mensalidades</option>{feeMonths.map(m=><option key={m}>{m}</option>)}</select></label><p>{v.month?'Mensalidade de '+v.month:'Mensalidades'} · Confira em Minhas mensalidades.</p></>:<label>Texto público para os membros<input required maxLength={200} {...input('text')}/></label>}
 <small>Não inclua nomes, pagamentos ou dados individuais. O atalho de mensalidades mostra apenas os registros de quem entrou.</small>
 <label>Visível até o fim do dia (horário de Brasília)<input type="date" min={today()} required {...input('until')}/></label>
 <div className="actions"><button disabled={busy} type="button" onClick={()=>V(null)}>Cancelar</button><button disabled={busy} className="primary">{current?'Substituir aviso':'Fixar no início'}</button></div></form>}
 {current&&!v&&<button disabled={busy} onClick={()=>run('unpin')}>Retirar do início</button>}
 </section>
}
export function MyFees({d,mid}){
 const rows=d.money.filter(x=>mid&&x.member===mid&&x.type==='Mensalidade').sort((a,b)=>(b.month||'').localeCompare(a.month||''));
 return <section><h2>{rows.length?'Minha situação':'Nenhuma mensalidade registrada'}</h2>
 {rows.map(m=><div key={m.id} className="record"><b>{when(m.month)} · {br(m.value)}</b><p>{m.paid}</p><Payment m={m}/></div>)}</section>
}
export function Monthly({state,go,open}){
 const {data:d,rights:r}=state;
 const [month,H]=useState(monthNow()),[filter,F]=useState(-1),[expense,E]=useState(''),[ai,A]=useState(null),[clock,C]=useState(Date.now());
 useEffect(()=>{const timer=setInterval(()=>C(Date.now()),60000);return()=>clearInterval(timer)},[]);
 const items=monthly(d,month,today(),clock),groups=digest(items),key=month+':'+state.rev+JSON.stringify(groups);
 const result=ai?.key===key?ai:null;
 const current=d.money.find(m=>m.id===expense&&m.type==='Despesa');
 async function summarize(){
  A({key,loading:true});
  try{
   const res=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json','x-capitulo':'03'},body:JSON.stringify({action:'monthlySummary',month,rev:state.rev}),signal:AbortSignal.timeout(15000)});
   if(!res.ok)throw Error();
   const response=await res.json();
   A({key,...response})
  }catch{A({key,offline:true})}
 }
 const focus=x=>{if(x.kind===2)return E(x.id);const e=d.events.find(e=>e.id===x.id);if(x.kind===1||d.sessions.some(s=>s.id===x.id))go(15,e);else open(2,e)};
 if(current)return <section><button onClick={()=>E('')}><ArrowLeft/>Fechamento de {when(month)}</button><h2>{current.name}</h2><p>{when(current.date)} · {br(current.value)} · {current.fund||'Caixa'}</p>
 {r.finance?<Payment m={current}/>:<p>{current.hasReceipt?'Comprovante anexado':'Solicite o comprovante ao Tesoureiro ou administrador.'}</p>}</section>;
 const ordered=result?.order?.length?result.order.map(k=>groups.find(x=>x.kind===k)).filter(Boolean):groups.sort((a,b)=>items.findIndex(x=>x.kind===a.kind)-items.findIndex(x=>x.kind===b.kind));
 return <div className="review03"><section><header><h2>Fechamento da Tríade</h2><input type="month" aria-label="Mês do fechamento" value={month} onChange={e=>{H(e.target.value||monthNow());F(-1)}}/></header>
 <div className="counts03">{categories.map((t,i)=>{const Icon=[CalendarDays,FileText,Receipt][i];return <button aria-pressed={filter===i} key={t} onClick={()=>F(filter===i?-1:i)}><Icon/><b>{items.filter(x=>x.kind===i).length}</b><span>{t}</span></button>})}</div>
 {items.length?<><h3>{result?.order?.length?'Prioridades sugeridas pela IA':'Por onde começar'}</h3>
 {ordered.map((g,i)=>{const first=items.find(x=>x.kind===g.kind);return <button className="row wide" key={g.kind} onClick={()=>focus(first)}><div className="grow"><b>{i+1}. {actions[g.kind]} · {when(g.first)}</b><small>{first.name}{g.total>1?' · Mais '+(g.total-1)+' nesta categoria':''}</small></div><ChevronRight/></button>})}
 <button className="soft" disabled={result?.loading} onClick={summarize}><Sparkles/>{result?.loading?'Resumindo…':'Resumir com IA'}</button>
 {result?.offline&&<p role="status">IA indisponível. A lista continua ordenada pelas datas e pela urgência.</p>}
 </>:<p>Nenhuma pendência identificada neste mês.</p>}
 <details><summary>Como a lista é calculada</summary><p>Reuniões realizadas sem ata vinculada, despesas sem arquivo e próximos eventos do mês sem local ou com local provisório. Um endereço preenchido vale como confirmado, salvo indicação em contrário. Eventos nos próximos sete dias têm prioridade. A IA recebe apenas categorias, datas e quantidades.</p></details>
 </section><section><header><h2>{categories[filter]||'Todas as pendências'}</h2>{filter>=0&&<button onClick={()=>F(-1)}>Ver todas</button>}</header>
 {items.filter(x=>filter<0||filter===x.kind).map(x=><button className="row wide" key={x.kind+x.id} onClick={()=>focus(x)}><div className="grow"><small>{when(x.date)} · {categories[x.kind]}</small><b>{x.name}</b></div><ChevronRight/></button>)}
 {!items.some(x=>filter<0||filter===x.kind)&&<p>Sem pendências.</p>}</section></div>
}
