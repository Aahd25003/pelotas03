import {useState,useEffect} from "react";
import {CalendarDays,ArrowRight,Cake,Clock3,MapPin,ChevronRight,Wallet,ClipboardCheck,Users,AlertCircle} from "lucide-react";
import {personalHome} from "./home.js";
import {br,percent,when} from "./core";
import {monthly,pendingPlace} from "./monthly";
import {RSVP} from "./extra";
import "./home.css";

function CouncilStrip({d,go,day}){
  const [info,set]=useState(null);
  useEffect(()=>{
    set(null);
    const abort=new AbortController();
    fetch("/api?council=1&home=1",{cache:"no-store",signal:abort.signal})
      .then(res=>{if(!res.ok)throw Error();return res.json()})
      .then(data=>{if(data.term!==d.term)throw Error();set(data)})
      .catch(()=>{if(!abort.signal.aborted)set({error:true})});
    return ()=>abort.abort();
  },[d,day]);
  const issues=monthly(d,day.slice(0,7),day);
  return <section className="hqCouncil">
    <header><h2>Conselheiros</h2><button onClick={()=>go(18)}>Abrir painel <ArrowRight/></button></header>
    <div className="hqPair">
      <button onClick={()=>go(16)}><ClipboardCheck/>Pendências do mês <strong>{issues.length}</strong></button>
      <button onClick={()=>go(18,null,1)}><AlertCircle/>Alertas de faltas <strong>{info?.alerts??"—"}</strong></button>
    </div>
    <h3>Prazos da gestão</h3>
    {!info?<p role="status">Consultando prazos…</p>:info.error?<p role="alert">Não foi possível atualizar os alertas e prazos. Abre o painel para conferir.</p>:
      !info.tasks.length?<p>Nenhum prazo em aberto na gestão.</p>:info.tasks.map(t=>
        <button className="hqLine" key={t.id} onClick={()=>go(18,null,t.day?2:3)}>
          <span><b>{t.title}</b><small>{t.owner}</small></span>
          <span>{t.period || (t.gap<0?"Em atraso · "+when(t.date):t.gap===0?"Hoje":when(t.date))}</span><ChevronRight/>
        </button>)}
  </section>
}

export function Home({state,go,day,clock,agenda,open}){
  const {data:d,rights:r,mid}=state;
  const {me,fees,total,a,birthdays,meeting:m,events}=personalHome(d,mid,clock,day);
  const name=(me?.preferred||me?.name||state.initialName||"").trim().split(/\s+/)[0];
  const attended=a.filter(x=>x==="Presente").length;
  return <div className="hq03">
    <div className="welcomePelotas">
      <div className="welcomeTerm">Gestão {d.term}</div>
      <h1>{name?<>Olá, <em>{name}!</em></>:"Capítulo Pelotas"}</h1>
      <div className="welcomeRole">{me?.position||me?.grade||state.role||"Portal dos membros"}</div>
      <time dateTime={day}><CalendarDays/>{new Date(day+"T12:00:00Z").toLocaleDateString("pt-BR",{dateStyle:"full",timeZone:"America/Sao_Paulo"}).replace(/^./,x=>x.toUpperCase())}</time>
    </div>
    <article className="hqHero" aria-labelledby="meetingTitle">
      <div className="hqTop">
        <span className="hqLabel">Próxima reunião</span>
        {m?.status&&<span className="hqStatus" data-confirmed={m.status==="Confirmado"}>
          {m.status==="Confirmado"?"Confirmada":m.status==="Pré-agendado"?"Pré-agendada":m.status}
        </span>}
      </div>
      <div className="hqMeeting">
        {m&&<time dateTime={m.date} className="hqDate" aria-label={when(m.date)}>
          <span>{new Date(m.date+"T12:00:00Z").toLocaleDateString("pt-BR",{month:"short",timeZone:"UTC"}).replace(".","")}</span>
          <b>{m.date.slice(-2)}</b>
          <span>{m.date===day?"Hoje":new Date(m.date+"T12:00:00Z").toLocaleDateString("pt-BR",{weekday:"short",timeZone:"UTC"}).replace(".","")}</span>
        </time>}
        <div>
          <h2 id="meetingTitle">{m?.name||"Nenhuma reunião agendada"}</h2>
          {m&&<div className="hqMeta">
            <span><Clock3/>{m.time||"Horário a definir"}</span>
            <span><MapPin/>{pendingPlace(m)?"Local a confirmar":m.place}</span>
          </div>}
        </div>
      </div>
      <div className="hqActions">
        <button onClick={()=>m?go(15,m):r.manage?open(2):go(2)}>{m?"Ver reunião":r.manage?"Agendar evento":"Ver calendário"} <ArrowRight/></button>
        {m&&mid&&<RSVP e={m}/>}
      </div>
    </article>
    {me&&<div className="hqPair">
      <button onClick={()=>go(3)}><ClipboardCheck/><span>Minha frequência<b>{a.length?percent(a)+"%":"—"}</b><small>{a.length?attended+" de "+a.length+" chamadas":"Sem chamadas registradas"}</small></span><ChevronRight/></button>
      <button onClick={()=>go(17)}><Wallet/><span>Mensalidades<b>{fees.length?br(total):"Em dia"}</b><small>{fees.length?fees.length+" em aberto":"Sem pendências"}</small></span><ChevronRight/></button>
    </div>}
    {r.council&&<CouncilStrip key={mid+d.term} {...{d,go,day}}/>}
    <div className="hqGrid">
      <section className="agenda03"><header><h2>Próximos eventos</h2><button onClick={()=>go(2)}>Calendário <ArrowRight/></button></header>
        {events.length?agenda(events.slice(0,4)):<p>{m?"Nenhum outro evento agendado.":"Nenhum evento agendado."}</p>}
      </section>
      <section><h2><Cake/> Aniversariantes do mês</h2>
        {birthdays.length?birthdays.map(x=><div className="hqLine" key={x.id}><span>{x.name}</span><b>{x.birthday.slice(0,5)===day.slice(5)?"Hoje":x.birthday.slice(3,5)+"/"+x.birthday.slice(0,2)}</b></div>):<p>Nenhum aniversário neste mês.</p>}
      </section>
    </div>
    <div className="hqLinks">
      {r.admin&&<button onClick={()=>go(1)}><Users/>Solicitações de acesso ({state.requests?.length||0})</button>}
      {r.call&&<button onClick={()=>go(3)}>Fazer chamada</button>}
      {r.finance&&<button onClick={()=>go(5)}>Tesouraria</button>}
      {r.hospital&&<button onClick={()=>go(19)}>Hospitalaria</button>}
      {r.secretary&&<button onClick={()=>go(11)}>Secretaria</button>}
      {me&&<button onClick={()=>go(7)}>Minha carteirinha</button>}
      <button onClick={()=>go(4)}>Perguntar à IA</button>
    </div>
  </div>
}
