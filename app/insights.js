import { today, when, br, marks, percent, income } from "./core.js";
export function overview(d, mid, day = today()) {
  const me = d.members.find((x) => x.id === mid),
    fees = me
      ? d.money.filter(
          (x) =>
            x.type === "Mensalidade" &&
            x.member === mid &&
            x.paid === "Pendente",
        )
      : [],
    a = me ? marks({ lists: d.lists.filter((x) => x.date <= day) }, mid) : [];
  const birthdays = d.members
    .filter(
      (x) =>
        x.status === "Ativo" && x.birthday?.slice(0, 2) === day.slice(5, 7),
    )
    .sort((a, b) => a.birthday.localeCompare(b.birthday));
  return {
    me,
    fees,
    birthdays,
    a,
    total: fees.reduce((n, x) => n + Math.round(100 * x.value), 0) / 100,
  };
}
export function cashSeries(d, month) {
  if (!month) return [];
  const [year, m] = month.split("-").map(Number);
  return Array.from({ length: 6 }, (_, i) => {
    const key = new Date(Date.UTC(year, m - 6 + i, 1))
      .toISOString()
      .slice(0, 7);
    const entries = d.money.filter((x) => x.date?.startsWith(key));
    const paid = entries.map(income);
    return {
      key,
      inflow: paid.reduce((a, b) => a + Math.max(b, 0), 0) / 100,
      outflow: -paid.reduce((a, b) => a + Math.min(b, 0), 0) / 100,
      balance:
        d.money.reduce(
          (a, x) => a + (x.date && x.date.slice(0, 7) <= key ? income(x) : 0),
          0,
        ) / 100,
      pending:
        entries
          .filter((x) => x.type === "Mensalidade" && x.paid === "Pendente")
          .reduce((a, x) => a + Math.round(x.value * 100), 0) / 100,
    };
  });
}
export const isMeeting = (e) =>
  /reuni[aã]o|ritual[ií]stica|administrativa/i.test([e.name, e.type].join(" "));
export const upcoming = (x, now = Date.now()) => x.status!=="Realizado"&&x.status!=="Cancelado"&&
  Date.parse(
    x.date +
      "T" +
      (x.time ? x.time.slice(0, 5) + ":00" : "23:59:59.999") +
      "-03:00",
  ) > now;
export function consult({ data: d, mid }, question, day = today()) {
  const q = question
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  const { me, fees, a, total, birthdays } = overview(d, mid, day);
  const events = d.events
    .filter(
      (x) =>
        x.date >= day &&
        (day !== today() || upcoming(x)) &&
        (!/reuniao/.test(q) || isMeeting(x)),
    )
    .sort((x, y) => (x.date + x.time).localeCompare(y.date + y.time));
  const link = "Vincula tua conta a um membro para consultar teus dados.";
  if (
    /minha.*(frequencia|presenca|falta)|quantas.*(faltei|compareci)/.test(q)
  ) {
    if (!me) return link;
    const months = q.match(/ultimos? (\d+|tres) meses/),
      count = months ? Math.min(120, Math.max(1, Number(months[1]) || 3)) : 0;
    const [y, m] = day.split("-").map(Number),
      start = count
        ? new Date(Date.UTC(y, m - count, 1)).toISOString().slice(0, 10)
        : "";
    const reg = marks(
      { lists: d.lists.filter((x) => x.date >= start && x.date <= day) },
      mid,
    );
    return reg.length
      ? "Tua frequência " +
          (start ? "desde " + when(start) : "nas chamadas registradas") +
          " é de " +
          percent(reg) +
          "%. Compareceste a " +
          reg.filter((x) => x === "Presente").length +
          " de " +
          reg.length +
          (reg.length === 1 ? " chamada." : " chamadas.")
      : "Ainda não há chamadas com tua frequência nesse período.";
  }
  if (/minha.*mensalidade|quanto devo|meus debitos/.test(q))
    return !me
      ? link
      : fees.length
        ? "Tens " +
          fees.length +
          (fees.length === 1
            ? " mensalidade em aberto de "
            : " mensalidades em aberto, somando ") +
          br(total) +
          "."
        : "Tuas mensalidades estão em dia.";
  if (/saldo.*caixa|quanto.*caixa/.test(q))
    return (
      "Saldo registrado em caixa de " +
      br(d.balance ?? d.money.reduce((s, x) => s + income(x), 0) / 100) +
      "."
    );
  if (
    /proxim[oa].*(reuniao|evento|compromisso)/.test(q) &&
    !/(crie|gere|escreva|informativo|redija)/.test(q)
  ) {
    const x = events[0];
    return x
      ? [
          x.name,
          when(x.date),
          x.time || "Horário a definir",
          x.place || "Local a definir",
        ].join(" · ")
      : "Não encontrei uma data futura no calendário.";
  }
  if (/aniversariantes/.test(q))
    return (
      birthdays.map((x) => when(x.birthday) + " · " + x.name).join("\n") ||
      "Nenhum aniversário registrado neste mês."
    );
  if (/quantas (reunioes|chamadas)/.test(q))
    return (
      "Há " +
      d.lists.filter((x) => x.date <= day).length +
      " listas de presença até hoje no portal."
    );
  return "";
}

export function frequency(d, rights, mid, filters = {}, day = today()) {
  const end = filters.end || day.slice(0,7);
  const [year, month] = end.split("-").map(Number);
  const months = Array.from({length:6}, (_,i) =>
    new Date(Date.UTC(year,month-6+i,1)).toISOString().slice(0,7));
  const members = d.members.filter(m => rights.call ?
    (!filters.grade || (m.status==="Sênior"?"Sênior":m.grade) === filters.grade) &&
    (!filters.cohort || m.cohort === filters.cohort) &&
    (!filters.id || m.id === filters.id) : mid && m.id === mid);
  const lists = d.lists.filter(l => l.date && l.date <= day &&
    l.date.slice(0,7) <= end && (!filters.recent || l.date >= months[0]))
    .sort((a,b) => (b.date+(b.time||"")).localeCompare(a.date+(a.time||"")));
  const valid = v => ["Presente","Ausente","Justificada"].includes(v);
  function count(values) {
    const present = values.filter(v => v==="Presente").length;
    const absent = values.filter(v => v==="Ausente").length;
    return {present, absent, justified:values.length-present-absent,
      total:values.length, rate:values.length ? percent(values) : null};
  }
  const rows = members.map(m => {
    const a = lists.map(l => l.marks?.[m.id]).filter(valid);
    let streak = 0;
    while (a[streak] === "Ausente") streak++;
    return {m, ...count(a), streak};
  }).filter(x => x.total).sort((a,b)=>a.m.name.localeCompare(b.m.name,"pt-BR"));
  const records = lists.map(l=>({key:l.date.slice(0,7),
    data:members.map(m=>l.marks?.[m.id]).filter(valid)})).filter(x=>x.data.length);
  const series = months.map(key=>({key,...count(records.filter(x=>x.key===key).flatMap(x=>x.data))}));
  const prev = series[4].rate, last = series[5].rate;
  return {rows,series,summary:count(records.flatMap(x=>x.data)),calls:records.length,
    delta:prev==null || last==null ? null : last-prev,
    alerts:rights.manage ? rows.filter(x=>x.m.status==="Ativo" && x.streak>=3) : []};
}

export function frequencyCsv(report) {
  const cell = value => {
    const s = String(value ?? "");
    return '"' + (/^\s*[=+@-]/.test(s) ? "'" : "") + s.replaceAll('"','""') + '"';
  };
  const numbers = x => [x.present,x.absent,x.justified,x.total,x.rate==null?"":x.rate+"%"];
  const head = ["Presenças","Faltas","Justificadas","Registros","Frequência"];
  return "\uFEFF"+[["Membro","Grau","Gestão de iniciação",...head],
    ...report.rows.map(x=>[x.m.name,x.m.grade,x.m.cohort,...numbers(x)]),
    ["Total","","",...numbers(report.summary)],[],["Mês",...head],
    ...report.series.map(x=>[x.key,...numbers(x)])]
    .map(row=>row.map(cell).join(";")).join("\r\n");
}
