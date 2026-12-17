import {Exports,BinAction,Trash} from "./archive";
import {attendanceReport,backupReport} from "./reports.js";
import {InstallCard,PushCard} from "./mobile";
import {compose,kinds,wordFile,numberLine,foot} from "./documents.js";
import { Exit } from "./entry";
import { frequency, frequencyCsv, overview, cashSeries, isMeeting, upcoming } from "./insights";
import { grades, keyID, registration } from "./registration";
import { createContext, useContext, useState, useEffect } from "react";
import {
  RefreshCw,
  Search,
  Bell,
  Download,
  ArrowRight,
  Plus,
  Check,
  FileText,
  Users,
  CalendarDays,
  BookOpen,
  Sparkles,
  ChevronRight,
  Printer,
  ShieldCheck,
  Settings,
  Menu,
  House,
  ClipboardCheck,
  UserRound,
  Cake,
  Wallet,
  IdCard,
  PenLine,
  Clock,
  MapPin,
} from "lucide-react";
import { positions } from "./permissions";
import {
  br,
  when,
  initials,
  marks,
  percent,
  report,
  pix,
  income,
  today,
  monthNow,
} from "./core";
import { readFile, parseEvents, norm } from "./reader";
import { ready, generate } from "./local";
import qr from "./qr.mjs";
export const Portal = createContext(null);
const use = () => useContext(Portal),
  values = (e) => Object.fromEntries(new FormData(e.target)),
  asset = (id) => "/api?file=" + encodeURIComponent(id);
const stamp = (s) =>
  new Date(s).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
export async function api(body) {
  const form = body instanceof FormData;
  const r = await fetch("/api", {
    method: "POST",
    headers: {
      "x-capitulo": "03",
      ...(!form ? { "Content-Type": "application/json" } : {}),
    },
    body: form ? body : JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok)
    throw Error(j.error || "Não foi possível salvar. Atualize o portal.");
  return j;
}
async function portrait(file) {
  if (
    file.size > 10e6 ||
    !["image/jpeg", "image/png", "image/webp"].includes(file.type)
  )
    throw Error("Escolhe um JPG, PNG ou WebP de até 10 MB.");
  const img = await createImageBitmap(file).catch(() => null);
  if (!img) throw Error("Não foi possível abrir a foto.");
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 320;
  const ctx = canvas.getContext("2d"),
    side = Math.min(img.width, img.height);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, 320, 320);
  ctx.drawImage(
    img,
    (img.width - side) / 2,
    (img.height - side) / 2,
    side,
    side,
    0,
    0,
    320,
    320,
  );
  img.close();
  const url = canvas.toDataURL("image/jpeg", 0.8);
  return url.length < 100000 ? url : canvas.toDataURL("image/jpeg", 0.55);
}
export function Apply({
  email,
  pending,
  initialName = "",
  preview = false,
  onSent,
}) {
  const [saved, save] = useState(pending),
    [picture, pic] = useState(pending?.picture || ""),
    [editing, edit] = useState(!pending),
    [msg, M] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <section className={"signup03" + (preview ? " demo03" : "")}>
      <img width="62" className="goldSeal" src="/brasao.svg" alt="Brasão" />{" "}
      <small>Capítulo Pelotas nº 03</small>
      {!editing ? (
        <>
          <h2>Cadastro em análise</h2>
          <p>
            {saved.fullname}, tua solicitação foi enviada para a administração.
            O acesso será liberado após a conferência do ID DeMolay.
          </p>
          <div className="actions">
            <button className="primary" onClick={() => location.reload()}>
              Verificar aprovação
            </button>
            <button onClick={() => edit(true)}>Editar dados</button>
          </div>
        </>
      ) : (
        <>
          <h2>{saved ? "Editar solicitação" : "Completar cadastro"}</h2>
          <p>Confere teu e-mail e preenche os dados para solicitar acesso.</p>
          <form
            className="plain"
            onSubmit={async (e) => {
              e.preventDefault();
              if (preview || busy) return;
              const v = values(e);
              v.birthday = v.birthday.trim().split("/").reverse().join("-");
              try {
                v.picture = picture;
                registration(v);
                setBusy(true);
                save(await api({ ...v, action: "apply" }));
                onSent?.();
                M("");
                edit(false);
              } catch (err) {
                M(err.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <fieldset>
              <legend>Dados obrigatórios</legend>
              <label>
                E-mail do login
                <input readOnly value={email || "membro@exemplo.com"} />
              </label>
              <label>
                Nome completo
                <input
                  name="name"
                  autoComplete="name"
                  required
                  maxLength={100}
                  defaultValue={saved?.fullname || initialName}
                />
              </label>
              <label>
                ID DeMolay
                <input
                  name="code"
                  required
                  maxLength={40}
                  defaultValue={saved?.code}
                />
              </label>
              <label>
                Grau
                <select name="grade" required defaultValue={saved?.grade || ""}>
                  <option value="">Selecionar</option>
                  {grades.map((g) => (
                    <option key={g} value={g}>
                      Grau {g}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Gestão de iniciação
                <input
                  name="cohort"
                  placeholder="2026/2"
                  defaultValue={saved?.cohort || ""}
                  required
                  pattern="[0-9]{4}/[12]"
                  maxLength={6}
                  title="Ano e semestre, como 2026/2"
                />
              </label>
              <label>
                Aniversário (dia/mês)
                <input
                  required
                  name="birthday"
                  placeholder="DD/MM"
                  inputMode="numeric"
                  maxLength={5}
                  onInput={(e) => {
                    const n = e.target.value.replace(/\D/g, "").slice(0, 4);
                    e.target.value =
                      n.length > 2 ? n.slice(0, 2) + "/" + n.slice(2) : n;
                  }}
                  defaultValue={saved?.birthday?.split("-").reverse().join("/")}
                />
              </label>
            </fieldset>
            <fieldset>
              <legend>Dados opcionais</legend>
              <div>
                <label>
                  Foto de perfil
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={busy}
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      e.target.value = "";
                      setBusy(true);
                      M("");
                      try {
                        pic(await portrait(f));
                      } catch (err) {
                        M(err.message);
                      } finally {
                        setBusy(false);
                      }
                    }}
                  />
                </label>
                <small>JPG, PNG ou WebP até 10 MB</small>
                {picture && (
                  <div className="actions">
                    <img className="face" src={picture} alt="Prévia da foto" />
                    <button type="button" onClick={() => pic("")}>
                      Remover foto
                    </button>
                  </div>
                )}
              </div>
              <label>
                Data de iniciação
                <input
                  type="date"
                  name="joined"
                  max={today()}
                  defaultValue={saved?.joined}
                />
              </label>
            </fieldset>
            <small>
              Após a aprovação, os membros podem consultar teu perfil, incluindo
              o ID, o aniversário e os dados opcionais. O e-mail fica restrito à
              administração.
            </small>
            {msg && (
              <p className="error" role="alert">
                {msg}
              </p>
            )}
            <button className="primary" disabled={preview || busy}>
              {preview
                ? "Prévia sem envio"
                : busy
                  ? "Enviando…"
                  : saved
                    ? "Atualizar solicitação"
                    : "Solicitar acesso"}
            </button>
          </form>
        </>
      )}
      {!preview && !onSent && <Exit>Usar outra conta</Exit>}
    </section>
  );
}
export function notifications(d, r, mid, requests = []) {
  const items = [];
  if (r.admin && requests.length)
    items.push([
      requests.length === 1
        ? "1 cadastro aguardando aprovação"
        : requests.length + " cadastros aguardando aprovação",
      1,
    ]);
  for (const e of d.events.filter(
    (e) =>
      upcoming(e) && Date.parse(e.date) - Date.parse(today()) <= 7 * 86400000,
  ))
    items.push([when(e.date) + " · " + e.name, 2, e]);
  for (const m of d.members) {
    if (m.status === "Ativo" && m.birthday?.slice(0, 2) === today().slice(5, 7))
      items.push(["Aniversário de " + m.name + " · " + when(m.birthday), 7, m]);
    if (
      (m.id === mid || r.call) &&
      marks(d, m.id).slice(0, 2).join("/") === "Ausente/Ausente"
    )
      items.push(["Duas faltas consecutivas · " + m.name, 3]);
  }
  if (r.manage)
    items.push(["Relatório mensal disponível · " + when(monthNow()), 5]);
  if (r.finance && d.money.some((m) => m.proof && m.paid === "Pendente"))
    items.push(["Comprovantes aguardando análise", 5]);
  if (
    r.call &&
    d.responses.some((x) => x.op === "reason" && x.status === "Pendente")
  )
    items.push(["Justificativas para revisar", 3]);
  if (mid && d.money.some((m) => m.member === mid && m.paid === "Pendente"))
    items.push(["Você tem mensalidades pendentes", 5]);
  return items;
}
export function Tools() {
  const { go, menu, alerts, mute } = use();
  return (
    <div className="tools">
      <button aria-label="Buscar no portal" onClick={() => go(14)}>
        <Search />
        <span>
          Buscar <kbd>Ctrl K</kbd>
        </span>
      </button>
      <button aria-label="Notificações" onClick={() => go(13)}>
        <Bell />
        {!mute && alerts.length > 0 && <em>{alerts.length}</em>}
      </button>
      <button aria-label="Configurações" onClick={() => go(12)}>
        <Settings />
      </button>
    </div>
  );
}
export function Mobile() {
  const { go, menu, page } = use();
  return (
    <nav className="mobile">
      {[
        [0, House, "Início"],
        [2, CalendarDays, "Agenda"],
        [3, ClipboardCheck, "Presenças"],
        [7, UserRound, "Perfil"],
        [-1, Menu, "Mais"],
      ].map(([i, I, t]) => (
        <button
          aria-current={page === i ? "page" : undefined}
          className={
            page === i || (i === -1 && ![0, 2, 3, 7].includes(page))
              ? "current"
              : ""
          }
          key={i}
          onClick={() => (i < 0 ? menu(true) : go(i))}
        >
          <I />
          {t}
        </button>
      ))}
    </nav>
  );
}
export function Papers() {
  const { paper, setPaper } = use();
  if (!paper) return null;
  const doc=paper[2] || {title:paper[0],text:paper[1],kind:"Documento"};
  async function downloadWord(){
    try {
      const res=await fetch("/logo.jpeg");
      if(!res.ok)throw Error();
      const file=wordFile(doc,new Uint8Array(await res.arrayBuffer()));
      const a=document.createElement("a");
      a.download=(doc.kind+"-"+(doc.serial||"minuta")).replaceAll("/","-")+".docx";
      a.href=URL.createObjectURL(new Blob([file],{type:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"}));
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    }catch{alert("Não foi possível gerar o Word. Confira a conexão e tente de novo.")}
  }
  return (
    <div className="overlay">
      <section className="sheet">
        <header>
          <button onClick={() => setPaper(null)}>Fechar</button>
          <button onClick={downloadWord}><Download/>Word</button>
          <button className="primary" onClick={() => window.print()}>
            <Printer />
            Imprimir / Salvar PDF
          </button>
        </header>
        <div className="letter">
          <img src="/logo.jpeg" width="76" />
          <small>ORDEM DEMOLAY • PELOTAS</small>
          <h2>Capítulo Pelotas nº 03</h2>
          {paper[2] && <div style={{textAlign:"center",color:"#895d18",borderTop:"1px solid #baa06b",marginTop:16}}>{numberLine(doc)}</div>}
          <h1 style={{textAlign:"center",overflowWrap:"anywhere"}}>{paper[0]}</h1>
          <div style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere",textAlign:doc.kind==="Certificado"?"center":"left"}}>{paper[1]}</div>
          {paper[2]&&<div style={{marginTop:32,borderTop:"1px solid #baa06b",textAlign:"center",fontSize:12}}>{foot}</div>}
        </div>
      </section>
    </div>
  );
}
function Action({ children, onClick, primary = false }) {
  return (
    <button
      className={primary ? "primary" : "soft"}
      type="button"
      onClick={onClick}
    >
      {children}
    </button>
  );
}
function Person({ id }) {
  const { d } = use();
  const m = d.members.find((x) => x.id === id);
  return m?.photo ? (
    <img className="face" src={asset(m.photo)} alt="" />
  ) : (
    <span className="face">{initials(m?.name) || "03"}</span>
  );
}
function Upload({ kind, id }) {
  const { upload } = use();
  return (
    <label className="attach">
      {kind === "photo" ? "Alterar foto" : "Enviar comprovante"}
      <input
        type="file"
        accept={
          "image/png,image/jpeg,image/webp" +
          (kind === "proof" ? ",application/pdf" : "")
        }
        onChange={(e) => {
          if (e.target.files[0]) upload(kind, id, e.target.files[0]);
          e.target.value = "";
        }}
      />
    </label>
  );
}
const fields = {
  teams: [
    ["title", "Nome da comissão"],
    ["leader", "Presidente", "people"],
    ["people", "Integrantes", "multi"],
  ],
  budgets: [
    ["title", "Descrição"],
    ["event", "Evento", "events"],
    ["value", "Valor previsto (R$)", "number"],
  ],
  history: [
    ["title", "Honraria ou registro"],
    ["member", "Membro", "people"],
    ["date", "Data", "date"],
  ],
  docs: [
    ["title", "Título"],
    [
      "kind",
      "Tipo",
      [...kinds, "Relatório", "Material"],
    ],
    ["level", "Visibilidade", ["Secretaria", "Administrador", "Todos"]],
    ["text", "Conteúdo", "area"],
  ],
};
function Editor({ kind, initial = {}, label, expanded = false }) {
  const { d, run, r } = use();
  return (
    <details className="editor" open={expanded || undefined}>
      <summary>{label}</summary>
      <form
        className="plain"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = e.target,
            v = values(e);
          if (kind === "teams")
            v.people = new FormData(f).getAll("people").join(",");
          if (await run("record", v, initial.id, kind)) {
            f.reset();
            f.parentElement.open = false;
          }
        }}
      >
        {fields[kind].map(([key, title, type]) => {
          const options = Array.isArray(type)
            ? type
                .filter((t) => t !== "Administrador" || r.admin)
                .map((t) => [t, t])
            : ["people", "multi", "teams", "events"].includes(type)
              ? d[type === "people" || type === "multi" ? "members" : type].map(
                  (m) => [m.id, m.name || m.title],
                )
              : null;
          const props = {
            name: key,
            required: type !== "url" && type !== "multi",
            defaultValue:
              initial[key] ?? (type === "date" ? today() : undefined),
          };
          return (
            <label key={key}>
              {title}
              {type === "multi" ? (
                <div className="choices">
                  {options.map(([id, t]) => (
                    <label className="consent" key={id}>
                      <input
                        type="checkbox"
                        name={key}
                        value={id}
                        defaultChecked={initial.people?.split(",").includes(id)}
                      />
                      {t}
                    </label>
                  ))}
                </div>
              ) : options ? (
                <select {...props}>
                  {options.map(([id, t]) => (
                    <option key={id} value={id}>
                      {t}
                    </option>
                  ))}
                </select>
              ) : type === "area" ? (
                <textarea {...props} maxLength={15000} />
              ) : (
                <input
                  {...props}
                  type={type || "text"}
                  step={type === "number" ? "0.01" : undefined}
                  min={type === "number" ? "0.01" : undefined}
                  maxLength={500}
                />
              )}
            </label>
          );
        })}
        <button className="primary">Salvar</button>
      </form>
    </details>
  );
}
function Edit({ k, x }) {
  const { run } = use();
  return (
    <div className="editorRow">
      <Editor kind={k} initial={x} label="Editar" />
      <button
        onClick={() =>
          confirm("Remover este registro?") && run("remove", {}, x.id, k)
        }
      >
        Remover
      </button>
    </div>
  );
}
function Profiles() {
  const { state, d, mid, r, run, name, setPaper, person, selectPerson } = use();
  const id = person || mid || (r.admin ? d.members[0]?.id : ""),
    m = d.members.find((x) => x.id === id);
  const can = r.admin || id === mid;
  return (
    <>
      <section>
        <header>
          <h2>Ficha capitular</h2>
          <select
            aria-label="Selecionar membro"
            value={id || ""}
            onChange={(e) => selectPerson(e.target.value)}
          >
            <option value="">Escolha um membro</option>
            {d.members.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </header>
        {!mid &&
          r.admin &&
          !state.requests.some((x) => x.email === state.email) && (
            <details>
              <summary>Completar minha ficha de membro</summary>
              <Apply
                email={state.email}
                initialName={state.initialName}
                onSent={() => location.reload()}
              />
            </details>
          )}
        {m && (
          <div className="split" key={id}>
            <div>
              <div className="identity chapterID">
                <header>
                  <img src="/brasao.svg" width="52" alt="" />
                  PELOTAS Nº 03
                </header>
                <Person id={id} />
                <h2>{m.name}</h2>
                <p>
                  {m.preferred && m.preferred + " · "}
                  {m.grade || "Grau não informado"} · {m.position} · Gestão{" "}
                  {m.cohort}
                </p>
                <header>
                  ID {m.demolay || "—"}
                  <span>{m.status}</span>
                </header>
              </div>
              <small>Identificação interna do Capítulo · Gestão {d.term}</small>
              {m.joined && m.joined <= today() && (
                <p>
                  {Math.round(
                    (Date.parse(today()) - Date.parse(m.joined)) / 86400000,
                  ).toLocaleString("pt-BR")}{" "}
                  dias desde a iniciação
                </p>
              )}
              {(mid === id || r.call) &&
                marks({ lists: d.lists.filter((l) => l.date <= today()) }, id)
                  .length > 0 && (
                  <p>
                    Frequência registrada ·{" "}
                    {percent(
                      marks(
                        { lists: d.lists.filter((l) => l.date <= today()) },
                        id,
                      ),
                    )}
                    %
                  </p>
                )}
              {can && (
                <div className="actions">
                  <Upload kind="photo" id={id} />
                  <Action
                    onClick={() =>
                      setPaper([
                        "Carteirinha interna",
                        <div>
                          <Person id={id} />
                          <h2>{m.name}</h2>ID {m.demolay} · {m.grade} ·{" "}
                          {m.position} · {m.status}
                        </div>,
                      ])
                    }
                  >
                    Imprimir
                  </Action>
                </div>
              )}
            </div>
            <div>
              <h2>Trajetória</h2>
              <p>{m.bio}</p>
              <p>
                Iniciação · {when(m.joined)}
                <br />
                Elevação · {when(m.elevated)}
              </p>
              {d.history
                .filter((h) => h.member === id)
                .map((h) => (
                  <p key={h.id}>
                    {when(h.date)} · {h.title}
                  </p>
                ))}
              {can && (
                <form
                  key={id}
                  className="plain"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const v = values(e);
                    v.birthday = v.birthday.split("/").reverse().join("-");
                    run("profile", v, id);
                  }}
                >
                  <label>
                    Sobre mim
                    <textarea name="bio" defaultValue={m.bio} maxLength={300} />
                  </label>
                  <label>
                    Aniversário (dia/mês)
                    <input
                      required
                      name="birthday"
                      placeholder="29/08"
                      pattern="(0[1-9]|[12][0-9]|3[01])/(0[1-9]|1[0-2])"
                      defaultValue={
                        m.birthday?.split("-").reverse().join("/") || ""
                      }
                    />
                  </label>
                  <button className="primary">Salvar perfil</button>
                </form>
              )}
            </div>
          </div>
        )}
        {r.admin && (
          <Editor
            kind="history"
            label="Registrar honraria ou acontecimento"
            initial={{ member: id }}
          />
        )}
      </section>
      <section>
        <h2>Organograma da gestão</h2>
        <div className="org">
          {positions.slice(1).map((pos) => {
            const x = d.members.find(
              (m) => m.position === pos && m.status === "Ativo",
            );
            return (
              <button
                disabled={!x}
                key={pos}
                onClick={() => {
                  selectPerson(x.id);
                  window.scrollTo(0, 0);
                }}
              >
                {pos}
                <small>{x?.name || "Vago"}</small>
              </button>
            );
          })}
        </div>
      </section>
      <section>
        <h2>Memória do Capítulo</h2>
        <div className="timeline">
          <p>29/08/1981 · Fundação e instalação em Pelotas</p>
          {d.archives
            .slice()
            .reverse()
            .map((x) => (
              <p key={x.rev}>
                {stamp(x.at)} · Encerramento da gestão {x.term}
              </p>
            ))}
          <p>Gestão {d.term} · Atual</p>
        </div>
      </section>
    </>
  );
}
function Boards() {
  const { r, d, name } = use(),
    k = "teams";
  return (
    <>
      <section>
        <h2>Comissões da gestão</h2>
        {r.boards && <Editor kind={k} label="Criar comissão" />}
        {!d.teams.length && <p>Nenhuma comissão cadastrada.</p>}
        {d[k].map((x) => (
          <div className="record" key={x.id}>
            <small>{stamp(x.created)}</small>
            <h2>{x.title}</h2>
            {
              <>
                <p>Presidente · {name(x.leader)}</p>
                <p>
                  Integrantes ·{" "}
                  {x.people.split(",").filter(Boolean).map(name).join(", ") ||
                    "A definir"}
                </p>
              </>
            }
            {r.boards && <Edit k={k} x={x} />}
          </div>
        ))}
      </section>
    </>
  );
}
export function RSVP({ e }) {
  const { d, mid, r, run, name } = use(),
    answers = d.responses.filter((x) => x.op === "rsvp" && x.id === e.id);
  return (
    <div className="full">
      {mid && upcoming(e) && (
        <select
          aria-label="Confirmar participação"
          value={answers.find((x) => x.member === mid)?.value || ""}
          onChange={(ev) => run("rsvp", { value: ev.target.value }, e.id)}
        >
          <option disabled value="">
            Confirmar participação
          </option>
          <option>Vou</option>
          <option>Talvez</option>
          <option>Não vou</option>
        </select>
      )}
      {r.call && answers.length > 0 && (
        <details>
          <summary>
            {answers.filter((x) => x.value === "Vou").length} confirmações
          </summary>
          {answers.map((x) => (
            <p key={x.member}>
              {name(x.member)} · {x.value}
            </p>
          ))}
        </details>
      )}
    </div>
  );
}
export function Attendance({ e }) {
  const { d, mid, r, run, name, setPaper } = use(),
    responses = d.responses.filter((x) => x.id === e.id),
    signed = responses.filter((x) => x.op === "sign"),
    present = e.marks?.[mid] === "Presente";
  return (
    <div className="full">
      {mid &&
        (present ? (
          signed.some((x) => x.member === mid) ? (
            <small>Presença assinada</small>
          ) : (
            <Action
              onClick={() => {
                const value = prompt(
                  "Confirme sua presença digitando seu nome completo. Esta é uma confirmação interna vinculada à sua conta.",
                );
                if (value) run("sign", { value }, e.id);
              }}
            >
              Assinar presença
            </Action>
          )
        ) : (
          <Action
            onClick={() => {
              const value = prompt("Motivo da ausência, sem dados sensíveis");
              if (value) run("reason", { value }, e.id);
            }}
          >
            Justificar ausência
          </Action>
        ))}
      {responses
        .filter((x) => x.op === "reason")
        .map((x) => (
          <div key={x.member}>
            <p>
              {name(x.member)} · {x.value} · {x.status}
            </p>
            {r.call && x.status === "Pendente" && (
              <div className="actions">
                {[true, false].map((a) => (
                  <Action
                    key={String(a)}
                    onClick={() =>
                      run("review", { member: x.member, approve: a }, e.id)
                    }
                  >
                    {a ? "Aceitar" : "Recusar"}
                  </Action>
                ))}
              </div>
            )}
          </div>
        ))}
      {r.call && (
        <button
          onClick={() =>
            setPaper([
              "Lista de presença",
              e.name +
                " · " +
                when(e.date) +
                " " +
                (e.time || "") +
                "\n" +
                (e.place || "") +
                "\n\n" +
                d.members
                  .filter((m) => m.status === "Ativo" || e.marks?.[m.id])
                  .map(
                    (m) =>
                      m.name +
                      " · " +
                      (e.marks?.[m.id] || "Sem registro") +
                      (e.marks?.[m.id] === "Presente" &&
                      signed.find((s) => s.member === m.id)
                        ? " · Confirmada em " +
                          stamp(signed.find((s) => s.member === m.id).at)
                        : ""),
                  )
                  .join("\n"),
            ])
          }
        >
          <Printer />
          Lista e assinaturas ({signed.length})
        </button>
      )}
    </div>
  );
}
export function Stats() {
  const {d,r,mid} = use();
  const [f,set] = useState({});
  const now = today().slice(0,7);
  const end = f.end || now;
  const a = frequency(d,r,mid,f);
  const {summary:s,series,delta} = a;
  const pct = n => n == null ? "—" : n+"%";
  const group = d.members.filter(m=>(!f.grade || m.grade===f.grade) && (!f.cohort || m.cohort===f.cohort));
  const cohorts = [...new Set(d.members.map(m=>m.cohort).filter(Boolean))].sort().reverse();
  const select = (label,key,options,all) => <label>{label}
    <select value={f[key]||""} onChange={e=>set({...f,id:"",[key]:e.target.value})}>
      <option value="">{all}</option>
      {options.map(([v,t])=><option key={v} value={v}>{t}</option>)}
    </select></label>;
  function download(){
    const url=URL.createObjectURL(new Blob([frequencyCsv(a)],{type:"text/csv;charset=utf-8"}));
    const link=document.createElement("a");
    link.href=url;
    link.download="frequencia-"+(f.recent?series[0].key:"inicio")+"-ate-"+end+".csv";
    link.click();
    setTimeout(()=>URL.revokeObjectURL(url),3000);
  }
  return <section className="freq03">
    <header><h2>{r.call?"Análise de frequência":"Minha frequência"}</h2>
      {!!s.total && <><Exports technical={false} name={"frequencia-"+end} label="Frequência" report={attendanceReport(a,(f.recent?series[0].key:"Início")+" até "+end)}/><button onClick={download}><Download/>CSV</button></>}
    </header>
    <div className="freqFilters">
      <label>Até o mês<input type="month" max={now} min="1900-01" value={end}
        onChange={e=>{const v=e.target.value;if(v>= "1900-01" && v<=now)set({...f,end:v})}}/></label>
      {select("Período","recent",[["6","Últimos 6 meses"]],"Desde o início")}
      {r.call && <>
        {select("Grau","grade",grades.map(g=>[g,g]),"Todos os graus")}
        {select("Gestão de iniciação","cohort",cohorts.map(c=>[c,c]),"Todas as gestões")}
        {select("Membro","id",group.sort((x,y)=>x.name.localeCompare(y.name,"pt-BR")).map(m=>[m.id,m.name]),"Todos os membros")}
      </>}
      {Object.values(f).some(Boolean) && <button onClick={()=>set({})}>Limpar filtros</button>}
    </div>
    {!s.total ? <p className="empty">{d.lists.length?"Sem registros para estes filtros.":"A análise aparece após a primeira chamada."}</p> : <>
      <div className="freqMetrics">
        {[[pct(s.rate),"Frequência"],[s.present,"Presenças"],[s.absent,"Faltas"],[s.justified,"Justificadas"]].map(([n,t])=>
          <div key={t}><b>{n}</b><small>{t}</small></div>)}
      </div>
      <small>{a.calls} {a.calls===1?"chamada":"chamadas"} · {s.total} registros. Justificadas entram no total. Sem marcação não conta.</small>
      <h3>Evolução mensal</h3>
      {series.map(x=><div className="freqLine" key={x.key}>
        <span>{when(x.key)}</span><progress max="100" value={x.rate??0} aria-label={when(x.key)+" · "+(x.total?pct(x.rate):"Sem dados")}/>
        <b>{pct(x.rate)}</b><small>{x.total?x.present+"/"+x.total:"—"}</small>
      </div>)}
      <p>{when(end)} em relação a {when(series[4].key)} · {delta==null?"Sem dados para comparar":(delta>0?"+":"")+delta+" p.p."}</p>
      {!!a.alerts.length && <div className="freqNotice">
        <b>Acompanhamento da diretoria</b>
        {a.alerts.map(({m,streak})=><div key={m.id}>{m.name} · {streak} faltas seguidas</div>)}
        <small>Últimas marcações do período. Uma justificativa interrompe a sequência.</small>
      </div>}
      {r.call && <details><summary>Por membro ({a.rows.length})</summary>
        {a.rows.map(x=><div className="freqPerson" key={x.m.id}>
          <div>{x.m.name}<small>{x.present} de {x.total} · {x.absent} faltas · {x.justified} justificadas</small></div>
          <b>{pct(x.rate)}</b></div>)}
      </details>}
    </>}
  </section>;
}
function Code({ payload }) {
  const q = qr(0, "M");
  q.addData(payload);
  q.make();
  const size = q.getModuleCount();
  let path = "";
  for (let i = 0; i < size; i++)
    for (let j = 0; j < size; j++)
      if (q.isDark(i, j)) path += "M" + j + " " + i + "h1v1h-1Z";
  return (
    <svg
      className="pix"
      viewBox={"-4 -4 " + (size + 8) + " " + (size + 8)}
      shapeRendering="crispEdges"
    >
      <path d={path} />
    </svg>
  );
}
export function Payment({ m }) {
  const { d, r, mid, run, setPaper, name } = use();
  if(m.type==="Despesa"&&r.finance)return <div className="full">{m.proof?<a href={asset(m.proof)}>Baixar comprovante</a>:<Upload kind="proof" id={m.id}/>}</div>;
  if (m.type !== "Mensalidade" || (!r.finance && m.member !== mid)) return null;
  const payload = d.settings.pix && pix(d.settings, m);
  return (
    <div className="full">
      {m.paid === "Pago" ? (
        <Action
          onClick={() =>
            setPaper([
              "Recibo de mensalidade",
              "Recebemos de " +
                name(m.member) +
                " o valor de " +
                br(m.value) +
                " referente à mensalidade de " +
                when(m.month) +
                ".\n\nData do pagamento · " +
                when(m.date) +
                "\nRegistro interno · " +
                m.id +
                "\n\nTesoureiro __________________________",
            ])
          }
        >
          Recibo em PDF
        </Action>
      ) : (
        <details>
          <summary>
            {m.proof ? "Comprovante enviado · analisar" : "Pix e comprovante"}
          </summary>
          {payload ? (
            <>
              <Code payload={payload} />
              <p>
                Confira o favorecido e o valor no banco antes de pagar. A baixa
                depende da conferência do Tesoureiro.
              </p>
              <textarea readOnly value={payload} />
              <Action onClick={() => navigator.clipboard.writeText(payload)}>
                Copiar Pix
              </Action>
            </>
          ) : (
            <p>A chave Pix ainda precisa ser configurada na tesouraria.</p>
          )}
          {m.proof ? (
            <>
              <a href={asset(m.proof)}>Baixar comprovante</a>
              {r.finance && (
                <div className="actions">
                  {[true, false].map((a) => (
                    <Action
                      key={String(a)}
                      onClick={() =>
                        confirm(
                          a
                            ? "Confirmar que o dinheiro entrou no caixa?"
                            : "Solicitar um novo comprovante?",
                        ) && run("payment", { approve: a }, m.id)
                      }
                    >
                      {a ? "Aprovar pagamento" : "Solicitar reenvio"}
                    </Action>
                  ))}
                </div>
              )}
            </>
          ) : (
            <Upload kind="proof" id={m.id} />
          )}
        </details>
      )}
    </div>
  );
}
export function Finance() {
  const { d, r, setPaper } = use(),
    [month, H] = useState(monthNow());
  if (!r.manage) return null;
  return (
    <section>
      <header>
        <h2>Prestação de contas</h2>
        <input type="month" value={month} onChange={(e) => H(e.target.value)} />
      </header>
      <div className="actions">
        <Action
          onClick={() => setPaper(["Balanço mensal", report(d, month, true)])}
        >
          Prévia para impressão
        </Action>
      </div>
      {r.finance&&month&&<Exports technical={false} label="Financeiro" name={"financeiro-"+month} report={backupReport(d,when(month),month)}/>}
      {d.events.filter(e=>e.date.startsWith(month)&&e.status==="Realizado"&&!d.sessions?.find(s=>s.id===e.id)?.minutes).map(e=><p key={e.id}><b>Ata pendente</b> · {when(e.date)} · {e.name}</p>)}
      <CashGraph d={d} month={month} />
      {["Caixa", "Fundo patrimonial"].map((f) => (
        <p key={f}>
          {f} ·{" "}
          {br(
            d.money
              .filter((m) => (m.fund || "Caixa") === f)
              .reduce((s, m) => s + income(m), 0) / 100,
          )}
        </p>
      ))}
      <h2>Orçamentos de eventos</h2>
      {r.finance && <Editor kind="budgets" label="Planejar orçamento" />}
      {d.budgets.map((x) => (
        <div key={x.id} className="record">
          <b>
            {x.title} · {d.events.find((e) => e.id === x.event)?.name}
          </b>
          <p>
            Previsto {br(x.value)} · Despesas{" "}
            {br(
              d.money
                .filter((m) => m.type === "Despesa" && m.event === x.event)
                .reduce((s, m) => s + Number(m.value), 0),
            )}
          </p>
          {r.finance && <Edit k="budgets" x={x} />}
        </div>
      ))}
    </section>
  );
}
function Generator(){
  const {d,r,run,setPaper}=use();
  const [f,F]=useState({kind:"Ata",title:"",event:"",member:"",recipient:"",month:monthNow(),notes:"",signer:"",office:""});
  const [text,T]=useState(""),[msg,M]=useState(""),[saving,S]=useState(false);
  const declaration=f.kind===kinds[4],certificate=f.kind===kinds[5],finance=f.kind===kinds[6];
  const sources=declaration?d.lists.filter(x=>x.date<=today()):[...d.lists,...d.events];
  const event=sources.find(x=>x.id===f.event);
  const change=patch=>{F({...f,...patch});M("")};
  const input=(key,label,placeholder="")=><label>{label}<input value={f[key]} maxLength={200} placeholder={placeholder} onChange={e=>change({[key]:e.target.value})}/></label>;
  const doc={title:f.title.trim()||event?.name||f.kind,kind:f.kind,text,term:d.term,date:today(),level:finance?"Administrador":"Secretaria"};
  async function save(){
    if(saving||!text.trim()||text.length>15000||!confirm("Conferiu o texto e os nomes? Salvar e atribuir um número na biblioteca com acesso para "+doc.level+"?"))return;
    S(true);
    try{
      if(await run("record",doc,null,"docs")){
        T("");M("Documento numerado. Abra o primeiro item da biblioteca para baixar a versão final.");
        F({...f,title:"",event:"",member:"",recipient:"",notes:""});
      }
    }finally{S(false)}
  }
  return <section className="gen03">
    <h2>Gerador de documentos</h2>
    <p>Escolha o modelo, confira os dados e revise o texto antes de numerar.</p>
    {!text?<form className="plain" onSubmit={e=>{
      e.preventDefault();
      try{const v=compose(d,r,{...f,title:doc.title});T(v);M("")}catch(err){M(err.message)}
    }}>
      <label>Modelo<select value={f.kind} onChange={e=>change({kind:e.target.value,member:"",event:"",notes:"",title:"",recipient:""})}>
        {kinds.filter(k=>k!==kinds[6]||r.finance).map(k=><option key={k}>{k}</option>)}
      </select></label>
      {input("title",f.kind==="Ofício"?"Assunto":"Título",event?.name||f.kind)}
      {finance?<label>Mês de referência<input type="month" required value={f.month} onChange={e=>change({month:e.target.value})}/></label>:
      <label>{declaration?"Chamada realizada":"Chamada ou evento (opcional)"}<select required={declaration} value={f.event} onChange={e=>change({event:e.target.value,member:""})}>
        <option value="">Selecionar</option>
        {sources.map(x=><option key={x.id} value={x.id}>{d.lists.includes(x)?"Chamada":"Agenda"} · {when(x.date)} · {x.name}</option>)}
      </select></label>}
      {f.kind==="Ofício"&&input("recipient","Destinatário")}
      {(certificate||declaration)&&<label>{certificate?"Homenageado":"Membro presente"}<select required value={f.member} onChange={e=>change({member:e.target.value})}>
        <option value="">Selecionar membro</option>
        {d.members.filter(m=>certificate||event?.marks?.[m.id]==="Presente").map(m=><option value={m.id} key={m.id}>{m.name}</option>)}
      </select></label>}
      <label className="span03">{certificate?"Motivo da homenagem":f.kind==="Ata"?"Pauta, deliberações e encerramento":"Texto complementar"}
        <textarea maxLength={12000} value={f.notes} onChange={e=>change({notes:e.target.value})} placeholder="Inclua somente informações conferidas."/></label>
      {input("signer","Nome para assinatura","Opcional")}
      {input("office","Cargo","Opcional")}
      <button className="primary span03"><FileText/>Preparar minuta</button>
    </form>:<>
      <small>{numberLine(doc)} · {doc.title}</small>
      <label>Revisão final<textarea disabled={saving} style={{minHeight:280}} value={text} onChange={e=>T(e.target.value||" ")}/></label>
      <small>{text.length} / 15.000 caracteres · O nome digitado não substitui a assinatura.</small>
      <div className="actions">
        <button disabled={saving} onClick={()=>{if(confirm("Voltar ao formulário? Alterações feitas na revisão serão descartadas."))T("")}}>Voltar</button>
        <button disabled={!text.trim()} onClick={()=>setPaper([doc.title,text,doc])}>Prévia e exportação</button>
        {(!finance||r.admin)?<button className="primary" disabled={saving||!text.trim()||text.length>15000} onClick={save}>Salvar e numerar</button>:<small>Apenas administradores podem arquivar a prestação de contas restrita.</small>}
      </div>
    </>}
    {msg&&<p role="status">{msg}</p>}
  </section>
}

function Secretary() {
  const { d, r, state, save, go, setPaper, run } = use();
  const [notes, N] = useState(""),
    [kind, K] = useState("Ata"),
    [text, T] = useState(""),
    [month, H] = useState(monthNow()),
    [msg, M] = useState(""),
    [cloud, C] = useState(false),
    [loading, L] = useState(false);
  const [event, E] = useState(null),
    [title, A] = useState("");
  async function draft() {
    L(true);
    M("");
    const material = kind === "Relatório" ? report(d, month, r.finance) : notes;
    const template = {
      Ata: "Abertura, pauta e deliberações",
      Ofício: "À atenção de [destinatário]\nAssunto · " + title,
      Convocação:
        "Ficam convocados os membros do Capítulo para a reunião abaixo.",
      Informativo: "Irmãos, seguem as informações da próxima reunião.",
      Relatório: "Resumo mensal",
      Comando: "Informativo de reunião",
    };
    let draft =
      template[kind] +
      "\n\n" +
      material +
      "\n\nCapítulo Pelotas nº 03 · Gestão " +
      d.term;
    try {
      if (kind === "Comando") {
        const p = parseEvents(notes, Number(d.term.slice(0, 4)) || 2027)[0];
        E({
          date: p?.date || "",
          name: title || "Reunião",
          time: p?.time || "",
          place: "",
        });
      } else E(null);
      if (kind !== "Relatório") {
        const content = kind + " · " + title + "\n" + material.slice(0, 7500);
        if (cloud) {
          const result = await api({
            action: "draft",
            cloud: true,
            text: content,
          });
          draft = result.answer || draft;
          M(result.notice || "Modelo de documento local");
        } else if (ready())
          draft = await generate(
            "Redija uma minuta em português para o Capítulo Pelotas nº 03. Use apenas os fatos fornecidos.",
            content.slice(0, 3000),
            700,
          );
        else M("Modelo local preenchido. Revise antes de usar.");
      }
    } catch {
      M("IA indisponível. Gerado com o modelo de documento local.");
    } finally {
      T(draft);
      L(false);
    }
  }
  return (
    <>
      {r.secretary && <Generator/>}
      {r.secretary && (
        <section>
          <h2>Secretaria inteligente</h2>
          <p>
            Prepare uma minuta ou use Comando para criar uma reunião, uma lista
            independente e um informativo em uma só confirmação.
          </p>
          <div className="actions">
            <select
              value={kind}
              onChange={(e) => {
                K(e.target.value);
                T("");
                E(null);
              }}
            >
              {[
                "Ata",
                "Ofício",
                "Convocação",
                "Informativo",
                "Relatório",
                ...(r.manage ? ["Comando"] : []),
              ].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
            <input
              value={title}
              onChange={(e) => A(e.target.value)}
              placeholder="Título da reunião ou documento"
            />
          </div>
          {kind !== "Relatório" && (
            <label>
              Preencher com dados do portal
              <select
                defaultValue=""
                onChange={(e) => {
                  const x = [...d.lists, ...d.events].find(
                    (t) => t.id === e.target.value,
                  );
                  if (!x) return;
                  if (
                    notes &&
                    !confirm(
                      "Substituir as anotações pelos dados selecionados?",
                    )
                  ) {
                    e.target.value = "";
                    return;
                  }
                  const att = Object.values(x.marks || {});
                  A(x.name);
                  T("");
                  E(null);
                  N(
                    [
                      x.name,
                      when(x.date),
                      x.time,
                      x.place,
                      x.type,
                      att.length
                        ? "Presenças registradas · " +
                          att.filter((v) => v === "Presente").length +
                          " de " +
                          att.length
                        : "",
                    ]
                      .filter(Boolean)
                      .join("\n"),
                  );
                  e.target.value = "";
                }}
              >
                <option value="">Selecionar chamada ou evento</option>
                {[
                  ["Chamadas", d.lists],
                  ["Calendário", d.events],
                ].map(([t, items]) => (
                  <optgroup key={t} label={t}>
                    {items.map((x) => (
                      <option value={x.id} key={x.id}>
                        {when(x.date)} · {x.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
          )}
          {kind === "Relatório" ? (
            <input
              type="month"
              value={month}
              onChange={(e) => H(e.target.value)}
            />
          ) : (
            <>
              <input
                type="file"
                accept=".pdf,.txt"
                onChange={async (e) => {
                  try {
                    N(await readFile(e.target.files[0]));
                  } catch (x) {
                    M(x.message);
                  }
                }}
              />
              <textarea
                placeholder="Cole anotações ou transcrição. Para comandos, use uma data como 20/02/2027 às 14h."
                value={notes}
                onChange={(e) => N(e.target.value)}
              />
              {state.ai && (
                <label className="consent">
                  <input
                    type="checkbox"
                    checked={cloud}
                    onChange={(e) => C(e.target.checked)}
                  />
                  Enviar à Groq para redigir. Retire dados pessoais e
                  reservados.
                </label>
              )}
            </>
          )}
          <Action primary onClick={() => !loading && draft()}>
            <Sparkles />
            {loading ? "Preparando…" : "Gerar prévia"}
          </Action>
          <small>{msg}</small>
          {text && (
            <>
              <textarea
                style={{ minHeight: 230 }}
                value={text}
                onChange={(e) => T(e.target.value)}
              />
              {event && (
                <form
                  className="plain"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (
                      d.events
                        .concat(d.lists)
                        .some(
                          (x) =>
                            x.date === event.date &&
                            norm(x.name) === norm(event.name),
                        )
                    )
                      return M(
                        "Já existe reunião ou lista com o mesmo título e data.",
                      );
                    if (
                      confirm(
                        "Criar evento, lista e minuta restrita à secretaria?",
                      )
                    ) {
                      save({
                        ...d,
                        events: [
                          ...d.events,
                          { ...event, id: crypto.randomUUID() },
                        ],
                        lists: [
                          ...d.lists,
                          { ...event, id: crypto.randomUUID(), marks: {} },
                        ],
                        docs: [
                          {
                            id: crypto.randomUUID(),
                            title: event.name,
                            kind: "Informativo",
                            level: "Secretaria",
                            text,
                          },
                          ...d.docs,
                        ],
                      });
                      E(null);
                    }
                  }}
                >
                  {[
                    ["name", "Título"],
                    ["date", "Data"],
                    ["time", "Horário opcional"],
                    ["place", "Local"],
                  ].map(([k, l]) => (
                    <label key={k}>
                      {l}
                      <input
                        required={["name", "date"].includes(k)}
                        type={["date", "time"].includes(k) ? k : "text"}
                        value={event[k]}
                        onChange={(e) => E({ ...event, [k]: e.target.value })}
                      />
                    </label>
                  ))}
                  <button className="primary">Confirmar as três ações</button>
                </form>
              )}
              <div className="actions">
                <Action onClick={() => setPaper([title || kind, text, {title:title||kind,text,kind,term:d.term}])}>
                  Imprimir minuta
                </Action>
                {!event && (
                  <Action
                    onClick={() =>
                      run(
                        "record",
                        {
                          title: title || kind,
                          kind,
                          text,
                          level: "Secretaria",
                        },
                        null,
                        "docs",
                      )
                    }
                  >
                    Guardar na secretaria
                  </Action>
                )}
              </div>
            </>
          )}
        </section>
      )}
      <section>
        <h2>Biblioteca de documentos</h2>
        {r.secretary && <Editor kind="docs" label="Novo documento" />}
        {!d.docs.length && (
          <p>Não há documentos disponíveis para seu perfil.</p>
        )}
        {d.docs.map((x) => (
          <div className="record" key={x.id}>
            <small>
              {x.kind} {x.serial} · {x.level} {x.term && " · Gestão " + x.term}
            </small>
            <button
              onClick={() =>
                setPaper([
                  x.title, x.text, x,
                ])
              }
            >
              <FileText />
              {x.title}
            </button>
            {r.secretary && <Edit k="docs" x={x} />}
          </div>
        ))}
      </section>
    </>
  );
}
export function JoinQueue() {
  const { state, run, d } = use();
  return (
    <>
      <section className="requests03">
        <header>
          <span className="requestIcon">{state.requests.length ? <Users size={20}/> : <Check size={20}/>}</span>
          <div>
            <h2>Solicitações de cadastro</h2>
            <small>{state.requests.length ? state.requests.length === 1 ? "1 ficha para revisar" : state.requests.length + " fichas para revisar" : "Nenhuma solicitação pendente"}</small>
          </div>
          <button aria-label="Atualizar solicitações" title="Atualizar solicitações" onClick={() => location.reload()}><RefreshCw size={17}/></button>
        </header>
        {!!state.requests.length && <p>Confira o nome, o e-mail e o ID antes de liberar o acesso. A chamada e as mensalidades só incluem membros aprovados.</p>}
        {state.requests.map((x) => (
          <form
            key={x.email + x.requestId}
            className="plain new03"
            onSubmit={(e) => {
              e.preventDefault();
              run("grant", {
                ...values(e),
                email: x.email,
                requestId: x.requestId,
              });
            }}
          >
            <small>Aguardando aprovação</small>
            <b>
              {x.picture && (
                <img className="face" src={x.picture} alt="Foto de cadastro" />
              )}
              {x.fullname} · {x.email} · {x.code}
            </b>
            <small>
              {[
                x.grade,
                x.cohort,
                x.preferred,
                x.birthday?.split("-").reverse().join("/"),
                x.joined && when(x.joined),
              ]
                .filter(Boolean)
                .join(" · ")}
            </small>
            {(() => {
              const match = d.members.find(
                (m) => keyID(m.demolay) === keyID(x.code),
              );
              return (
                <>
                  <input
                    type="hidden"
                    name="member"
                    value={match?.id || "new"}
                  />
                  <p>
                    {match
                      ? "Vincular a " +
                        match.name +
                        " · " +
                        "Sem cargo após aprovação" +
                        " · " +
                        match.status
                      : "Criar membro ativo sem cargo"}
                  </p>
                </>
              );
            })()}
            <div className="actions">
              <button className="primary">Aprovar</button>
              <Action
                onClick={() =>
                  prompt(
                    "Digite APAGAR para recusar o cadastro de " + x.fullname,
                  ) === "APAGAR" &&
                  run(
                    "reject",
                    { requestId: x.requestId, confirm: "APAGAR" },
                    x.email,
                  )
                }
              >
                Recusar
              </Action>
            </div>
          </form>
        ))}
      </section>
    </>
  );
}
export function AdminExtra() {
  const { d, run, state,load } = use();
  useEffect(()=>{
    const update=e=>{if(e.detail.kind==='version')load().catch(()=>alert("Atualize a página para consultar as versões."))};
    window.addEventListener('trash03',update);
    return ()=>window.removeEventListener('trash03',update);
  },[load]);
  return (
    <>
      <Trash/>
      <JoinQueue />
      <section>
        <h2>Transição de gestão</h2>
        <p>
          Arquiva uma cópia da gestão, libera os cargos e reinicia comissões e
          orçamentos. Preserva membros, caixa, calendário, documentos e
          chamadas. As contas vinculadas voltam ao acesso de membro.
        </p>
        <details>
          <summary>Preparar nova gestão</summary>
          <form
            className="plain"
            onSubmit={(e) => {
              e.preventDefault();
              if (confirm("Arquivar a gestão e liberar os cargos?"))
                run("transition", values(e));
            }}
          >
            <label>
              Próxima gestão
              <input required name="term" placeholder="2027/2" />
            </label>
            <label>
              Confirme digitando {d.term}
              <input required name="confirm" />
            </label>
            <button className="primary">Arquivar e iniciar</button>
          </form>
        </details>
        {d.archives.map((x) => (
          <div className="row" key={x.rev}><b className="grow">Gestão {x.term}</b>
            <Exports url={"/api?backup="+x.rev} name={"gestao-"+x.rev} label={"Gestão "+x.term}/>
          </div>
        ))}
      </section>
      <AuditPanel key={state.rev} state={state} data={d}/>
    </>
  );
}
function AuditPanel({state,data}) {
  const [logs,setLogs]=useState(state.logs||[]), [query,setQuery]=useState(""),
    [day,setDay]=useState(""), [limit,setLimit]=useState(10),
    [more,setMore]=useState(logs.length===150), [busy,setBusy]=useState(false),[error,setError]=useState("");
  const weeks=state.weekly||[];
  useEffect(()=>{setLogs(state.logs||[]);setMore(state.logs?.length===150)},[state.logs]);
  const local=new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Sao_Paulo"});
  const filtered=logs.filter(l=>(!day||local.format(new Date(l.at))===day)&&norm([l.actor,l.summary,"v"+(l.rev+1)].join(" ")).includes(norm(query)));
  async function older(){
    setBusy(true);setError("");
    try{
      const res=await fetch("/api?history="+logs.at(-1).rev,{cache:"no-store"});
      if(!res.ok)throw Error();
      const rows=await res.json();
      setLogs([...logs,...rows]);setMore(rows.length===150);
    }catch{setError("Não foi possível carregar o histórico anterior. Tente novamente.");}
    finally{setBusy(false)}
  }
  return <>
    <section className="audit03">
      <header><h2>Backup semanal</h2><Exports data={data} label="Dados atuais" name="pelotas03-atual"/></header>
      <p>Use o PDF para leitura, o Excel para filtrar os dados e o JSON para guardar a cópia técnica. O período semanal começa aos domingos às 3h, no horário de Pelotas. As 12 últimas cópias ficam no servidor do portal.</p>
      {state.weeklyIssue&&<p role="alert">Falha ao verificar a cópia desta semana. Baixe uma cópia atual por segurança.</p>}
      {!weeks.length&&<p>Nenhuma cópia semanal disponível.</p>}
      {weeks.map((w,i)=><div key={w.week} className="row">
        <div className="grow"><b>{i===0?"Última cópia · ":""}{stamp(w.at)}</b><small>Versão {w.rev}</small></div>
        <Exports url={"/api?weekly="+w.week} name={"pelotas03-"+w.week} label={stamp(w.at)+" · v"+w.rev}/>
      </div>)}
      <details><summary>O que está incluído?</summary><p>Membros, vínculos de acesso, calendário, chamadas, financeiro, documentos internos e configurações do Capítulo. Fotos e comprovantes são referências aos arquivos originais. Solicitações pendentes, histórico de auditoria, biblioteca da IA e chaves ficam fora da cópia. A exclusão de membros também anonimiza as fichas nas cópias internas.</p><p>Guarde os arquivos em local privado. Baixar uma versão não altera o portal.</p></details>
    </section>
    <section className="audit03">
      <h2>Histórico de alterações</h2>
      <p>Consulte quem alterou os registros e quando. A versão anterior fica disponível por cerca de 30 alterações, além dos arquivos de transição de gestão.</p>
      <div className="cohortFilters">
        <label>Buscar no histórico<input type="search" value={query} placeholder="Ação, e-mail ou versão" onChange={e=>{setQuery(e.target.value);setLimit(10)}}/></label>
        <label>Data da alteração<input type="date" value={day} onChange={e=>{setDay(e.target.value);setLimit(10)}}/></label>
      </div>
      <small>{filtered.length} de {logs.length} registros carregados</small>
      {filtered.slice(0,limit).map(l=><div className="row" key={l.rev}>
        <div className="grow"><b>{l.summary}</b><small>{stamp(l.at)} · v{l.rev+1}</small><small>{l.actor}</small></div>
        {!!l.available&&<div><small>Antes · v{l.rev}</small><Exports url={"/api?backup="+l.rev} name={"pelotas03-v"+l.rev} label={"Antes da alteração · v"+l.rev}/></div>}
        <BinAction kind="version" id={l.rev}/>
      </div>)}
      {!filtered.length&&<p className="empty">Nenhuma alteração encontrada nos registros carregados.</p>}
      {error&&<p role="alert">{error}</p>}
      {filtered.length>limit?<button className="soft" onClick={()=>setLimit(limit+20)}>Mostrar mais</button>:more&&<button disabled={busy} className="soft" onClick={older}>{busy?"Carregando…":"Buscar registros anteriores"}</button>}
    </section>
  </>;
}
function Config() {
  const { d, r, run, theme, setTheme, install, go, mute, toggle } = use(),
    s = d.settings;
  const [pos, P] = useState(positions[1]);
  const policy = s.policies?.[pos] || {},
    director = positions.slice(1, 5).includes(pos);
  return (
    <>
      <section>
        <h2>Aparência e notificações</h2>
        <div className="actions">
          {["Automático", "Claro", "Escuro"].map((t) => (
            <Action primary={theme === t} key={t} onClick={() => setTheme(t)}>
              {t}
            </Action>
          ))}
        </div>
        <label className="consent">
          <input type="checkbox" checked={!mute} onChange={toggle} />
          Mostrar contador de notificações neste dispositivo
        </label>
        <Action onClick={() => go(7)}>Editar meu perfil</Action>
        <Exit />
      </section>
      <InstallCard install={install}/>
      <PushCard/>
      {r.finance && (
        <section>
          <h2>Mensalidades e Pix</h2>
          <p>
            {s.enabled ? "Ativa" : "Pausada"} · {br(s.fee)} por membro ativo a
            partir de {when(s.start)}. Geração no primeiro acesso mensal.
            Alterações não modificam lançamentos anteriores.
          </p>
          <form
            className="plain"
            onSubmit={(e) => {
              e.preventDefault();
              run("billing", values(e));
            }}
          >
            <label className="consent">
              <input
                type="checkbox"
                name="enabled"
                defaultChecked={s.enabled}
              />
              Gerar mensalidades automaticamente
            </label>
            <div className="fields">
              {[
                ["fee", "Valor por mês", "number"],
                ["start", "Início da configuração", "month"],
                ["pix", "Chave Pix do Capítulo"],
                ["receiver", "Nome do beneficiário"],
                ["city", "Cidade"],
              ].map(([k, t, type]) => (
                <label key={k}>
                  {t}
                  <input
                    name={k}
                    required={!!type}
                    type={type || "text"}
                    step={type === "number" ? "0.01" : undefined}
                    defaultValue={
                      k === "start" && s.start < monthNow() ? monthNow() : s[k]
                    }
                  />
                </label>
              ))}
            </div>
            <small>
              Use uma chave institucional, preferencialmente aleatória. Os
              membros podem vê-la. Confira os dados antes de divulgar os QR
              Codes.
            </small>
            <button className="primary">Salvar cobrança</button>
          </form>
        </section>
      )}
      {r.admin && (
        <section>
          <h2>Permissões por cargo</h2>
          <p>
            As permissões financeiras permanecem exclusivas do Tesoureiro e do
            administrador. A chamada fica com a diretoria e o Escrivão.
          </p>
          <select value={pos} onChange={(e) => P(e.target.value)}>
            {positions.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
          <form
            className="plain"
            key={pos}
            onSubmit={(e) => {
              e.preventDefault();
              if (confirm("Atualizar o acesso de todos com este cargo?"))
                run("policy", { ...values(e), position: pos });
            }}
          >
            {[
              ["boards", "Gerenciar comissões"],
              ["secretary", "Acessar a secretaria e seus documentos restritos"],
            ].map(([k, t]) => (
              <label key={k} className="consent">
                <input
                  type="checkbox"
                  name={k}
                  defaultChecked={
                    policy[k] ??
                    (director || (k === "secretary" && pos === positions[5]))
                  }
                />
                {t}
              </label>
            ))}
            <button className="primary">Aplicar permissões</button>
          </form>
        </section>
      )}
    </>
  );
}
function Finder() {
  const { d, labels, go, alerts, page, r, setPaper } = use(),
    [q, Q] = useState("");
  const all = [
    ...labels.flatMap((n, i) => (!n || (i===16&&!r.triad) || (i === 6 && !r.admin) ? [] : [[n, i]])),
    ...d.members.map((m) => [m.name + " · " + m.demolay, 7, m]),
    ...d.events.map((e) => [when(e.date) + " · " + e.name, 2, e]),
    ...d.lists.map((e) => [when(e.date) + " · " + e.name, 3]),
    ...d.docs.map((x) => [x.title, 11, x]),

    ...d.teams.map((x) => [x.title, 9]),
    ...d.money.map((m) => [m.name + " · " + br(m.value), 5]),
  ];
  const results =
    page === 13 ? alerts : all.filter(([n]) => norm(n).includes(norm(q)));
  return (
    <section>
      {page === 14 && (
        <input
          autoFocus
          type="search"
          value={q}
          placeholder="Nome, ID, evento ou documento…"
          onChange={(e) => Q(e.target.value)}
        />
      )}
      {!results.length && (
        <p>{page === 13 ? "Tudo em dia." : "Nenhum resultado."}</p>
      )}
      {results.map(([t, i, x], j) => (
        <button
          className="row wide"
          key={j}
          onClick={() => {
            go(i, x);
            if (i === 11 && x)
              setPaper([
                x.title,
                x.text, x,
              ]);
          }}
        >
          <div className="grow">
            {t}
            <small>{labels[i]}</small>
          </div>
          <ChevronRight />
        </button>
      ))}
    </section>
  );
}
export function Extra() {
  const { page } = use();
  return page === 7 ? (
    <Profiles />
  ) : page === 9 ? (
    <Boards />
  ) : page === 11 ? (
    <Secretary />
  ) : page === 12 ? (
    <Config />
  ) : page >= 13 ? (
    <Finder />
  ) : null;
}
export function Countdown({ events }) {
  const [now, N] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => N(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);
  const event = events.find((e) => isMeeting(e) && upcoming(e, now));
  if (!event) return null;
  const minutes = Math.ceil(
    (Date.parse(event.date + "T" + (event.time || "00:00") + ":00-03:00") -
      now) /
      60000,
  );
  const label = event.time
    ? Math.floor(minutes / 1440) +
      "d " +
      Math.floor((minutes % 1440) / 60) +
      "h " +
      (minutes % 60) +
      "min"
    : minutes > 0
      ? minutes <= 1440
        ? "Amanhã"
        : "Em " + Math.ceil(minutes / 1440) + " dias"
      : "Hoje";
  return (
    <section className="meetV3">
      <div className="dateV3">
        <span>
          {new Date(event.date + "T12:00:00")
            .toLocaleDateString("pt-BR", { month: "short" })
            .replace(".", "")}
        </span>
        {event.date.slice(-2)}
      </div>
      <div className="meetText">
        <div className="eyebrow03">
          Próxima reunião <strong>{label}</strong>
        </div>
        <h2>{event.name}</h2>
        <div className="meetDetails">
          <span>
            <Clock />
            {when(event.date)} · {event.time || "Horário a definir"}
          </span>
          <span>
            <MapPin />
            {event.place || "Local a definir"}
          </span>
          {event.type && event.type !== event.name && <span>{event.type}</span>}
        </div>
      </div>
      <RSVP e={event} />
    </section>
  );
}

export function Welcome({ events }) {
  const { d, mid, r, state, go } = use();
  const me = d.members.find((m) => m.id === mid);
  const h = Number(
    new Intl.DateTimeFormat("pt-BR", {
      timeZone: "America/Sao_Paulo",
      hour: "2-digit",
      hourCycle: "h23",
    }).format(new Date()),
  );
  const who = (me?.name || state.initialName || "").trim().split(/\s+/)[0];
  const office =
    me?.position && me.position !== "Sem cargo" ? me.position : state.role;
  return (
    <>
      <article className="heroV3">
        <div className="eyebrow03">
          <span />
          Gestão {d.term}
        </div>
        <h2>
          {h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite"}
          {who && (
            <>
              , <em>{who}</em>
            </>
          )}
          !
        </h2>
        <p>
          {office} <span>·</span> Capítulo Pelotas nº 03
        </p>
        <div className="launch03">
          {r.call ? (
            <button onClick={() => go(3)}>
              <ClipboardCheck />
              Fazer chamada
            </button>
          ) : (
            <button onClick={() => go(7)}>
              <IdCard />
              Minha carteirinha
            </button>
          )}
          {r.finance ? (
            <button onClick={() => go(5)}>
              <Wallet />
              Tesouraria
            </button>
          ) : r.secretary ? (
            <button onClick={() => go(11)}>
              <PenLine />
              Criar minuta
            </button>
          ) : (
            <button onClick={() => go(2)}>
              <CalendarDays />
              Calendário
            </button>
          )}
        </div>
      </article>
    </>
  );
}
export function MySpace() {
  const { d, mid, state, r, go } = use();
  const { me, a, fees, total, birthdays } = overview(d, mid);
  const rate = percent(a);
  return (
    <section className="myspace">
      <h2>{me ? "Meu resumo" : "Gestão do capítulo"}</h2>
      {me && (
        <button onClick={() => go(3)}>
          <span className="ring03" style={{ "--rate": rate + "%" }}>
            <b>{a.length ? rate + "%" : "—"}</b>
          </span>
          <span>
            Minha frequência
            <small>
              {a.length
                ? a.filter((x) => x === "Presente").length +
                  " de " +
                  a.length +
                  (a.length === 1 ? " chamada" : " chamadas")
                : "Sem registros"}
            </small>
          </span>
          <ChevronRight />
        </button>
      )}
      {me && (
        <button onClick={() => go(17)}>
          <span className="badge03">
            <Wallet />
          </span>
          <span>
            Mensalidades
            <small>{fees.length ? br(total) + " em aberto" : "Em dia"}</small>
          </span>
          <ChevronRight />
        </button>
      )}
      {r.admin && (
        <button onClick={() => go(1)}>
          <span className="badge03">
            <Users />
          </span>
          <span>
            Novos acessos
            <small>
              {state.requests.length
                ? state.requests.length + " para revisar"
                : "Nenhuma solicitação pendente"}
            </small>
          </span>
          <ChevronRight />
        </button>
      )}
      <details>
        <summary>
          <span className="badge03">
            <Cake />
          </span>
          <span>
            Aniversariantes
            <small>
              {birthdays.length
                ? birthdays.length + " neste mês"
                : "Nenhum neste mês"}
            </small>
          </span>
          <ChevronRight />
        </summary>
        {birthdays.map((m) => (
          <p key={m.id}>
            {when(m.birthday)} · {m.name}
          </p>
        ))}
      </details>
    </section>
  );
}
function CashGraph({ d, month }) {
  const series = cashSeries(d, month),
    current = series.at(-1);
  if (!current) return null;
  const max = Math.max(1, ...series.map((x) => Math.abs(x.balance)));
  return (
    <div className="cash03">
      <h3>Evolução do saldo</h3>
      <small>Saldo acumulado por mês · somente lançamentos realizados</small>
      {series.map((x) => (
        <div key={x.key}>
          <small>{when(x.key)}</small>
          <span>
            <i
              style={{
                width: (Math.abs(x.balance) * 100) / max + "%",
                background: x.balance < 0 ? "#cd7068" : undefined,
              }}
            />
          </span>
          <b>{br(x.balance)}</b>
        </div>
      ))}
      <p>
        Entradas de {br(current.inflow)} · Saídas de {br(current.outflow)}
      </p>
      <p>Mensalidades pendentes no mês · {br(current.pending)}</p>
      <small>
        Saldo estimado se todas forem pagas ·{" "}
        {br(current.balance + current.pending)}
      </small>
    </div>
  );
}
