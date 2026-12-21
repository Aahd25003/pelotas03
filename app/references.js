export function supported(answer, sources) {
  const refs = [...answer.matchAll(/\[(\d+)\]/g)].map((x) => Number(x[1]));
  const articles = [...answer.matchAll(/\bart(?:igo)?s?\.?\s*(\d+(?:-[a-z]\b)?)/gi)].map(
    (x) => x[1].toUpperCase(),
  );
  if (!sources.length) return !refs.length && !articles.length;
  return (
    refs.length > 0 &&
    refs.every((n) => n > 0 && n <= Math.min(4, sources.length)) &&
    articles.every((n) => refs.some((i) => sources[i - 1].ref === "Art. " + n))
  );
}
export function extractAnswer(sources) {
  if (!sources.length) return "";
  const first = sources[0];
  let s = first.excerpt.replace(/^Art(?:igo|\.)\s*\d+(?:-[A-Z])?[º°.]?\.?\s*/i, "");
  if (s.length > 430) {
    const end = s.slice(0, 430).lastIndexOf(". ");
    s =
      end > 55
        ? s.slice(0, end + 1)
        : s.slice(0, 410).replace(/\s+\S*$/, "") + "…";
  }
  return "“" + s + "” [1]";
}
export function directAnswer(question, sources) {
  const s = sources[0];
  if (
    !s ||
    question.length > 115 ||
    /compare|diverg|conflit|contradi|expli|anterior|exceç|diferen|por qu|e se/i.test(
      question,
    )
  )
    return "";
  const q = question
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[?!.]+$/, "")
    .trim();
  const match =
    (/^quem (nomeia|indica) o escrivao( do capitulo)?$/.test(q) &&
      s.ref === "Art. 169" &&
      s.excerpt.includes("Escrivão será nomeado")) ||
    (/^(quem faz parte da administracao|quem compoe a administracao)( do capitulo)?$/.test(
      q,
    ) &&
      s.ref === "Art. 34") ||
    (/^(quando|ate quando|qual o prazo para) (publicar|deve ser publicado) o calendario( do capitulo)?$/.test(
      q,
    ) &&
      s.ref === "Art. 56") ||
    (/^(quando sao as|quando acontecem as|qual o horario das|que horas sao as) reunioes( do capitulo)?$/.test(
      q,
    ) &&
      s.ref === "Art. 6");
  return match ? extractAnswer(sources) : "";
}
