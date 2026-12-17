export const monthNow = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" })
    .format(new Date())
    .slice(0, 7);
export const today = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(
    new Date(),
  );
export const br = (n) =>
  Number(n).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const when = (s) => s?.split("-").reverse().join("/") || "A definir";
export const initials = (s) =>
  s
    ?.trim()
    .split(/\s+/)
    .filter((_, i, a) => i === 0 || i === a.length - 1)
    .map((t) => t[0])
    .join("")
    .toUpperCase();
export const percent = (a) =>
  a.length
    ? Math.round((100 * a.filter((t) => t === "Presente").length) / a.length)
    : 0;
export const marks = (d, id) =>
  d.lists
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((e) => e.marks?.[id])
    .filter(Boolean);
export const income = (m) =>
  m.paid === "Pendente"
    ? 0
    : Math.round(100 * m.value) * (m.type === "Despesa" ? -1 : 1);
export function report(d, month, financial) {
  const events = d.events.filter((e) => e.date.startsWith(month)),
    lists = d.lists.filter((e) => e.date.startsWith(month)),
    att = lists.flatMap((e) => Object.values(e.marks || {})),
    items = d.money.filter((e) => e.date.startsWith(month));
  const sum = (f) =>
    items
      .map(income)
      .filter(f)
      .reduce((a, b) => a + b, 0) / 100;
  return [
    "Capítulo Pelotas nº 03 • Gestão " + d.term,
    "Relatório de " + when(month),
    "",
    d.members.filter((m) => m.status === "Ativo").length + " membros ativos",
    events.length + " eventos no calendário",
    lists.length + " listas de presença",
    att.length
      ? "Frequência registrada de " + percent(att) + "%"
      : "Sem chamadas preenchidas",
    "",
    ...events.map((e) => when(e.date) + " · " + e.name + (e.status==="Realizado"&&!d.sessions?.find(s=>s.id===e.id)?.minutes?" · Ata pendente":"")),
    ...lists.map(
      (e) =>
        when(e.date) +
        " · " +
        e.name +
        " · " +
        Object.values(e.marks || {}).filter((x) => x === "Presente").length +
        " presentes",
    ),
    ...(financial
      ? [
          "",
          "Prestação de contas",
          "Entradas " + br(sum((n) => n > 0)),
          "Saídas " + br(-sum((n) => n < 0)),
          "Resultado " + br(sum(() => true)),
          "Em aberto " +
            br(
              items
                .filter((m) => m.paid === "Pendente")
                .reduce((s, m) => s + Number(m.value), 0),
            ),
          ...items.map(
            (m) =>
              when(m.date) +
              " · " +
              m.name +
              " · " +
              (m.fund || "Caixa") +
              " · " +
              br(m.value) +
              " · " +
              (m.paid || m.type),
          ),
        ]
      : []),
  ].join("\n");
}
export function pix(config, m) {
  const tlv = (k, v) => k + String(v.length).padStart(2, "0") + v;
  const clean = (s) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toUpperCase()
      .replace(/[^A-Z0-9 ]/g, "")
      .trim();
  const tx = m.id.replace(/[^a-z0-9]/gi, "").slice(-25) || "***";
  const raw =
    "000201" +
    tlv("26", tlv("00", "br.gov.bcb.pix") + tlv("01", config.pix)) +
    "520400005303986" +
    tlv("54", Number(m.value).toFixed(2)) +
    "5802BR" +
    tlv("59", clean(config.receiver).slice(0, 25)) +
    tlv("60", clean(config.city).slice(0, 15)) +
    tlv("62", tlv("05", tx)) +
    "6304";
  let crc = 65535;
  for (const ch of raw) {
    crc ^= ch.charCodeAt(0) << 8;
    for (let i = 0; i < 8; i++)
      crc = ((crc << 1) ^ (crc & 32768 ? 4129 : 0)) & 65535;
  }
  return raw + crc.toString(16).toUpperCase().padStart(4, "0");
}
