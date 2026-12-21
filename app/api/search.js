import { norm } from "../reader.js";
const ignore = new Set(
  "que qual quais quando como pode deve sao tem dos das uma pela pelo para por sobre com ser quem meu minha onde artigo ordem demolay capitulo fazer segundo regulamento geral".split(
    " ",
  ),
);
const stem = (s) =>
  s
    .replace(/^(nomeia|nomea.*|nomeou)$/, "nomear")
    .replace(/^publica.*$/, "publicar")
    .replace(/^eleit.*$/, "eleito")
    .replace(/^reunioes$/, "reuniao")
    .replace(/oes$/, "ao")
    .replace(/s$/, "")
    .replace(/^secretario$/, "escrivao")
    .replace(
      /^(funcao|responsabilidade|dever|atribuicao|faz|compete|tarefa)$/,
      "atribuicao",
    )
    .replace(/^(eleito|eleger|eleicao)$/, "eleicao");
const cache = new WeakMap();
const indices = new WeakMap();
export function lookup(question, books, scope) {
  const q = norm(question),
    terms = [
      ...new Set(
        q
          .split(" ")
          .filter((t) => t.length > 2 && !ignore.has(t))
          .map(stem),
      ),
    ];
  if (q.includes("segundo conselheiro")) terms.push("segundo");
  const article = question.match(/\bart(?:igo)?\.?\s*0*(\d+(?:\s*[-–]\s*[a-z]\b)?)/i)?.[1].replace(/\s/g,"").replace("–","-").toUpperCase(),
    requested = [/\bregimento\b/, /\bestatuto\b/, /regulamento geral|norma nacional/].map(r=>r.test(q)),
    single = requested.filter(Boolean).length === 1 ? requested.indexOf(true) : -1,
    hits = [];
  for (const b of books) {
    if (scope !== "Todas" && scope !== b.scope) continue;
    if (single >= 0 && ![/regimento/i.test(b.name), /estatuto/i.test(b.name), b.scope === "Brasil"][single]) continue;
    let parts = cache.get(b);
    if (!parts) {
      parts = b.text
        .replace(/\r/g, "")
        .split(/(?=^[ \t]*(?:Art(?:igo|\.)\s*\d+|Anexo I$))/im);
      cache.set(b, parts);
    }
    let index = indices.get(b);
    if (!index) {
      index = new Map();
      indices.set(b, index);
    }
    let n = 0;
    for (let part of parts) {
      const title = part.trim().match(/^Art(?:igo|\.)\s*0*(\d+(?:-[A-Z])?)/i)?.[1]?.toUpperCase();
      if (article && title !== article) continue;
      const body = part.replace(/\s+/g, " ").trim();
      if (body.length < 10) continue;
      for (let j = 0; j < body.length; j += 1100) {
        const excerpt = body.slice(j, j + 1250),
          words = index.get(excerpt) || norm(excerpt).split(" ").map(stem);
        if (!index.has(excerpt)) index.set(excerpt, words);
        const matches = terms.filter((w) => words.includes(w));
        const office = q.match(/(mestre|primeiro|segundo) conselheiro/)?.[1];
        const intent =
          (/regimento/i.test(b.name) && office && /dever|atribuic|funcao|funcoes|responsabilidade|faz /.test(q) &&
            title === {mestre:"15",primeiro:"16",segundo:"17"}[office]) ||
          (/estatuto/i.test(b.name) && q.includes("assembleia") && q.includes("convoc") && title === "34") ||
          (/regimento/i.test(b.name) && /tesoureiro/.test(q) && /eleicao|candidat|requisito/.test(q) && title === "44-A") ||
          (/reuniao|reunioes/.test(q) &&
            /hora|quando|dia da semana/.test(q) &&
            /regimento interno/i.test(b.name) &&
            title === "6") ||
          (q.includes("administracao") &&
            /parte|compoe/.test(q) &&
            /regimento interno/i.test(b.name) &&
            title === "34") ||
          (q.includes("calendario") &&
            q.includes("public") &&
            /regimento interno/i.test(b.name) &&
            title === "56") ||
          (q.includes("escrivao") &&
            /nome|indica/.test(q) &&
            b.scope === "Brasil" &&
            title === "169");
        const score =
          (intent ? 50 : 0) - j/1100 +
          (/castelo|escudeiro/i.test(excerpt) && !/castelo|escudeiro/.test(q)
            ? -12
            : 0) +
          (article ? 30 : 0) +
          matches.length * 6 +
          matches.filter((w) => words.slice(0, 18).includes(w)).length * 2 +
          (b.scope === "Capítulo" ? 0.5 : 0);
        if ((intent || article || matches.length) && score > 1)
          hits.push({
            score,
            name: b.name,
            scope: b.scope,
            ref: title ? "Art. " + title : "Trecho " + ++n,
            excerpt,
          });
      }
    }
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, 6);
}
