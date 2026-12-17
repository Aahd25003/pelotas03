import {Council} from "./Council.jsx";
import {Exports} from "./archive";
"use client";
import {Featured,PinEditor,Monthly,MyFees} from "./overview";
import {Notices} from "./notices";
import {Gatherings} from "./gatherings";
import {InstallCard,PushWelcome} from "./mobile";
import { eligible, validCohort } from "./registration";
import { upcoming } from "./insights";
import { norm } from "./reader";
import { Entry } from "./entry";
import {
  Welcome,
  MySpace,
  Countdown,
  Portal,
  Apply,
  Extra,
  AdminExtra,
  JoinQueue,
  Tools,
  Mobile,
  Papers,
  Attendance,
  Stats,
  RSVP,
  Finance,
  Payment,
  api,
  notifications,
} from "./extra";
import {
  UserRound,
  Network,
  GraduationCap,
  Files,
  Bell,
  Search,
} from "lucide-react";
import { useState, useEffect } from "react";
import {
  LayoutDashboard,
  Users,
  CalendarDays,
  ClipboardCheck,
  Sparkles,
  Wallet,
  Settings,
  ChevronRight,
  ChevronLeft,
  Plus,
  Menu,
  X,
  Pencil,
  Trash2,
  ArrowRight,
  ShieldCheck,
  Clock,
  Download,
  Check,
  Landmark,
} from "lucide-react";
import { Meeting, CloudSetup, Assistant, Importer } from "./panels";
import { positions, syncRole, validate, balance } from "./permissions";
const labels = [
    "Visão geral",
    "Gestão de membros",
    "Calendário",
    "Presenças",
    "IA Pelotas 03",
    "Financeiro",
    "Administração",
    "Perfil e carteirinha",
    null,
    "Comissões",
    null,
    "Secretaria",
    "Configurações",
    "Notificações",
    "Busca",
    "Reuniões",
    "Pendências mensais",
    "Minhas mensalidades",
    "Painel da Gestão",
  ],
  icons = [
    LayoutDashboard,
    Users,
    CalendarDays,
    ClipboardCheck,
    Sparkles,
    Wallet,
    ShieldCheck,
    UserRound,
    null,
    Network,
    GraduationCap,
    Files,
    Settings,
    Bell,
    Search,
    Users,
    ClipboardCheck,
    Wallet,
    Landmark,
  ],
  keys = ["", "members", "events", "", "", "money", "access"],
  sing = ["", "membro", "evento", "", "", "lançamento", "acesso"];
const money = (n) =>
    n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }),
  date = (s) => new Date(s + "T12:00:00"),
  fmt = (s, opt) => date(s).toLocaleDateString("pt-BR", opt),
  uid = () => crypto.randomUUID(),
  sort = (a, b) => (a.date + a.time).localeCompare(b.date + b.time);
function Counter({ value }) {
  const [n, set] = useState(value);
  useEffect(() => {
    if (
      !value ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      set(value);
      return;
    }
    const start = performance.now();
    let id;
    function frame(now) {
      const t = Math.min(1, Math.max(0, (now - start) / 500));
      set(Math.round(value * (1 - (1 - t) ** 3)));
      if (t < 1) id = requestAnimationFrame(frame);
    }
    id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  }, [value]);
  return n;
}
function AdminAccounts({email}){
  const [admins,setAdmins]=useState(null),[input,setInput]=useState(""),
    [busy,setBusy]=useState(false),[message,setMessage]=useState("");
  async function change(action,target){
    if(busy)return;
    if(action){
      const text=action==="add"?
        "Conceder acesso administrativo completo a "+target+"? Essa conta Google poderá consultar dados pessoais, editar o caixa e baixar backups.":
        "Remover o acesso administrativo de "+target+"? Os demais cargos e o cadastro serão preservados.";
      if(!window.confirm(text))return;
    }
    setBusy(true);setMessage("");
    try{
      const result=await fetch("/api?administrators",action?{
        method:"POST",headers:{"Content-Type":"application/json","x-capitulo":"03"},
        body:JSON.stringify({action,email:target,confirm:target})
      }:{cache:"no-store"});
      const data=await result.json();
      if(!result.ok||!Array.isArray(data.admins))throw Error(data.error||"Não foi possível consultar os acessos.");
      setAdmins(data.admins);
      if(action){
        setInput("");
        setMessage(action==="add"?"Acesso concedido. Entre com a conta Google indicada.":"Acesso administrativo removido.");
      }
    }catch(e){setMessage(e.message)}
    finally{setBusy(false)}
  }
  useEffect(()=>{change()},[]);
  return <section>
    <header><h2>Administradores</h2><button className="soft" disabled={busy} onClick={()=>change()}>Atualizar lista</button></header>
    <div className="row"><ShieldCheck/><div className="grow"><b>{email}</b><small>Conta principal · protegida</small></div></div>
    <p>Somente a conta principal pode gerenciar esta lista. O acesso é independente do cargo e do cadastro de membro. Remova-o aqui quando precisar encerrar a permissão.</p>
    <form className="plain" onSubmit={e=>{e.preventDefault();change("add",input.trim().toLowerCase())}}>
      <label>E-mail da conta Google<input type="email" required maxLength={254} autoComplete="off" placeholder="nome@gmail.com" value={input} onChange={e=>setInput(e.target.value)}/></label>
      <button className="primary" disabled={busy||!admins||!input.trim()}><ShieldCheck/>Adicionar administrador</button>
    </form>
    {message&&<p role="status">{message}</p>}
    {admins?.length===0&&<p>Nenhum administrador adicional.</p>}
    {admins?.map(a=><div className="row" key={a.email}>
      <div className="grow"><b>{a.email}</b><small>Desde {new Date(a.granted).toLocaleDateString("pt-BR",{timeZone:"America/Sao_Paulo"})}</small></div>
      <button className="discard03" disabled={busy} onClick={()=>change("remove",a.email)}>Remover acesso</button>
    </div>)}
  </section>
}
export default function App() {
  const [clock, setClock] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => setClock(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);
  const [chat, setChat] = useState([]);
  const [state, S] = useState(),
    [meeting, chooseMeeting] = useState(""),
    [page, P] = useState(location.hash==="#avisos"?13:0),
    [modal, M] = useState(),
    [menu, N] = useState(false),
    [err, E] = useState(""),
    [busy, B] = useState(false),
    [q, Q] = useState(""),
    [filter, F] = useState("Todos");
  const today = new Intl.DateTimeFormat("sv-SE", {
      timeZone: "America/Sao_Paulo",
    }).format(new Date()),
    [month, H] = useState(today.slice(0, 7)),
    [day, D] = useState("");
  const [cohort, setCohort] = useState(""),
    [review, setReview] = useState(null);
  const [person, selectPerson] = useState(""),
    [paper, setPaper] = useState(),
    [theme, themeSet] = useState("Automático"),
    [install, Install] = useState(),
    [mute, Muted] = useState(false),
    [toast, Toast] = useState(""),
    [apply, ApplySet] = useState(false);
  const [pending,Pending]=useState(()=>{
    try{return JSON.parse(sessionStorage.getItem("p03-call"))}catch{return null}
  });
  function queueCall(item){
    try{if(item)sessionStorage.setItem("p03-call",JSON.stringify(item));else sessionStorage.removeItem("p03-call")}catch{}
    Pending(item);
  }
  useEffect(()=>{
    const msg=e=>{if(e.data==="alerts03")go(13)};
    navigator.serviceWorker?.addEventListener("message",msg);
    return ()=>navigator.serviceWorker?.removeEventListener("message",msg)
  },[]);
  useEffect(()=>{
    if(!state||!pending||pending.owner!==state.email||!state.rights.call||pending.conflict)return;
    let sending=false;
    async function sync(){
      if(sending||!navigator.onLine)return;
      sending=true;
      try{
        const res=await fetch("/api",{cache:"no-store"});
        if(!res.ok)return;
        const current=await res.json(),list=current.data.lists.find(x=>x.id===pending.id);
        if(current.email!==pending.owner||!current.rights.call)return;
        if(!list||JSON.stringify(list.marks||{})!==pending.base){
          queueCall({...pending,conflict:true});S(current);return;
        }
        const reply=await fetch("/api",{method:"POST",headers:{"Content-Type":"application/json","x-capitulo":"03"},
          body:JSON.stringify({action:"portal",op:"syncCall",id:pending.id,rev:current.rev,values:{marks:pending.marks}})});
        if(!reply.ok){queueCall({...pending,conflict:true});return}
        queueCall(null);Toast("Chamada sincronizada");await load()
      }catch{}finally{sending=false}
    }
    sync();window.addEventListener("online",sync);
    const t=setInterval(sync,30000);
    return()=>{clearInterval(t);window.removeEventListener("online",sync)}
  },[pending,state?.email,state?.rights?.call]);
  function setTheme(t) {
    localStorage.setItem("p03-theme", t);
    themeSet(t);
  }
  function toggle() {
    localStorage.setItem("p03-mute", String(!mute));
    Muted(!mute);
  }
  async function load() {
    const res = await fetch("/api", { cache: "no-store" });
    if (!res.ok) {
      setChat([]);
      S(null);
      ApplySet(res.status === 403 ? await res.json() : false);
      throw Error(
        res.status === 401
          ? "Entre com sua conta para acessar o portal."
          : "Atualize para consultar o portal.",
      );
    }
    S(await res.json());
    ApplySet(false);
  }
  useEffect(() => {
    load().catch((e) => E(e.message));
    themeSet(localStorage.getItem("p03-theme") || "Automático");
    Muted(localStorage.getItem("p03-mute") === "true");
    const reconnect=()=>{if(!document.querySelector(".screen03"))load().catch(e=>E(e.message))};
    window.addEventListener("online",reconnect);
    const revoke = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const result = await fetch("/api?session=1", { cache: "no-store" });
        if (result.status === 403 || result.status === 401) {
          setChat([]);
          S(null);
          ApplySet(result.status === 403 ? await result.json() : false);
          setPaper(null);
          M(null);
          E("Entre com sua conta para acessar o portal.");
        } else if (result.ok) {
          const check = await result.json();
          S((prev) => {
            if (
              !prev ||
              prev.email !== check.email ||
              prev.mid !== check.mid ||
              JSON.stringify(prev.rights) !== JSON.stringify(check.rights)
            )
              location.reload();
            return prev;
          });
        }
      } catch {}
    };
    const timer = setInterval(revoke, 60000);
    const onInstall = (e) => {
        e.preventDefault();
        Install(e);
      },
      keys = (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
          e.preventDefault();
          go(14);
        }
        if (e.key === "Escape") {
          N(false);
          M(null);
          setPaper(null);
        }
      };
    addEventListener("beforeinstallprompt", onInstall);
    addEventListener("keydown", keys);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online",reconnect);
      removeEventListener("beforeinstallprompt", onInstall);
      removeEventListener("keydown", keys);
    };
  }, []);
  useEffect(() => {
    const mq = matchMedia("(prefers-color-scheme: dark)"),
      sync = () =>
        document.documentElement.classList.toggle(
          "dark",
          theme === "Escuro" || (theme === "Automático" && mq.matches),
        );
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, [theme]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => Toast(""), 3800);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    if (!state?.rights?.admin) return;
    let active = true,
      loading = false;
    async function refresh() {
      if (loading || document.visibilityState === "hidden") return;
      loading = true;
      try {
        const response = await fetch("/api?registrations=1", {
          cache: "no-store",
        });
        if (!response.ok) return;
        const { requests } = await response.json();
        if (!active || !Array.isArray(requests)) return;
        const previous = state.requests;
        if (
          requests.length === previous.length &&
          requests.every((x, i) => x.requestId === previous[i].requestId)
        )
          return;
        if (
          !mute &&
          requests.some((x) => !previous.some((y) => x.email === y.email))
        )
          Toast("Novo cadastro para revisar em Gestão de membros");
        S((prev) => (prev === state ? { ...prev, requests } : prev));
      } catch {
      } finally {
        loading = false;
      }
    }
    const timer = setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [state, mute]);
  if (apply)
    return apply.registration ? (
      <Apply key={apply.email} {...apply} />
    ) : (
      <Entry disabled />
    );
  if (!state && !navigator.onLine) return <div className="offline03"><img src="/brasao.svg" width="100" alt=""/><h2>Pelotas 03</h2><p>Conecta à internet para abrir teus dados.</p><button className="primary" onClick={()=>location.reload()}>Tentar novamente</button></div>;
  if (!state) return <Entry error={err} />;
  const { data: d, role, email, mid } = state,
    admin = role === "Administrador",
    edit = admin || role === "Diretoria",
    call = edit || role === "Escrivão",
    lists = [...d.lists].sort(sort),
    events = [...d.events].sort(sort),
    next = events.filter((e) => upcoming(e, clock)),
    active = d.members.filter((m) => m.status === "Ativo"),
    name = (id) =>
      d.members.find((m) => m.id === id)?.name || "Membro removido",
    marks = lists
      .filter((e) => e.date <= today)
      .flatMap((e) => Object.values(e.marks || {})),
    pct = marks.length
      ? Math.round(
          (100 * marks.filter((x) => x === "Presente").length) / marks.length,
        ) + "%"
      : "—",
    cash = edit ? balance(d) : d.balance;
  const r = state.rights,
    alerts = notifications(d, r, mid, state.requests);
  async function perform(body) {
    if (busy) return false;
    B(true);
    E("");
    try {
      await api(body);
      await load();
      Toast("Alteração salva");
      return true;
    } catch (e) {
      Toast(e.message);
      return false;
    } finally {
      B(false);
    }
  }
  function run(op, values = {}, id, k) {
    return perform({ action: "portal", op, values, id, k, rev: state.rev });
  }
  function upload(kind, id, file) {
    if (file.size > 5e6) return Toast("Arquivo maior que 5 MB.");
    const f = new FormData();
    for (const [key, value] of Object.entries({
      kind,
      id,
      file,
      rev: state.rev,
    }))
      f.append(key, value);
    return perform(f);
  }
  function go(i, obj) {
    P(i);
    chooseMeeting(i===15?obj?.id||"": "");
    selectPerson(i === 7 ? obj?.id || "" : "");
    if (i === 2 && obj?.date) H(obj.date.slice(0, 7));
    N(false);
    Q("");
    F("Todos");
    D(i === 2 && obj?.date ? obj.date : "");
    window.scrollTo(0, 0);
  }
  function open(i, x = {}) {
    if (i === 1 && !positions.includes(x.position))
      x = {
        ...x,
        position: /escriv|secret/i.test(x.position)
          ? positions[5]
          : positions[0],
      };
    E("");
    M({ i, x });
  }
  async function save(data, confirmation) {
    if (busy) return;
    B(true);
    E("");
    try {
      const r = await fetch("/api", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-capitulo": "03" },
        body: JSON.stringify({ data, rev: state.rev, confirm: confirmation }),
      });
      if (!r.ok)
        throw Error(
          (await r.json().catch(() => ({}))).error ||
            (r.status === 409
              ? "Outra pessoa atualizou os dados. Recarregue a página antes de tentar novamente."
              : r.status === 413
                ? "Limite de armazenamento atingido."
                : "Não foi possível salvar. Verifique seu acesso."),
        );
      await load();
      Toast("Alteração salva");
      M(null);
      Q("");
      F("Todos");
      D("");
    } catch (e) {
      E(e.message);
    } finally {
      B(false);
    }
  }
  function submit(ev) {
    ev.preventDefault();
    const { i, x } = modal,
      v = Object.fromEntries(new FormData(ev.target)),
      k = keys[i];
    if (i === 1 && !validCohort(v.cohort))
      return E("Use uma gestão como 2026/2.");
    if (i === 7) return save({ ...d, term: v.term });
    if (i === 3) {
      if(pending?.owner===email && pending.id!==x.id)return E("Sincronize a chamada pendente primeiro.");
      const original=d.lists.find(l=>l.id===x.id);
      if(original&&JSON.stringify(original.marks||{})!==JSON.stringify(x.marks||{}))return E("A lista mudou. Reabra a chamada para conferir.");
      if(!original)return E("Lista indisponível.");
      const marks=Object.fromEntries(Object.entries(v).filter(([,s])=>s));
      if(!navigator.onLine){
        queueCall({owner:email,id:x.id,base:JSON.stringify(original.marks||{}),marks});
        M(null);P(3);return
      }
      return perform({action:"portal",op:"syncCall",id:x.id,rev:state.rev,values:{marks}}).then(ok=>{
        if(ok){M(null);if(pending?.id===x.id)queueCall(null)}
      });
    }
    if (i === 8 || (i === 5 && x.type === "Mensalidade")) {
      const ids = v.member === "all" ? active.map((m) => m.id) : [v.member];
      if (!ids.length) return E("Cadastre membros ativos primeiro.");
      if (
        d.money.some(
          (m) =>
            m.id !== x.id &&
            m.type === "Mensalidade" &&
            ids.includes(m.member) &&
            m.month === v.month,
        )
      )
        return E(
          "Já existe mensalidade desse mês para um dos membros. Nenhuma duplicata foi criada.",
        );
      if (i === 8)
        return save({
          ...d,
          money: [
            ...d.money,
            ...ids.map((member) => ({
              ...v,
              member,
              id: uid(),
              type: "Mensalidade",
              name: "Mensalidade",
            })),
          ],
        });
    }
    if (i === 6) v.role = syncRole(d.members.find((m) => m.id === v.member));
    if (i === 1) {
      v.demolay = v.demolay.trim();
      v.name = v.name.trim();
      if (!v.demolay || !v.name) return E("Preencha o nome e o ID.");
    }
    if (i === 6) v.email = v.email.trim().toLowerCase();
    if (i === 2) {
      v.name = v.name.trim();
      if (!v.name) return E("Informe o nome do evento.");
      if (
        d.events.some(
          (e) =>
            e.id !== x.id &&
            e.date === v.date &&
            (e.time || "") === (v.time || "") &&
            norm(e.name) === norm(v.name),
        )
      )
        return E("Esse evento já está no calendário.");
      H(v.date.slice(0, 7));
      if (!v.time) v.time = "";
    }
    const item = { ...x, ...v, id: x.id || uid() };
    save({
      ...d,
      [k]: x.id ? d[k].map((a) => (a.id === x.id ? item : a)) : [...d[k], item],
    });
  }
  function remove(i, x) {
    if (i === 1) return setReview({ member: x, rev: state.rev });
    if (
      i === 6 &&
      prompt("Digite APAGAR para remover o acesso de " + x.email) !== "APAGAR"
    )
      return;
    if (
      i === 2 &&
      (d.money.some((t) => t.event === x.id) ||
        d.budgets.some((t) => t.event === x.id))
    )
      return E(
        "Desvincule os lançamentos e orçamentos antes de excluir o evento.",
      );
    if (confirm("Excluir este registro permanentemente?"))
      save(
        { ...d, [keys[i]]: d[keys[i]].filter((a) => a.id !== x.id) },
        i === 6 ? "APAGAR" : undefined,
      );
  }
  const btn = (i, t = "Adicionar " + sing[i]) => (
    <button className="primary" onClick={() => open(i)}>
      <Plus size={17} />
      {t}
    </button>
  );
  const attendanceLabel = (id) => {
    const n = lists.filter((e) => e.marks?.[id] === "Presente").length;
    return n === 1 ? "1 presença" : n + " presenças";
  };
  const row = (i, x, content) => (
    <div className="row" key={x.id}>
      {content}
      {(i === 1 ? admin : i === 5 ? r.finance : edit) && i > 0 && (
        <>
          <button title="Editar" aria-label={i===1?"Editar "+x.name:"Editar"} onClick={() => i===2&&d.sessions?.some(s=>s.id===x.id)?go(15,x):open(i, x)}>
            <Pencil />
          </button>
          <button title="Excluir" aria-label={i===1?"Excluir "+x.name:"Excluir"} onClick={() => remove(i, x)}>
            <Trash2 />
          </button>
        </>
      )}
    </div>
  );
  const empty = (t) => <p className="empty">{t}</p>;
  const agenda = (list, check = false) =>
    list.length
      ? list.map((e) => {
          const count = Object.values(e.marks || {}),
            info = (
              <>
                <div className="date">
                  {e.date.slice(-2)}
                  <small>
                    {fmt(e.date, { month: "short" }).replace(".", "")}
                  </small>
                </div>
                <div className="grow">
                  <b>{e.name}</b>
                  <small>
                    {check ? fmt(e.date) : fmt(e.date, { weekday: "long" })} ·{" "}
                    {e.time || "Horário a definir"} {e.place && " · " + e.place}
                  </small>
                  {e.type && <small>{e.type}</small>}
                  {e.note && <small className="agendaNote">{e.note}</small>}
                  {!check && e.status && (
                    <span className="tag">{e.status}</span>
                  )}
                </div>
              </>
            );
          return check ? (
            <div className="row" key={e.id}>
              {info}
              {d.sessions?.some(s=>s.list===e.id)?<button onClick={()=>go(15,d.sessions.find(s=>s.list===e.id))}>Ficha</button>:call && (
                <button aria-label="Editar reunião" onClick={() => open(10, e)}>
                  <Pencil />
                </button>
              )}
              {edit && !d.sessions?.some(s=>s.list===e.id) && (
                <button
                  aria-label="Excluir lista"
                  onClick={() => {
                    if (
                      confirm(
                        "Excluir esta lista e os registros de presença dela?",
                      )
                    )
                      save({
                        ...d,
                        lists: d.lists.filter((x) => x.id !== e.id),
                      });
                  }}
                >
                  <Trash2 />
                </button>
              )}
              {call ? (
                <button className="soft" onClick={() => open(3, e)}>
                  {count.length
                    ? count.filter((s) => s === "Presente").length +
                      "/" +
                      count.length +
                      " presentes · Editar"
                    : "Fazer chamada"}
                </button>
              ) : (
                <b>{e.marks?.[mid] || "Sem registro"}</b>
              )}
              <Attendance e={e} />
            </div>
          ) : page === 0 ? (
            <button
              className="row wide"
              key={e.id}
              onClick={() => {
                go(2);
                H(e.date.slice(0, 7));
                D(e.date);
              }}
            >
              {info}
              <ChevronRight />
            </button>
          ) : (
            row(
              2,
              e,
              <>
                {info}
                {(r.call||d.sessions?.some(s=>s.id===e.id))&&e.status!=="Cancelado"&&<button className="soft" onClick={()=>go(15,e)}>Ficha</button>}
                <RSVP e={e} />
              </>,
            )
          );
        })
      : empty("Nenhum evento neste período.");
  const header = (t, i) => (
    <header>
      <h2>{t}</h2>
      <button onClick={() => go(i)}>
        Ver {i === 2 ? "calendário" : "membros"} <ArrowRight />
      </button>
    </header>
  );
  const nav = (i) => {
    const Icon = icons[i];
    return (
      <button
        key={i}
        aria-current={page === i ? "page" : undefined}
        className={page === i ? "selected" : ""}
        onClick={() => go(i)}
      >
        <Icon />
        {labels[i]}
      </button>
    );
  };
  const find = (s) => norm(s).includes(norm(q)),
    search = (
      <input
        type="search"
        placeholder={
          page === 5 ? "Buscar lançamento ou membro…" : "Buscar por nome ou ID…"
        }
        value={q}
        onChange={(e) => Q(e.target.value)}
      />
    );
  const cohorts = [...new Set(d.members.map((m) => m.cohort).filter(Boolean))]
    .sort()
    .reverse();
  const group = d.members.filter((m) => eligible(m, cohort));
  const roster = d.members
    .filter(
      (m) =>
        (!cohort || m.cohort === cohort) &&
        find(
          [
            m.name,
            m.demolay,
            m.position,
            m.grade,
            m.cohort,
            admin ? d.access.find((a) => a.member === m.id)?.email : "",
          ].join(" "),
        ),
    )
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const entries = d.money
    .filter(
      (m) =>
        (filter === "Todos" || m.type === filter || m.paid === filter) &&
        find(
          [m.name, m.type, m.month, m.member ? name(m.member) : ""].join(" "),
        ),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  const first = date(month + "-01"),
    move = (n) => {
      H(
        new Date(Date.UTC(first.getFullYear(), first.getMonth() + n, 1))
          .toISOString()
          .slice(0, 7),
      );
      D("");
    };
  return (
    <Portal.Provider
      value={{
        load,
        r,
        state,
        d,
        labels,
        name,
        run,
        upload,
        mid,
        person,
        selectPerson,
        setPaper,
        paper,
        theme,
        setTheme,
        install,
        mute,
        toggle,
        alerts,
        go,
        menu: N,
        page,
        save,
      }}
    >
      <Papers />
      <Mobile />
      {toast && (
        <div role="status" className="toast">
          {toast}
        </div>
      )}
      <div className="top">
        <button aria-label="Abrir menu" onClick={() => N(true)}>
          <Menu />
        </button>
        Capítulo Pelotas nº 03
        <Tools />
      </div>
      {menu && <div className="shade" onClick={() => N(false)} />}
      <aside className={menu ? "visible" : ""}>
        <div className="brand">
          <img src="/brasao.svg" alt="" />
          <div>
            Pelotas nº 03<small>ORDEM DEMOLAY</small>
          </div>
        </div>
        <label>Capítulo</label>
        {[0, 2, 15, 3, 1, 9].map(nav)}
        {r.council&&nav(18)}
        {r.triad&&nav(16)}
        <label>Ferramentas</label>
        {[11, 5, 4].map(nav)}
        <hr />
        {nav(7)}
        {nav(12)}
        {admin && nav(6)}
        <div className="profile">
          <span>{(state.initialName || email).slice(0, 2).toUpperCase()}</span>
          <div>
            {role}
            <small>{email}</small>
          </div>
        </div>
      </aside>
      {active.some(m=>m.id===mid)&&<PushWelcome key={mid} member={mid}/>}
      <main key={page} className={"screen03 view" + page}>
        <div className="bar03">
          <div>
            <small>Portal dos membros</small>
            <ChevronRight />
            <b>{labels[page]}</b>
          </div>
          <Tools />
        </div>
        {page===0&&<Featured pin={d.featured} go={go}/>}
        {page===0&&<InstallCard compact install={install}/>}
        {pending?.owner===email && r.call && <section>
          <h2>Chamada pendente</h2>
          <p>{pending.conflict?"A lista mudou ou não foi possível salvar. Confere as marcações antes de reenviar.":"Mantém esta aba aberta. A sincronização é automática quando a internet voltar."}</p>
          {pending.conflict&&<>{Object.entries(pending.marks).map(([id,v])=><p key={id}>{name(id)} · {v}</p>)}
          <button onClick={()=>{const l=d.lists.find(x=>x.id===pending.id);if(l)open(3,l)}}>Revisar lista atual</button></>}
          <button onClick={()=>{if(confirm("Descartar a chamada pendente deste aparelho?"))queueCall(null)}}>Descartar rascunho</button>
        </section>}
        <header className="title">
          <h1>{labels[page]}</h1>
          {page === 0 ? (
            <span>
              <CalendarDays />
              {fmt(today, {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </span>
          ) : (
            edit &&
            page <= 6 &&
            page !== 3 &&
            page !== 4 &&
            (page !== 1 || admin) &&
            (page !== 5 || r.finance) && (
              <div className="actions">
                {page === 2 && (
                  <button className="soft" onClick={() => open(9)}>
                    <Sparkles />
                    Importar PDF
                  </button>
                )}
                {page === 5 && btn(8, "Mensalidade")}
                {btn(page)}
              </div>
            )
          )}
        </header>
        {err && !modal && <p className="error">{err}</p>}
        {!page && (
          <>
            <Welcome events={next} />
            <div className="stats metric03">
              {[
                [Users, "Membros ativos", active.length, 1],
                [
                  ClipboardCheck,
                  call ? "Frequência geral" : "Minha frequência",
                  pct,
                  3,
                ],
                [CalendarDays, "Próximos eventos", next.length, 2],
                [Wallet, "Saldo em caixa", money(cash), 5],
              ]
                .filter(([, , , i]) => i !== 3 || call)
                .map(([Icon, t, v, i]) => (
                  <button key={t} onClick={() => go(i)}>
                    <span>
                      <Icon />
                    </span>
                    <small>{t}</small>
                    <h2>{typeof v === "number" ? <Counter value={v} /> : v}</h2>
                  </button>
                ))}
            </div>
            <Countdown events={next} />
            <div className="homeGrid">
              <section className="agenda03">
                {header("Próximos eventos", 2)}
                {next.length ? (
                  agenda(next.slice(0, 4))
                ) : (
                  <>
                    {" "}
                    {empty("Nenhum evento agendado.")}
                    {edit && btn(2, "Agendar evento")}
                  </>
                )}
              </section>
              <div className="homeRail">
                <MySpace />
                <button className="askV3" onClick={() => go(4)}>
                  <Sparkles />
                  <span>
                    IA Pelotas 03<small>Consultar o assistente</small>
                  </span>
                  <ArrowRight />
                </button>
              </div>
            </div>
          </>
        )}
        {page === 1 && admin && <JoinQueue />}
        {page === 1 && (
          <section className="roster03">
            <header>
              <h2>Membros cadastrados</h2>
              <small>
                {roster.length} de {d.members.length}
              </small>
            </header>
            <div className="cohortFilters">
              <label>Buscar membro<span className="findMember"><Search size={18}/>{search}</span></label>
              <label>
                Gestão de iniciação
                <select
                  value={cohort}
                  onChange={(e) => setCohort(e.target.value)}
                >
                  <option value="">Todas as gestões</option>
                  {cohorts.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
            </div>
            {admin && cohort && (
              <div className="batch03">
                <div>
                  <b>Gestão {cohort}</b>
                  <small>
                    {group.length} iniciático(s) ativo(s) em toda a gestão
                  </small>
                </div>
                <button
                  className="primary"
                  disabled={!group.length || busy}
                  onClick={() => setReview({ group, cohort, rev: state.rev })}
                >
                  Elevar gestão ({group.length})
                </button>
              </div>
            )}
            {admin && review && (
              <dialog
                className="confirm03"
                ref={(el) => {
                  if (el && !el.open) el.showModal();
                }}
                onCancel={() => setReview(null)}
              >
                <form
                  className="plain"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const v = Object.fromEntries(new FormData(e.currentTarget));
                    if (review.rev !== state.rev) {
                      setReview(null);
                      return Toast("Dados alterados. Confira novamente.");
                    }
                    const ok = review.member
                      ? await run("eraseMember", v, review.member.id)
                      : await run("elevate", {
                          ...v,
                          ids: review.group.map((m) => m.id),
                          cohort: review.cohort,
                        });
                    if (ok) {
                      setReview(null);
                      if (
                        review.member &&
                        d.members.filter((m) => m.cohort === cohort).length ===
                          1
                      )
                        setCohort("");
                    }
                  }}
                >
                  {review.member ? (
                    <>
                      <h2>Apagar {review.member.name}?</h2>
                      <p>
                        O cadastro e o vínculo de acesso serão removidos. O
                        histórico ficará sem identificação. Esta ação é
                        permanente.
                      </p>
                      <label>
                        Digite APAGAR para confirmar
                        <input
                          name="confirm"
                          required
                          pattern="APAGAR"
                          autoComplete="off"
                        />
                      </label>
                    </>
                  ) : (
                    <>
                      <h2>Elevação · {review.cohort}</h2>
                      <p>
                        Todos os iniciáticos ativos desta gestão passarão ao
                        Grau DeMolay, inclusive os que não aparecem na busca. Os
                        cargos serão mantidos.
                      </p>
                      <ul>
                        {review.group.map((m) => (
                          <li key={m.id}>
                            {m.name} · ID {m.demolay}
                          </li>
                        ))}
                      </ul>
                      <label>
                        Data da elevação
                        <input
                          type="date"
                          name="date"
                          required
                          max={today}
                          min={
                            review.group
                              .map((m) => m.joined || "")
                              .sort()
                              .at(-1) || undefined
                          }
                        />
                      </label>
                    </>
                  )}
                  {toast && <p role="status">{toast}</p>}
                  <div className="actions">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setReview(null)}
                    >
                      Cancelar
                    </button>
                    <button
                      disabled={busy}
                      className={review.member ? "danger03" : "primary"}
                    >
                      {review.member
                        ? "Apagar membro"
                        : "Confirmar elevação (" + review.group.length + ")"}
                    </button>
                  </div>
                </form>
              </dialog>
            )}
            {roster.map((m) =>
              row(
                1,
                m,
                <>
                  <span className="avatar03">
                    {m.photo ? (
                      <img
                        src={"/api?file=" + encodeURIComponent(m.photo)}
                        alt=""
                        loading="lazy"
                      />
                    ) : (
                      m.name
                        .trim()
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((x) => x[0])
                        .join("")
                        .toUpperCase()
                    )}
                  </span>
                  <div className="grow memberInfo">
                    <button className="linkname" onClick={() => go(7, m)}>{m.name}</button>
                    <small>ID DeMolay · {m.demolay || "Não informado"}</small>
                    {admin && <small>{d.access.find((a) => a.member === m.id)?.email || "Sem conta vinculada"}</small>}
                  </div>
                  <div className="memberGrade">
                    <b>{m.grade ? "Grau " + m.grade : "Grau não informado"}</b>
                    <small>Gestão {m.cohort || "não informada"}</small>
                  </div>
                  <div className="memberOffice">
                    <b>{m.position}</b>
                    <small><span className={m.status==="Ativo"?"active03":""}>{m.status}</span>
                    {call && " · " + attendanceLabel(m.id)}</small>
                  </div>
                </>,
              ),
            )}
            {!roster.length &&
              empty(
                d.members.length
                  ? "Nenhum membro encontrado."
                  : "Nenhum membro cadastrado.",
              )}
          </section>
        )}
        {page === 2 && (
          <div className="calendar03">
            <section>
              <header>
                <button aria-label="Mês anterior" onClick={() => move(-1)}>
                  <ChevronLeft />
                </button>
                <h2>
                  {fmt(month + "-01", { month: "long", year: "numeric" })}
                </h2>
                <button aria-label="Próximo mês" onClick={() => move(1)}>
                  <ChevronRight />
                </button>
              </header>
              <div className="cal">
                {"DSTQQSS".split("").map((s, i) => (
                  <b key={i}>{s}</b>
                ))}
                {Array.from(
                  {
                    length: new Date(
                      first.getFullYear(),
                      first.getMonth() + 1,
                      0,
                    ).getDate(),
                  },
                  (_, j) => {
                    const s = month + "-" + String(j + 1).padStart(2, "0");
                    return (
                      <button
                        key={s}
                        aria-label={
                          fmt(s, { day: "numeric", month: "long" }) +
                          " · " +
                          events.filter((e) => e.date === s).length +
                          " evento(s)"
                        }
                        aria-pressed={day === s}
                        style={
                          !j ? { gridColumnStart: first.getDay() + 1 } : {}
                        }
                        className={
                          s === day ? "selected" : s === today ? "soft" : ""
                        }
                        onClick={() => D(day === s ? "" : s)}
                      >
                        {j + 1}
                        {events.some((e) => e.date === s) && <i />}
                      </button>
                    );
                  },
                )}
              </div>
              <footer className="calFooter">
                <button
                  onClick={() => {
                    H(today.slice(0, 7));
                    D(today);
                  }}
                >
                  Hoje
                </button>
                <button onClick={() => D("")}>Ver mês inteiro</button>
              </footer>
            </section>
            <section>
              <header>
                <h2>{day ? fmt(day) : "Eventos do mês"}</h2>
                {day && edit && (
                  <button onClick={() => open(2, { date: day })}>
                    + Agendar neste dia
                  </button>
                )}
              </header>
              {agenda(
                events.filter((e) =>
                  day ? e.date === day : e.date.startsWith(month),
                ),
              )}
            </section>
          </div>
        )}
        {page === 3 && <Stats />}
        {page === 3 && (
          <section>
            <header>
              <h2>{call ? "Listas de presença" : "Minhas presenças"}</h2>
              {call && (
                <button className="primary" onClick={() => open(10)}>
                  <Plus />
                  Nova lista
                </button>
              )}
            </header>
            {call && (
              <p>
                Crie uma lista a partir do informativo ou preencha os dados da
                reunião manualmente.
              </p>
            )}
            {lists.length
              ? agenda([...lists].reverse(), true)
              : empty("Nenhuma lista de presença criada.")}
          </section>
        )}
        {page === 4 && (
          <Assistant
            history={chat}
            A={setChat}
            state={state}
            change={() => load().catch((x) => E(x.message))}
          />
        )}
        {page === 5 && (
          <>
            <section className="balance03">
              <small>Saldo geral do caixa</small>
              <h1>{money(cash)}</h1>
              <p>
                Mensalidades pendentes{" "}
                {money(
                  d.money
                    .filter((x) => x.paid === "Pendente")
                    .reduce((s, x) => s + Number(x.value), 0),
                )}
              </p>
            </section>
            <Finance />
            <section>
              <h2>
                {edit ? "Movimentações e mensalidades" : "Minhas mensalidades"}
              </h2>
              <div className="actions">
                {edit && search}
                <select value={filter} onChange={(e) => F(e.target.value)}>
                  {(edit
                    ? [
                        "Todos",
                        "Receita",
                        "Despesa",
                        "Mensalidade",
                        "Pendente",
                        "Pago",
                      ]
                    : ["Todos", "Pendente", "Pago"]
                  ).map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </div>
              {entries.map((m) =>
                row(
                  5,
                  m,
                  <>
                    <div className="grow">
                      <b>
                        {m.member ? name(m.member) + " · " + m.month : m.name}
                      </b>
                      <small>
                        {m.type} · {fmt(m.date)} {m.paid}
                      </small>
                    </div>
                    <b>
                      {m.type === "Despesa" ? "− " : ""}
                      {money(+m.value)}
                    </b>
                    {r.finance && m.paid === "Pendente" && (
                      <button
                        className="soft"
                        onClick={() =>
                          open(5, { ...m, paid: "Pago", date: today })
                        }
                      >
                        Dar baixa
                      </button>
                    )}
                    <Payment m={m} />
                  </>,
                ),
              )}
              {!entries.length && empty("Nenhum lançamento encontrado.")}
            </section>
          </>
        )}
        {page===13&&<Notices state={state}/>}
        {page === 6 && admin && (
          <>
            {state.manageAdmins&&<AdminAccounts email={email}/>}
            <PinEditor pin={d.featured} run={run} busy={busy}/>
            <Notices history state={state}/>
            <AdminExtra />
            <CloudSetup
              state={state}
              change={() => load().catch((x) => E(x.message))}
            />
            <section>
              <header>
                <h2>Gestão {d.term}</h2>
                <button onClick={() => open(7, d)}>Editar período</button>
              </header>
              <p>
                O período identifica o painel. Alterá-lo preserva os dados e os
                acessos.
              </p>
              <Exports data={d} name="capitulo-03" label="Dados atuais"/>
            </section>
            <section>
              <h2>Permissões de acesso</h2>
              <p>
                Aprove a ficha enviada com a conta Google do membro. Para vincular manualmente, use o Gmail verificado dele.
              </p>
              <p>
                O administrador gerencia os membros. Conselheiros e Tesoureiro
                recebem acesso à diretoria e ao caixa. Orador e Hospitaleiro têm
                acesso de membro. Mudanças de cargo atualizam os acessos
                vinculados. O Escrivão gerencia listas independentes do
                calendário. Só o Tesoureiro e o administrador editam o caixa.
                Membros consultam agenda, cadastro dos membros, saldo e seus
                próprios registros.
              </p>
              <div className="row">
                <ShieldCheck /> {email} · Administrador
              </div>
              {d.access.map((a) =>
                row(
                  6,
                  a,
                  <div className="grow">
                    <b>
                      {name(a.member)} · {a.role}
                    </b>
                    <small>{a.email}</small>
                  </div>,
                ),
              )}
            </section>
          </>
        )}

        {page===16&&r.triad&&<Monthly {...{state,go,open}}/>}
        {page===18&&r.council&&<Council key={d.term} d={d} go={go}/>}
        {page===17&&<MyFees d={d} mid={mid}/>}
        {page>=16?null:page===15?<Gatherings {...{d,r,run,open,go,setPaper,busy}} selected={meeting} choose={id=>{chooseMeeting(id);window.scrollTo(0,0)}}/>:<Extra />}
      </main>
      {modal?.i === 9 && (
        <Importer
          year={Number(d.term.slice(0, 4)) || 2027}
          events={events}
          ai={state.ai}
          busy={busy}
          err={err}
          close={() => M(null)}
          save={(list) => {
            if (list.length) H(list[0].date.slice(0, 7));
            save({ ...d, events: [...events, ...list] });
          }}
        />
      )}
      {modal?.i === 10 && (
        <Meeting
          seed={modal.x}
          year={Number(d.term.slice(0, 4)) || 2027}
          lists={lists}
          ai={state.ai}
          close={() => M(null)}
          busy={busy}
          err={err}
          save={(item) =>
            save({
              ...d,
              lists: modal.x.id
                ? lists.map((x) => (x.id === item.id ? item : x))
                : [...lists, item],
            })
          }
        />
      )}
      {modal && modal.i !== 10 && modal.i !== 9 && (
        <div className="overlay">
          <form onSubmit={submit}>
            <header>
              <h2>
                {modal.i === 3
                  ? "Chamada · " + modal.x.name
                  : modal.i === 7
                    ? "Período da gestão"
                    : modal.i === 8
                      ? "Lançar mensalidade"
                      : (modal.x.id ? "Editar " : "Adicionar ") + sing[modal.i]}
              </h2>
              <button type="button" onClick={() => M(null)}>
                <X />
              </button>
            </header>
            {(() => {
              const { i, x } = modal,
                field = (
                  key,
                  title,
                  type = "text",
                  def = "",
                  optional = false,
                ) => (
                  <label>
                    {title}
                    {Array.isArray(type) ? (
                      <select name={key} required defaultValue={x[key] ?? def}>
                        <option disabled value="">
                          Selecione
                        </option>
                        {type.map((o) =>
                          Array.isArray(o) ? (
                            <option key={o[0]} value={o[0]}>
                              {o[1]}
                            </option>
                          ) : (
                            <option key={o}>{o}</option>
                          ),
                        )}
                      </select>
                    ) : (
                      <input
                        name={key}
                        type={type}
                        maxLength={100}
                        required={!optional}
                        defaultValue={x[key] ?? def}
                        min={key === "value" ? 0.01 : 0}
                        max={key === "progress" ? 100 : undefined}
                        step={key === "value" ? 0.01 : undefined}
                      />
                    )}
                  </label>
                ),
                members = d.members.map((m) => [m.id, m.name]);
              switch (i) {
                case 1:
                  return (
                    <>
                      {field("name", "Nome completo")}
                      {field("demolay", "ID DeMolay")}
                      {field(
                        "grade",
                        "Grau",
                        ["Iniciático", "DeMolay", "Sênior"],
                        "",
                      )}
                      {field("cohort", "Gestão de iniciação (ex. 2026/2)")}{" "}
                      {field("joined", "Iniciação", "date", "", true)}
                      {field("elevated", "Elevação", "date", "", true)}
                      {x.id ? (
                        field(
                          "position",
                          "Cargo administrativo",
                          positions,
                          "Sem cargo",
                        )
                      ) : (
                        <input
                          type="hidden"
                          name="position"
                          value="Sem cargo"
                        />
                      )}
                      <small>
                        Todo novo membro começa sem cargo. A administração pode
                        atribuir um cargo depois.
                      </small>
                      {field(
                        "status",
                        "Situação",
                        ["Ativo", "Sênior", "Inativo"],
                        "Ativo",
                      )}
                    </>
                  );
                case 2:
                  return (
                    <>
                      {field("name", "Nome do evento")}
                      {field("date", "Data", "date", today)}
                      {field("time", "Horário (opcional)", "time", "", true)}
                      {field("place", "Local (opcional)", "text", "", true)}
                      {field("placeState","Local informado",["Confirmado","Provisório"],"Confirmado")}
                      {field(
                        "type",
                        "Tipo de evento (opcional)",
                        "text",
                        "",
                        true,
                      )}
                      {field(
                        "status",
                        "Situação",
                        ["Pré-agendado", "Confirmado"],
                        "Pré-agendado",
                      )}
                      {field("note", "Observações", "text", "", true)}
                    </>
                  );
                case 3:
                  return d.members.some(
                    (m) => m.status === "Ativo" || x.marks?.[m.id],
                  )
                    ? d.members
                        .filter((m) => m.status === "Ativo" || x.marks?.[m.id])
                        .map((m) => (
                          <label key={m.id}>
                            {m.name}
                            <select
                              name={m.id}
                              defaultValue={x.marks?.[m.id] || ""}
                            >
                              <option value="">Sem registro</option>
                              <option>Presente</option>
                              <option>Ausente</option>
                              <option>Justificada</option>
                            </select>
                          </label>
                        ))
                    : empty("Não há membros ativos para esta chamada.");
                case 5:
                case 8:
                  return (
                    <>
                      {i === 8 || x.type === "Mensalidade" ? (
                        <>
                          {field(
                            "member",
                            "Membro",
                            i === 8
                              ? [["all", "Todos os ativos"], ...members]
                              : members,
                          )}
                          {field(
                            "month",
                            "Competência",
                            "month",
                            today.slice(0, 7),
                          )}
                          {field(
                            "paid",
                            "Situação",
                            ["Pendente", "Pago"],
                            "Pendente",
                          )}
                        </>
                      ) : (
                        <>
                          {field(
                            "type",
                            "Tipo",
                            ["Receita", "Despesa"],
                            "Receita",
                          )}
                          {field("name", "Descrição")}
                        </>
                      )}
                      {field(
                        "fund",
                        "Fundo",
                        ["Caixa", "Fundo patrimonial"],
                        "Caixa",
                      )}
                      {field(
                        "event",
                        "Evento",
                        [
                          ["none", "Sem vínculo"],
                          ...events.map((e) => [
                            e.id,
                            fmt(e.date) + " · " + e.name,
                          ]),
                        ],
                        "none",
                      )}
                      {field("value", "Valor individual (R$)", "number")}
                      {field(
                        "date",
                        "Data do lançamento ou pagamento",
                        "date",
                        today,
                      )}
                    </>
                  );
                case 6:
                  return (
                    <>
                      {field("member", "Membro", members)}
                      {field("email", "E-mail de acesso", "email")}
                      <p>O acesso segue o cargo do membro selecionado.</p>
                    </>
                  );
                case 7:
                  return field("term", "Gestão");
              }
            })()}
            {err && <p className="error">{err}</p>}
            <button className="primary" disabled={busy}>
              {busy ? "Salvando…" : modal.i===3&&!navigator.onLine?"Guardar para sincronizar":"Salvar"}
            </button>
          </form>
        </div>
      )}
    </Portal.Provider>
  );
}
