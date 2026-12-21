import {confirmBirth,award} from '../trajectory.js';
import {makePin} from "../monthly.js";
import {applyMeeting} from "../ritual.js";
import {
  eligible, matchedMember, grades,
  validCohort,
  validBirthday,
  keyID,
} from "../registration.js";
import { monthNow, today } from "../core.js";
import { project, syncRole } from "../permissions.js";
const check = (v, t = "Sem permissão para esta alteração.") => {
  if (!v) throw Error(t);
};
export function init(d) {
  for (const k of [
    "sessions",
    "teams",
    "docs",
    "history",
    "budgets",
    "responses",
    "archives",
  ])
    d[k] ??= [];
  d.settings ??= {
    fee: "10.00",
    start: "2027-02",
    enabled: true,
    city: "Pelotas",
    pix: "",
    receiver: "",
    policies: {},
  };
  return d;
}
export function charge(d, month = monthNow()) {
  const s = d.settings;
  if (!s.enabled || s.start > month || s.last > month) return false;
  // Revisit the open month for late admissions. Keep deliberate deletions.
  const same = s.last === month;
  const seen = new Set(same ? d.feeProcessed || [] : []);
  const existing = new Set(d.money.filter(x => x.type === "Mensalidade")
    .map(x => JSON.stringify([x.member, x.month])));
  let changed = !same;
  let cursor = s.start;
  if (!same && s.last && s.last >= s.start) {
    const x = new Date(s.last + "-01T12:00Z");
    x.setUTCMonth(x.getUTCMonth() + 1);
    cursor = x.toISOString().slice(0, 7);
  }
  if (same) cursor = month;
  while (cursor <= month) {
    for (const m of d.members.filter(
      (x) =>
        x.status === "Ativo" && (!x.joined || x.joined.slice(0, 7) <= cursor),
    )) {
      if (cursor === month) {
        if (seen.has(m.id)) continue;
        seen.add(m.id);
        changed = true;
      }
      const key = JSON.stringify([m.id, cursor]);
      if (existing.has(key)) continue;
      existing.add(key);
      d.money.push({
        id: crypto.randomUUID(),
        name: "Mensalidade",
        type: "Mensalidade",
        paid: "Pendente",
        date: cursor + "-01",
        month: cursor,
        member: m.id,
        value: s.fee,
      });
    }
    const dt = new Date(cursor + "-01T12:00Z");
    dt.setUTCMonth(dt.getUTCMonth() + 1);
    cursor = dt.toISOString().slice(0, 7);
  }
  if (!changed) return false;
  d.feeProcessed = [...seen];
  s.last = month;
  return true;
}
export function rights(d, role, mid) {
  const admin = role === "Administrador",
    director = role === "Diretoria",
    m = d.members.find((x) => x.id === mid),
    office = m?.status === "Ativo" ? m.position : "Sem cargo";
  const p = m?.status === "Ativo" ? d.settings.policies?.[office] || {} : {};
  return {
    admin,
    council: !!mid && (admin||director) && ["Mestre Conselheiro","Primeiro Conselheiro","Segundo Conselheiro"].includes(office),
    triad: admin || (director && ["Mestre Conselheiro","Primeiro Conselheiro","Segundo Conselheiro"].includes(office)),
    finance: admin || office === "Tesoureiro",
    manage: admin || director,
    call: admin || director || role === "Escrivão",
    boards: admin || (p.boards ?? director),
    secretary: admin || office === "Escrivão / Secretário" || ["Mestre Conselheiro","Primeiro Conselheiro","Segundo Conselheiro"].includes(office),
    hospital: admin || office === "Hospitaleiro" || ["Mestre Conselheiro","Primeiro Conselheiro","Segundo Conselheiro"].includes(office),
  };
}
export function view(d, role, mid, r) {
  const { feeProcessed, polls, tasks, posts, lessons, grades, ...out } = project(
    d,
    role,
    mid,
  );
  if (r.admin)
    return { ...out, members: out.members.map(({ mentor, ...rest }) => ({...rest,level:award(d,rest.id)})) };
  return {
    ...out,
    archives: [],
    featured:d.featured?.until>=today()?d.featured:null,
    sessions:(d.sessions||[]).map(s=>{
      const visible=id=>d.docs.some(x=>x.id===id&&(x.level==="Todos"||(r.secretary&&x.level==="Secretaria")));
      return {...s,minutes:s.minutes&&!visible(s.minutes)?"restricted":s.minutes,bulletin:s.bulletin&&!visible(s.bulletin)?"restricted":s.bulletin}
    }),
    docs: d.docs.filter(
      (x) => x.level === "Todos" || (r.secretary && x.level === "Secretaria"),
    ),
    history: d.history.filter((h) => h.member === mid || r.manage),
    responses: d.responses.filter((x) => x.member === mid || r.call),
    budgets: r.manage ? d.budgets : [],
    members: d.members.map(
      ({
        id,
        name,
        status,
        position,
        demolay,
        preferred, lodge,
        cohort,
        grade,
        joined,
        elevated,
        honors,
        birthday,
        photo, bio, birthDate, holdSenior, pastAwards
      }) => ({
        level:award(d,id),pastAwards,
        ...(r.secretary||mid===id?{birthDate,holdSenior}:{}),
        id,
        name,
        status,
        position,
        demolay,
        preferred, lodge,
        cohort,
        grade,
        joined,
        elevated,
        honors,
        birthday,
        photo,
        bio,
      }),
    ),
    money: out.money.map((x) => {
      const { proof, ...other } = x;
      return r.finance || (mid && x.type==="Mensalidade" && x.member === mid) ? x : r.triad&&x.type==="Despesa"?{...other,hasReceipt:!!proof}:other;
    }),
  };
}
const allowed = {
  teams: ["title", "leader", "people"],
  docs: ["title", "text", "level", "kind", "date"],
  budgets: ["title", "event", "value"],
  history: ["member", "title", "date"],
};
export function mutate(d, b, r, mid, email) {
  const { op, k, id } = b,
    v = b.values || {},
    me = d.members.find((m) => m.id === mid);
  const ref = () => crypto.randomUUID(),
    stamp = () => new Date().toISOString();
  if(op==="pin"||op==="unpin"){
    check(r.admin);
    d.featured=op==="pin"?makePin(v):null;
    return d;
  }
  if(op==="meeting")return applyMeeting(d,id,v,r,today());
  if(op==="detachMeeting"){
    check(r.manage&&d.sessions.some(x=>x.id===id));
    d.sessions=d.sessions.filter(s=>s.id!==id);
  }else if(op==="syncCall"){
    const list=d.lists.find(x=>x.id===id);
    check(r.call && list && v.marks && typeof v.marks==="object" && !Array.isArray(v.marks));
    const ids=new Set(d.members.map(m=>m.id));
    check(Object.entries(v.marks).every(([key,value])=>ids.has(key)&&["Presente","Ausente","Justificada"].includes(value)),"Revise os membros da chamada.");
    list.marks={...v.marks};
  } else if (op === "record" || op === "remove") {
    check(Object.hasOwn(allowed, k));
    check(
      k === "history"
        ? r.admin
        : k === "docs"
          ? r.secretary
          : k === "budgets"
            ? r.finance
            : r.boards,
    );
    const prev = d[k].find((x) => x.id === id);
    if (k === "docs")
      check(
        ((!prev || prev.level !== "Administrador") &&
          v.level !== "Administrador") ||
          r.admin,
      );
    if (op === "remove") {
      check(prev, "Registro inexistente.");
      if(k==="docs")for(const s of d.sessions||[])for(const f of ["minutes","bulletin"])if(s[f]===id)s[f]="";
      d[k] = d[k].filter((x) => x.id !== id);
    } else {
      const x = { id: prev?.id || ref(), created: prev?.created || stamp() };
      for (const field of allowed[k])
        x[field] = String(v[field] || "")
          .trim()
          .slice(0, field === "text" ? 15000 : 500);
      check(x.title, "Informe o título.");
      if (k === "docs")
        check(["Todos", "Secretaria", "Administrador"].includes(x.level));
      if (k === "budgets")
        check(Number(x.value) > 0, "Informe um orçamento positivo.");
      if (k === "docs" && !prev) {
        d.docSerial = (d.docSerial || 0) + 1;
        x.serial =
          String(d.docSerial).padStart(3, "0") + "/" + today().slice(0, 4);
        x.term = d.term;
      }
      if (prev) Object.assign(prev, x);
      else d[k].unshift(x);
    }
  } else if (op === "elevate") {
    check(r.admin && validCohort(v.cohort));
    const group = d.members.filter((m) => eligible(m, v.cohort));
    check(
      group.length &&
        group.length === v.ids?.length &&
        Array.isArray(v.ids) &&
        group.every((m) => v.ids.includes(m.id)),
      "Confira a lista de iniciáticos novamente.",
    );
    check(
      /^\d{4}-\d{2}-\d{2}$/.test(v.date) &&
        v.date <= today() &&
        new Date(v.date).toISOString().startsWith(v.date) &&
        group.every((m) => !m.joined || m.joined <= v.date),
      "Confira a data de elevação e as datas de iniciação.",
    );
    for (const m of group) {
      m.grade = "DeMolay";
      m.elevated = v.date;
    }
  } else if (op === "eraseMember") {
    check(
      r.admin && v.confirm === "APAGAR" && d.members.some((m) => m.id === id),
    );
    for(const s of d.sessions||[]){
      if(s.leader===id)s.leader="";
      for(const k of ["actual","planned"])s[k]=s[k].map(m=>m===id?"":m)
    }
    d.members = d.members.filter((m) => m.id !== id);
    if (d.feeProcessed) d.feeProcessed = d.feeProcessed.filter(x => x !== id);
    d.access = d.access.filter((a) => a.member !== id);
    for (const t of d.teams) {
      if (t.leader === id) t.leader = "";
      t.people = (t.people || "")
        .split(",")
        .filter((i) => i !== id)
        .join(",");
    }
    for (const x of d.responses)
      if (x.member === id && ["sign", "reason"].includes(x.op))
        x.value = "Registro anônimo";
  } else if(op==="confirmBirth"){
    const target=d.members.find(m=>m.id===id);
    check(r.secretary&&target);
    confirmBirth(target,v);
  } else if (op === "profile") {
    const target = r.admin && id ? d.members.find((m) => m.id === id) : me;
    check(
      target && (r.admin || !id || id === mid),
      "Edite somente o próprio perfil.",
    );
    target.bio = String(v.bio || "").slice(0, 300);
    check(validBirthday(v.birthday), "Aniversário inválido. Use dia e mês.");
    check(!target.birthDate||target.birthDate.slice(5)===v.birthday,"Peça à Secretaria para corrigir a data confirmada.");
    target.birthday = v.birthday || "";
  } else if(op==="withdraw"){
    check(me&&d.events.some(e=>e.id===id));
    d.responses=d.responses.filter(x=>!(x.op==="rsvp"&&x.member===mid&&x.id===id));
  } else if(op==="launchCleanup"){
    const count=d.responses.filter(x=>x.op==="rsvp").length;
    check(r.admin&&!d.launchComplete&&count>0&&v.count===count&&v.confirm==="LIMPAR"&&today()==="2026-12-17","Confira as respostas antes de concluir a limpeza.");
    d.responses=d.responses.filter(x=>x.op!=="rsvp");
    d.launchComplete=true;
  } else if (["rsvp", "sign", "reason"].includes(op)) {
    check(me, "Vincule a conta ao cadastro de membro.");
    const e = (op === "rsvp" ? d.events : d.lists).find((x) => x.id === id);
    check(e);
    if (op === "sign")
      check(
        e.marks?.[mid] === "Presente" && v.value === me.name,
        "Assine com o nome completo após a chamada.",
      );
    if (op === "rsvp") check(["Vou", "Não vou", "Talvez"].includes(v.value));
    if (op === "reason")
      check(
        v.value?.trim() && e.marks?.[mid] !== "Presente",
        "Confira a chamada e o motivo.",
      );
    d.responses = d.responses.filter(
      (x) => !(x.member === mid && x.id === id && x.op === op),
    );
    d.responses.push({
      op,
      id,
      member: mid,
      value: String(v.value).slice(0, 600),
      at: stamp(),
      status: "Pendente",
    });
  } else if (op === "review") {
    check(r.call);
    const x = d.responses.find(
        (t) => t.id === id && t.op === "reason" && t.member === v.member,
      ),
      list = d.lists.find((l) => l.id === id);
    check(
      x &&
        x.status === "Pendente" &&
        list &&
        list.marks?.[v.member] !== "Presente",
    );
    x.status = v.approve ? "Aceita" : "Recusada";
    list.marks ??= {};
    list.marks[v.member] = v.approve ? "Justificada" : "Ausente";
  } else if (op === "payment") {
    check(r.finance);
    const m = d.money.find((x) => x.id === id);
    check(m?.proof && m.paid === "Pendente");
    if (v.approve) {
      m.paid = "Pago";
      m.date = today();
      m.approvedBy = email;
    } else m.proof = "";
  } else if (op === "policy") {
    check(
      r.admin &&
        [
          "Sem cargo",
          "Mestre Conselheiro",
          "Primeiro Conselheiro",
          "Segundo Conselheiro",
          "Tesoureiro",
          "Escrivão / Secretário",
          "Orador",
          "Hospitaleiro",
        ].includes(v.position),
    );
    d.settings.policies ??= {};
    d.settings.policies[v.position] = {
      boards: !!v.boards,

    };
  } else if (op === "billing") {
    check(r.finance);
    check(
      Number.isSafeInteger(Math.round(Number(v.fee) * 100)) &&
        Number(v.fee) >= 0.01 &&
        /^20\d\d-(0[1-9]|1[0-2])$/.test(v.start) &&
        v.start >= monthNow(),
      "Use valor positivo e mês atual ou futuro.",
    );
    check(
      !v.pix ||
        (/^[!-~]{1,77}$/.test(v.pix) && v.receiver.trim() && v.city.trim()),
      "Revise a chave, nome e cidade.",
    );
    Object.assign(d.settings, {
      enabled: !!v.enabled,
      fee: Number(v.fee).toFixed(2),
      start: v.start,
      pix: v.pix.trim(),
      receiver: v.receiver.trim(),
      city: v.city.trim(),
    });
  } else if (op === "transition") {
    check(
      r.admin &&
        v.confirm === d.term &&
        v.term.trim() &&
        v.term.trim() !== d.term,
      "Confirme a gestão atual e informe um novo período.",
    );
    d.archives.unshift({ term: d.term, rev: b.rev, at: stamp() });
    d.term = v.term.trim();
    d.teams = [];
    d.budgets = [];
    for (const m of d.members) m.position = "Sem cargo";
    for (const a of d.access) a.role = "Membro";
  } else if (op === "grant") {
    check(r.admin);
    const q = v.request;
    check(q && !q.draft && q.email === v.email && grades.includes(q.grade) && (q.grade==="Maçom" ? q.lodge?.trim() : keyID(q.code)));
    let m = matchedMember(d.members,q);
    const category=["Sênior","Maçom"].includes(q.grade)?q.grade:"Ativo";
    check(!m || (m.status===category && (!m.birthDate || m.birthDate===q.birthDate)), "Confira a situação e o nascimento no cadastro existente.");
    check((m?.id || "new") === v.member, "Confira o ID DeMolay.");
    if (!m) {
      m = {
        id: ref(),
        name: q.fullname,
        demolay: q.code,
        status: category,
        position: "Sem cargo",
      };
      d.members.push(m);
    }
    check(q.grade==="Maçom" || validCohort(q.cohort), "Confira a gestão de iniciação.");
    m.position = "Sem cargo";
    if(!m.birthDate && q.birthDate)confirmBirth(m,{date:q.birthDate,hold:m.holdSenior?'on':''});
    if(q.grade==="Maçom")m.lodge=q.lodge;
    if(q.grade!=="Sênior"||!m.grade)m.grade = q.grade;
    m.cohort = q.cohort;
    for (const field of ["preferred", "birthday", "joined"])
      if (q[field] && (!m[field] || m[field] === "Não informado"))
        m[field] = q[field];
    check(
      m &&
        m.status === category &&
        !d.access.some(
          (x) =>
            x.email.toLowerCase() === v.email ||
            x.member === m.id ||
            (q.userId && x.userId === q.userId),
        ),
      "Confira o cadastro e os acessos já vinculados.",
    );
    d.access.push({
      id: ref(),
      member: m.id,
      email: v.email,
      ...(q.userId ? { userId: q.userId } : {}),
      role: syncRole(m),
    });
  } else throw Error("Ação desconhecida.");
  return d;
}

export function reconcileResponses(d) {
  const events = new Set(d.events.map((x) => x.id));
  const lists = new Map(d.lists.map((x) => [x.id, x]));
  return d.responses.flatMap((x) => {
    if (x.op === "rsvp") return events.has(x.id) ? [x] : [];
    const list = lists.get(x.id);
    if (!list) return [];
    const present = list.marks?.[x.member] === "Presente";
    if (x.op === "sign" && !present) return [];
    if (x.op === "reason" && x.status === "Pendente" && present)
      return [{ ...x, status: "Presença registrada" }];
    return [x];
  });
}
