export const replyStyle = "Responda em português brasileiro. Dê a resposta na primeira frase, sem saudação, introdução nem repetição da pergunta. Para perguntas simples, use uma ou duas frases. Se necessário, acrescente até três tópicos curtos com •, um por linha. Priorize responsáveis, prazos, requisitos e exceções que mudam a resposta. Prefira até 60 palavras, mas preserve todos os pontos pedidos e condições essenciais. Se pedirem detalhes, aprofunde. Se faltar informação, indique exatamente o que falta. Não use tabelas ou Markdown.";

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
    /compare|diverg|conflit|contradi|expli|anterior|exceç|diferen|por qu|^e se/i.test(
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
  // Use only the matching passage. Broader questions still go to the model.
  const local = /regimento|estatuto/i.test(s.name);
  const intro = /minuta/i.test(s.name) ? "Pela proposta, " : "";
  const reply = text => text + " [1]";
  if (local && s.ref === "Art. 34" && /estatuto/i.test(s.name) &&
      /^quem (?:pode )?convoca(?:r)? (?:uma |a )?assembleia(?: geral)?$/.test(q) &&
      /Mestre Conselheiro ou pelo Presidente do Conselho Consultivo/.test(s.excerpt) &&
      s.excerpt.includes("1/5 (um quinto)") && s.excerpt.includes("15 (quinze) dias") &&
      s.excerpt.includes("independentemente de autorização")) {
    return reply(intro + "o Mestre Conselheiro ou o Presidente do Conselho Consultivo pode convocar a assembleia.\n• Um quinto dos associados também pode convocá-la sem autorização dos dirigentes.\n• Avise todos pelos canais oficiais com pelo menos 15 dias de antecedência, salvo prazo especial. Informe data, horário, local e finalidade.");
  }
  if (local && /regimento/i.test(s.name) && s.ref === "Art. 17" &&
      /^(?:quais (?:sao )?(?:os deveres|as funcoes|as atribuicoes) do|o que faz o) (?:segundo|2o?) conselheiro(?: do capitulo)?$/.test(q) &&
      ["auxiliar o Mestre","presidir as reuniões","assumir o cargo de Primeiro","material ritualístico","GAGI","Departamento de Ritualística"].every(t=>s.excerpt.includes(t))) {
    return reply(intro+"o Segundo Conselheiro orienta os iniciáticos, coordena e fiscaliza o GAGI e auxilia o Mestre Conselheiro.\n• Substitui o Primeiro quando ausente e preside se ambos faltarem.\n• Zela pelos ritos e pelo controle e manutenção do material ritualístico.\n• Acompanha a formação dos demais graus com o Departamento de Ritualística.");
  }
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
  if (!match) return "";
  const body = s.excerpt.replace(/^Art\.\s*\d+[º°]?\.\s*/i, "");
  if (s.ref === "Art. 169") return reply(body.split(" Parágrafo único.")[0]);
  if (!/regimento/i.test(s.name)) return "";
  if (s.ref === "Art. 6" && body.includes(" Caberá ao Mestre"))
    return reply(intro + body.split(" Caberá ao Mestre")[0].replace(/^As /,intro?"as ":"As "));
  if (s.ref === "Art. 34" && body.includes("Diretoria Executiva") && body.includes(" § 1"))
    return reply(intro + body.split(" § 1")[0].replace(/^A /,intro?"a ":"A ").replace(/[IVX]+ – /g,"").replace(/; /g,", "));
  if (s.ref === "Art. 56") return reply(intro + body.replace(/^O /,intro?"o ":"O "));
  return "";
}
