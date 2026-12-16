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
export const upcoming = (x, now = Date.now()) =>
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
