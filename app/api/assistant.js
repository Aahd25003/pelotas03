import { directAnswer } from "../references.js";
import { configure, infer } from "./cloud";
import { lookup } from "./search";
import books2026 from "./books.json";
const defaults = [...books2026.filter(b => b.scope === "Brasil"), ...__LOCAL_DRAFTS__];
export async function library(db) {
  const { results } = await db.prepare("SELECT id,scope,name FROM rules").all();
  return [
    ...defaults.map(({ name, scope }) => ({ name, scope })),
    ...results,
  ].filter((b) => ["Capítulo", "Brasil"].includes(b.scope));
}
export async function assist(db, role, body, secret) {
  const { action, question, scope, text, name, id } = body;
  const admin = role === "Administrador",
    edit = admin || role === "Diretoria";
  const fail = (error) => Response.json({ error }, { status: 400 });
  if (action === "connect" || action === "disconnect")
    return configure(db, role, secret, body);
  if (action === "draft" && typeof text === "string" && text.length <= 8000)
    return Response.json(await infer(db, secret, body, []));
  if (action === "calendar" || action === "notice") {
    if (
      (!edit && !(action === "notice" && role === "Escrivão")) ||
      typeof text !== "string" ||
      text.length > 8000
    )
      return fail("Agenda inválida ou acesso restrito.");
    return Response.json(await infer(db, secret, body, []));
  }
  if (action === "add" || action === "delete") {
    if (!admin)
      return fail("Apenas administradores podem editar a biblioteca.");
    if (action === "add") {
      if (
        !["Brasil", "Capítulo"].includes(scope) ||
        !name ||
        !text?.trim() ||
        text.length > 450000
      )
        return fail("Use um documento com texto de até 450 mil caracteres.");
      await db
        .prepare("INSERT INTO rules VALUES(?,?,?,?)")
        .bind(crypto.randomUUID(), scope, name.slice(0, 140), text)
        .run();
    } else await db.prepare("DELETE FROM rules WHERE id=?").bind(id).run();
    return Response.json({ library: await library(db) });
  }
  if (
    action !== "ask" ||
    typeof question !== "string" ||
    !question.trim() ||
    question.length > 600
  )
    return fail("Digite uma pergunta com até 600 caracteres.");
  const books = [
    ...defaults,
    ...(await db.prepare("SELECT name,scope,body AS text FROM rules").all())
      .results,
  ];
  const sources = lookup(
    question,
    books.filter(b => b.scope === "Brasil" || (b.scope === "Capítulo" && (defaults.includes(b) || !/estatuto|regimento/i.test(b.name)))),
    "Todas",
  );
  const answer = directAnswer(question, sources);
  if (answer)
    return Response.json({
      answer,
      direct: true,
      sources,
      notice: "Consulta direta · " + sources[0].name + " · " + sources[0].ref,
    });
  if (!sources.length && /\bart(?:igo)?\.?\s*\d+/i.test(question))
    return Response.json({
      direct: true,
      sources,
      answer:
        "Não encontrei esse artigo nos documentos disponíveis. Confere o número e o documento.",
    });
  return Response.json(await infer(db, secret, body, sources));
}
