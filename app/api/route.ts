import {quota,validMoney} from "../../guard.js";
import {agenda,summary as councilSummary,bounds} from '../council.js';
import {council} from "./council.js";
import {promote,archiveAwards,anniversary} from '../trajectory.js';
// @ts-nocheck
import { ensureWeekly, changes, period } from "./weekly.js";
import { grades,memberCategory,validCohort, registration, unpack } from "../registration";
import {broadcast} from "../../push.js";
import {monthly,digest,safeOrder} from "../monthly.js";
import {invoke,seal,unseal} from "./cloud.js";
import {syncMeetings} from "../ritual";
import { migrate } from "../meetings";
import { library, assist } from "./assistant";
import { update, validate, syncRole } from "../permissions";
import {
  init,
  charge,
  rights,
  view,
  mutate,
  reconcileResponses,
} from "./portal";
import { today } from "../core";


export const dynamic = "force-dynamic";
const fail = (status, error = "Acesso restrito.") =>
  Response.json({ error }, { status });
const response = (obj) =>
  Response.json(obj, { headers: { "Cache-Control": "private,no-store" } });
function submitted(row) {
  if (!row || row.email.toLowerCase().endsWith("@sites.invalid")) return null;
  try {
    const x = unpack(row);
    if (x.draft || !x.requestId || !x.userId) return null;
    registration({ ...x, name: x.fullname });
    return x;
  } catch {
    return null;
  }
}
export async function handle(req,env,u) {
  const db=env.DB;
  // Server housekeeping on normal portal reads, including the sign-in page.
  // Only the server clock and the persisted chapter determine what is due.
  let weeklyIssue = false;
  const params = new URL(req.url).search;
  if (!u) return fail(401);
  const email = u.email.toLowerCase(),
    get = req.method === "GET",
    url = new URL(req.url);
  if (email.endsWith("@sites.invalid")) return fail(401);
  if (!get && req.headers.get("x-capitulo") !== "03") return fail(403);
  const row = await db.prepare("SELECT * FROM chapter WHERE id=1").first();
  if (!row) return fail(503, "Cadastro do Capítulo indisponível.");
  const saved = JSON.parse(row.data),
    d = init(migrate(structuredClone(saved)));
  const promoted=promote(d);
  const link =
      d.access.find((a) => a.userId === u.userId) ||
      d.access.find((a) => !a.userId && u.userId.startsWith("google:") && email.endsWith("@gmail.com") && a.email.toLowerCase() === email),
    mid = link?.member;
  // A different provider with the same email must not inherit an existing account.
  function responseConflict(){
    return Response.json({error:"Este e-mail já está vinculado. Usa o método de entrada original ou fala com a administração."},{status:403});
  }
  const primary = (env.ADMIN_EMAIL || "").trim().toLowerCase();
  const manager = primary ? u.userId.startsWith("google:") && email === primary : row.owner === u.userId;
  // Grants live outside editable chapter records and restored snapshots.
  await db.prepare("CREATE TABLE IF NOT EXISTS p03_admins(email TEXT PRIMARY KEY, granted TEXT NOT NULL)").run();
  const delegated = await db.prepare("SELECT email FROM p03_admins WHERE email=?").bind(email).first();
  const role =
    row.owner === u.userId || manager || (delegated && u.userId.startsWith("google:"))
      ? "Administrador"
      : link ? syncRole(d.members.find(m => m.id === mid)) : undefined;
  if(!link && role!=="Administrador" && d.access.some(a=>a.email?.toLowerCase()===email))return responseConflict();
  const upload = req.headers.get("content-type")?.startsWith("multipart/");
  const body = get || upload ? {} : await req.json();
  if(params==="?administrators"){
    if(!manager)return fail(403);
    if(!get){
      const target=typeof body.email==="string"?body.email.trim().toLowerCase():"";
      if(!["add","remove"].includes(body.action)||body.confirm!==target||
        target.length>254||target===primary||target===email||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target))return fail(400,"Confira o e-mail e a confirmação.");
      if(d.access.some(a=>a.userId===row.owner&&a.email?.toLowerCase()===target))return fail(400,"A conta proprietária é protegida.");
      const result=body.action==="add"?
        await db.prepare("INSERT OR IGNORE INTO p03_admins VALUES(?,?)").bind(target,new Date().toISOString()).run():
        await db.prepare("DELETE FROM p03_admins WHERE email=?").bind(target).run();
      if(!result.meta.changes)return fail(409,"Este acesso já foi alterado. Atualize a lista.");
    }
    return response({admins:(await db.prepare("SELECT email,granted FROM p03_admins ORDER BY email").all()).results});
  }
  if (
    link &&
    role !== "Administrador" &&
    !d.members.some((m) => m.id === mid && ["Ativo","Sênior","Maçom"].includes(m.status))
  )
    return fail(403);
  if (!role || (!link && body.action === "apply")) {
    const other=await db.prepare("SELECT details FROM pending WHERE email=?").bind(email).first();
    if(other && unpack(other).userId && unpack(other).userId!==u.userId)return responseConflict();
    if (get) {
      const row = await db
        .prepare("SELECT * FROM pending WHERE email=?")
        .bind(email)
        .first();
      return Response.json(
        {
          registration: true,
          email,
          initialName: u.fullName || "",
          pending: row && unpack(row).userId === u.userId ? unpack(row) : null,
        },
        { status: 403, headers: { "Cache-Control": "private,no-store" } },
      );
    }
    if (body.action === "apply") {
      if(!await quota(db,"apply",u.userId,12))return fail(429);
      let info;
      try {
        info = registration(body);
      } catch (e) {
        return fail(400, e.message);
      }
      const { fullname, code, ...details } = info;
      details.requestId = crypto.randomUUID();
      details.userId = u.userId;
      details.submitted = new Date().toISOString();
      await db
        .prepare(
          "INSERT OR REPLACE INTO pending(email,fullname,code,details) VALUES(?,?,?,?)",
        )
        .bind(email, fullname, code, JSON.stringify(details))
        .run();
      env.notify?.(d,d,row.owner,true);
      return response({ email, ...info, ...details });
    }
    return fail(403);
  }
  d.responses = reconcileResponses(d);
  const r = rights(d, role, mid),
    { admin, finance } = r;
  if(req.method==="GET" && !params) {
    try { await ensureWeekly(db); } catch { weeklyIssue=true; }
  }
  if(req.method==="GET" && params==="?weekly-check=1" && admin) {
    const current = await db.prepare("SELECT week FROM weekly_backups WHERE week=?").bind(period()).first();
    return current ? response({status:"weekly-ok",week:current.week}) : fail(503,"Cópia pendente.");
  }
  if(params==="?weekly-check=1")return fail(403);
  if(upload&&!await quota(db,"files",u.userId,25))return fail(429);
  if(!get&&["ask","calendar","draft","notice","connect","monthlySummary","councilBrief"].includes(body.action)&&!await quota(db,"ai",u.userId,24))return fail(429);
  const rev = row.rev;
  if(!get&&body.action==="councilBrief"){
    if(!r.council)return fail(403);
    if(!Number.isInteger(body.topic)||body.topic<0||body.topic>3)return fail(400);const topic=["Próximas prioridades","Participação","Metas","Transição"][Number(body.topic)]
    if(!topic)return fail(400)
    try{
      const ai=await db.prepare("SELECT sealed FROM ai_settings WHERE id=2").first()
      if(!ai)return response({offline:true})
      const savedBoard=await db.prepare("SELECT data FROM council03 WHERE term=?").bind(d.term).first()
      const [start,end]=bounds(d.term)
      const board=savedBoard?JSON.parse(savedBoard.data):{start,end,items:[]}
      const a=councilSummary(d,board,board.start,board.end)
      const deadlines=agenda(board).filter(x=>!x.period)
      const info={topic,frequencia:a.stats[0][1],chamadas:a.calls.length,alertas:a.alerts.length,diasCumpridos:a.stats[12][1],metas:board.items.filter(x=>x.kind==="Meta").length,atrasos:deadlines.filter(x=>x.gap<0).length,proximos7dias:deadlines.filter(x=>x.gap>=0&&x.gap<=7).length}
      const usage=await db.prepare("INSERT INTO ai_usage(day,total) VALUES (?,1) ON CONFLICT(day) DO UPDATE SET total=total+1 RETURNING total").bind("groq-"+today()).first()
      if(usage.total>100)return response({offline:true})
      const text=await invoke(await unseal(env.AI_CONFIG_KEY,ai.sealed),"Oriente a Tríade de um Capítulo DeMolay. Responda em português com até três ações concretas sobre o tópico, em texto simples. Use só os dados fornecidos. Sem chamadas não há frequência. Não invente regras, datas ou nomes.",JSON.stringify(info),850)
      return response({text})
    }catch{return response({offline:true})}
  }
  if(url.searchParams.has("council"))return council(db,d,r,get,body,rev,url.searchParams.get("previous"),url.searchParams.has("home"));
  if(get&&params==="?featured")return response({featured:d.featured?.until>=today()?d.featured:null});
  if(!get&&body.action==="monthlySummary"){
    if(!r.triad)return fail(403);
    if(body.rev!==rev)return fail(409,"Atualiza a lista antes de resumir.");
    if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(body.month))return fail(400);
    const groups=digest(monthly(d,body.month));
    if(!groups.length)return response({order:[]});
    try{
      const row=await db.prepare("SELECT sealed FROM ai_settings WHERE id=2").first();
      if(!row)return response({offline:true});
      const usage=await db.prepare("INSERT INTO ai_usage(day,total) VALUES (?,1) ON CONFLICT(day) DO UPDATE SET total=total+1 RETURNING total").bind("groq-"+new Date().toISOString().slice(0,10)).first();
      if(usage.total>100)return response({offline:true});
      const result=await invoke(await unseal(env.AI_CONFIG_KEY,row.sealed),
        "Resuma o fechamento ordenando as categorias por prioridade. Eventos urgentes primeiro, depois considere datas e quantidade. Devolva exclusivamente um array JSON com cada número kind recebido uma vez, sem texto.",
        JSON.stringify({today:today(),groups}),320);
      return response({order:safeOrder(groups,result)});
    }catch{return response({offline:true})}
  }
  // Separate tombstones keep the original encrypted notice and version intact.
  if((admin && (get || params==="?trash")) || params==="?notices"){
    await db.prepare("CREATE TABLE IF NOT EXISTS p03_trash(kind TEXT NOT NULL,item TEXT NOT NULL,removed TEXT NOT NULL,PRIMARY KEY(kind,item))").run();
  }
  if(params==="?trash"){
    if(!admin)return fail(403);
    if(get){
      const {results}=await db.prepare("SELECT t.kind,t.item,t.removed,r.summary,r.at,r.snapshot IS NOT NULL AS available FROM p03_trash t LEFT JOIN revisions r ON t.kind='version' AND r.rev=CAST(t.item AS INTEGER) ORDER BY t.removed DESC").all();
      if(results.some(x=>x.kind==="notice")){
        const rows=await db.prepare("SELECT n.id,n.content,n.created FROM p03_notices n JOIN p03_trash t ON t.kind='notice' AND t.item=n.id").all();
        const notices=new Map(rows.results.map(n=>[n.id,n]));
        for(const x of results.filter(x=>x.kind==="notice")){
          const n=notices.get(x.item);
          x.at=n?.created;
          try{x.summary=(await unseal(env.AI_CONFIG_KEY,n.content)).title}catch{x.summary="Notificação indisponível"}
        }
      }
      return response(results);
    }
    const {kind,item,action}=body;
    if(!["version","notice"].includes(kind)||typeof item!=="string"||!item||item.length>100||
      (kind==="version"&&!/^(0|[1-9][0-9]*)$/.test(item))||!["move","restore"].includes(action))return fail(400);
    if(kind==="notice")await db.prepare("CREATE TABLE IF NOT EXISTS p03_notices(id TEXT PRIMARY KEY,created TEXT,issuer TEXT,audience TEXT,content TEXT,result TEXT)").run();
    const source=kind==="version"?"SELECT 1 FROM revisions WHERE rev=?":"SELECT 1 FROM p03_notices WHERE id=?";
    const result=action==="move"?
      await db.prepare("INSERT OR IGNORE INTO p03_trash(kind,item,removed) SELECT ?,?,? WHERE EXISTS("+source+")").bind(kind,item,new Date().toISOString(),item).run():
      await db.prepare("DELETE FROM p03_trash WHERE kind=? AND item=?").bind(kind,item).run();
    return result.meta.changes?response({ok:true}):fail(409,"Registro ausente ou já alterado. Atualize a página.");
  }
  if(params==="?notices"){
    if(!get&&!admin)return fail(403);
    if(!get&&body.rev!==rev)return fail(409,"Os membros mudaram. Atualiza a página e confere os destinatários.");
    const secret=env.AI_CONFIG_KEY;
    if(!secret||secret.length!==64)return fail(503,"Configuração de avisos indisponível.");
    await db.prepare("CREATE TABLE IF NOT EXISTS p03_notices(id TEXT PRIMARY KEY,created TEXT,issuer TEXT,audience TEXT,content TEXT,result TEXT)").run();
    if(get){
      const history=admin&&req.headers.get("x-history")==="1";
      if(!history&&!link)return response([]);
      const rows=await db.prepare("SELECT * FROM p03_notices WHERE NOT EXISTS(SELECT 1 FROM p03_trash WHERE kind='notice' AND item=p03_notices.id) AND (?=1 OR EXISTS(SELECT 1 FROM json_each(audience) WHERE value=?)) ORDER BY created DESC LIMIT "+(history?"-1":"30")).bind(history?1:0,link?.id||"").all();
      const items=[];
      for(const row of rows.results){
        try{
          const {title,text,target,visible}=await unseal(secret,row.content);
          items.push({id:row.id,created:row.created,title,text,...(history?{target,visible,result:JSON.parse(row.result)}:{})});
        }catch{}
      }
      return response(items);
    }
    const {id,target,visible}=body;
    const title=typeof body.title==="string"?body.title.trim():"";
    const text=typeof body.text==="string"?body.text.trim():"";
    if(!/^[0-9a-f-]{36}$/.test(id)||!title||!text||title.length>60||text.length>300||typeof visible!=="boolean"||typeof target!=="string")return fail(400,"Confira o destinatário, o título e a mensagem.");
    const targets=new Set(d.access.filter(a=>(target==="all"||a.member===target)&&d.members.some(m=>m.status==="Ativo"&&m.id===a.member)).map(a=>a.id));
    if(!targets.size)return fail(400,"Nenhum membro ativo com acesso vinculado.");
    const content=await seal(secret,{title,text,target,visible});
    const claim=await db.prepare("INSERT OR IGNORE INTO p03_notices VALUES(?,?,?,?,?,NULL)").bind(id,new Date().toISOString(),u.userId,JSON.stringify([...targets]),content).run();
    if(!claim.meta.changes)return fail(409,"Este aviso já foi registrado. Confira o histórico.");
    let stats;
    try{
      const message=visible?{id,title,text}:{id,title:"Capítulo Pelotas nº 03",text:"Novo aviso da administração. Abre o portal para ler."};
      const {accepted,expired,failed,errors}=await broadcast(env,d,targets,null,message);
      stats={accepted,expired,failed,errors:[...new Set(errors||[])]};
    }catch{stats={unknown:true}}
    stats.accounts=targets.size;
    await db.prepare("UPDATE p03_notices SET result=? WHERE id=?").bind(JSON.stringify(stats),id).run();
    return response(stats);
  }
  if (!get && role) {
    try { await ensureWeekly(db); } catch { weeklyIssue=true; }
  }
  async function commit(next, summary, archive = false) {
    promote(next);
    const detail=changes(saved,next);
    if(detail) summary += " — " + detail;
    const json = JSON.stringify(next);
    if (new TextEncoder().encode(json).length > 1300000)
      return fail(413, "Espaço de registros insuficiente. Exporte os dados.");
    const stmts = [
      db
        .prepare(
          "INSERT INTO revisions SELECT rev,?,?,?,data FROM chapter WHERE id=1 AND rev=?",
        )
        .bind(email, new Date().toISOString(), summary, rev),
      db
        .prepare("UPDATE chapter SET data=?,rev=rev+1 WHERE id=1 AND rev=?")
        .bind(json, rev),
    ];
    if (!archive && rev > 30)
      stmts.push(
        db
          .prepare(
            "UPDATE revisions SET snapshot=NULL WHERE rev<? AND summary NOT LIKE 'Transição%' AND snapshot IS NOT NULL",
          )
          .bind(rev - 30),
      );
    if (body.op === "eraseMember" && body.action === "portal") {
      const promoted=promote(d);
  const link = saved.access.find((a) => a.member === body.id);
      if (link)
        stmts.push(
          db
            .prepare(
              "DELETE FROM pending WHERE email=? AND EXISTS(SELECT 1 FROM chapter WHERE id=1 AND rev=? AND data=?)",
            )
            .bind(link.email, rev + 1, json),
        );
      const scrub = `snapshot=json_set(snapshot,'$.members',json((SELECT json_group_array(json(value)) FROM json_each(snapshot,'$.members') WHERE json_extract(value,'$.id')<>?)),
      '$.access',json((SELECT json_group_array(json(value)) FROM json_each(snapshot,'$.access') WHERE json_extract(value,'$.member')<>?)),
      '$.responses',json((SELECT json_group_array(json(CASE WHEN json_extract(value,'$.member')=? AND json_extract(value,'$.op') IN ('reason','sign') THEN json_set(value,'$.value','Registro anônimo') ELSE value END)) FROM json_each(snapshot,'$.responses'))))
      WHERE snapshot IS NOT NULL AND EXISTS(SELECT 1 FROM json_each(snapshot,'$.members') WHERE json_extract(value,'$.id')=?) AND EXISTS(SELECT 1 FROM chapter WHERE id=1 AND rev=? AND data=?)`;
      const args=[body.id,body.id,body.id,body.id,rev+1,json];
      stmts.push(
        db.prepare("UPDATE weekly_backups SET "+scrub).bind(...args),
        db.prepare("UPDATE revisions SET actor=CASE WHEN actor=? THEN 'Anônimo' ELSE actor END, "+scrub).bind(link?.email||"",...args),
        db.prepare("UPDATE revisions SET actor=CASE WHEN actor=? THEN 'Anônimo' ELSE actor END, summary=CASE WHEN instr(summary,?)>0 OR (?<>'' AND instr(summary,?)>0) THEN 'Registro anonimizado' ELSE summary END WHERE EXISTS(SELECT 1 FROM chapter WHERE id=1 AND rev=? AND data=?)")
        .bind(link?.email||"",saved.members.find(m=>m.id===body.id)?.name||" ",link?.email||"",link?.email||"",rev+1,json)
      );
    }
    const result = await db.batch(stmts);
    return result[1].meta.changes
      ? null
      : fail(409, "Dados atualizados por outra pessoa. Recarregue a página.");
  }
  const queue = async () => {
    if (!admin) return { requests: [] };
    const rows = (
      await db
        .prepare("SELECT * FROM pending ORDER BY rowid DESC")
        .all()
    ).results
      .map(submitted)
      .filter(Boolean)
      .filter(
        (x) =>
          !d.access.some(
            (a) =>
              a.email.toLowerCase() === x.email ||
              (a.userId && a.userId === x.userId),
          ),
      );
    return {
      requests: rows,
    };
  };
  if (get) {
    if (url.searchParams.has("registrations"))
      return admin ? response(await queue()) : fail(403);
    if (url.searchParams.has("session"))
      return response({ rights: r, email, mid });
    const file = url.searchParams.get("file"),
      backup = url.searchParams.get("backup");
    if (file) {
      const photo = d.members.some((m) => m.photo === file) && !d.money.some(x=>x.proof===file),
        proof = d.money.some(
          (m) => m.proof === file && (finance || (!!mid && m.type==="Mensalidade" && m.member === mid)),
        );
      if (!photo && !proof) return fail(403);
      const object = await env.BUCKET.get(file);
      if (!object) return fail(404);
      return new Response(object.body, {
        headers: {
          "Content-Type": object.httpMetadata.contentType,
          "Cache-Control": "private,no-store",
          "X-Content-Type-Options": "nosniff",
          "Content-Disposition": photo
            ? "inline"
            : 'attachment; filename="comprovante.' +
              file.split(".").pop() +
              '"',
        },
      });
    }
    if(url.searchParams.has("weekly")){
      if(!admin)return fail(403);
      const key=url.searchParams.get("weekly");
      const record=await db.prepare("SELECT snapshot FROM weekly_backups WHERE week=?").bind(key).first();
      if(!record)return fail(404);
      return response(JSON.parse(record.snapshot));
    }
    if(url.searchParams.has("history")){
      if(!admin)return fail(403);
      const cursor=Number(url.searchParams.get("history"));
      if(!Number.isSafeInteger(cursor)||cursor<0)return fail(400);
      return response((await db.prepare("SELECT rev,actor,at,summary,snapshot IS NOT NULL AS available FROM revisions WHERE NOT EXISTS(SELECT 1 FROM p03_trash WHERE kind='version' AND item=CAST(revisions.rev AS TEXT)) AND rev<? ORDER BY rev DESC LIMIT 150").bind(cursor).all()).results);
    }
    if (backup !== null) {
      if (!admin) return fail(403);
      const record = await db
        .prepare("SELECT snapshot FROM revisions WHERE rev=? AND NOT EXISTS(SELECT 1 FROM p03_trash WHERE kind='version' AND item=CAST(revisions.rev AS TEXT))")
        .bind(Number(backup))
        .first();
      return record?.snapshot
        ? response(JSON.parse(record.snapshot))
        : fail(404);
    }
    const billed = charge(d);
    if (promoted || !saved.calendar271 || !saved.settings || billed) {
      const conflict = await commit(
        d,
        billed ? "Mensalidades automáticas" : "Atualização do portal",
      );
      if (conflict) return conflict;
      row.rev++;
    }
    if(admin && d.archives?.length){
      const removed=new Set((await db.prepare("SELECT item FROM p03_trash WHERE kind='version'").all()).results.map(x=>x.item));
      d.archives=d.archives.filter(a=>!removed.has(String(a.rev)));
    }
    const logs = admin
      ? (
          await db
            .prepare(
              "SELECT rev,actor,at,summary,snapshot IS NOT NULL AS available FROM revisions WHERE NOT EXISTS(SELECT 1 FROM p03_trash WHERE kind='version' AND item=CAST(revisions.rev AS TEXT)) ORDER BY rev DESC LIMIT 150",
            )
            .all()
        ).results
      : [];
    return response({
      data: { ...view(d, role, mid, r), goals: [] },
      rights: r,
      ...(manager?{manageAdmins:true}:{}),
      logs,
      weekly:admin?(await db.prepare("SELECT week,at,rev FROM weekly_backups ORDER BY week DESC LIMIT 12").all()).results:[],
      weeklyIssue:admin&&weeklyIssue,
      ...(await queue()),
      initialName: u.fullName || "",
      library: await library(db),
      ai: !!(await db.prepare("SELECT id FROM ai_settings WHERE id=2").first()),
      role,
      email,
      mid,
      rev: row.rev,
    });
  }
  if (upload) {
    const f = await req.formData(),
      kind = f.get("kind"),
      id = f.get("id"),
      file = f.get("file");
    if(!["photo","proof"].includes(kind)||typeof id!=="string"||!id||id.length>128||
      [...f.keys()].length!==4||["kind","file","id","rev"].some(k=>f.getAll(k).length!==1))return fail(400);
    if (Number(f.get("rev")) !== rev) return fail(409, "Recarregue a página.");
    const photo = kind === "photo",
      item = (photo ? d.members : d.money).find((x) => x.id === id);
    if (
      !item ||
      (photo
        ? !admin && mid !== id
        : item.type==="Despesa" ? !finance : item.type!=="Mensalidade" || (!finance && item.member !== mid) || item.paid !== "Pendente")
    )
      return fail(403);
    if(!file || typeof file.slice!=="function") return fail(400,"Selecione um arquivo.");
    const ext = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
      "application/pdf": "pdf",
    }[file?.type];
    if (!ext || (photo && ext === "pdf") || file.size > 5e6)
      return fail(400, "Envie JPG, PNG, WebP ou comprovante PDF até 5 MB.");
    const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    const magic = String.fromCharCode(...head);
    if (
      !(
        (ext === "pdf" && magic.startsWith("%PDF-")) ||
        (ext === "png" && magic.startsWith("\x89PNG\r\n\x1a\n")) ||
        (ext === "jpg" && head[0] === 255 && head[1] === 216) ||
        (ext === "webp" &&
          magic.startsWith("RIFF") &&
          magic.slice(8) === "WEBP")
      )
    )
      return fail(400, "O formato do arquivo não corresponde ao conteúdo.");
    const key = crypto.randomUUID() + "." + ext;
    await env.BUCKET.put(key, file.stream(), {
      httpMetadata: { contentType: file.type },
    });
    item[photo ? "photo" : "proof"] = key;
    const issue = await commit(
      d,
      photo ? "Foto de perfil" : "Comprovante anexado",
    );
    if (issue) await env.BUCKET.delete(key);
    return issue || response({ done: true });
  }
  if (body.action && body.action !== "portal") {
    if (body.action === "draft" && !r.secretary) return fail(403);
    const res = await assist(db, role, body, env.AI_CONFIG_KEY);
    if (
      res.ok &&
      ["connect", "disconnect", "add", "delete"].includes(body.action)
    )
      await commit(d, "Configuração da IA e biblioteca · " + body.action);
    return res;
  }
  if (body.rev !== rev)
    return fail(409, "Há alterações mais recentes. Recarregue a página.");
  let next, summary;
  if (body.action === "portal") {
    try {
      if(body.op==="launchCleanup"&&!manager)return fail(403);
      if (body.op === "grant" || body.op === "reject") {
        if (!admin) return fail(403);
        const row = await db
          .prepare("SELECT * FROM pending WHERE email=?")
          .bind(body.op === "grant" ? body.values.email : body.id)
          .first();
        if (!submitted(row) || unpack(row).requestId !== body.values.requestId)
          return fail(409, "Solicitação alterada. Atualize o portal.");
        body.values.request = unpack(row);
      }
      if (body.op === "reject") {
        if (body.values.confirm !== "APAGAR") return fail(400);
        if (!admin) return fail(403);
        await db
          .prepare("DELETE FROM pending WHERE email=?")
          .bind(body.id)
          .run();
        next = d;
      } else {
        next = mutate(d, body, r, mid, email);
        if (body.op === "grant" && body.values.request.picture) {
          const m = next.members.find(
            (x) => x.id === next.access.at(-1).member,
          );
          if (!m.photo) {
            const key = crypto.randomUUID() + ".jpg";
            await env.BUCKET.put(
              key,
              Uint8Array.from(
                atob(body.values.request.picture.slice(23)),
                (c) => c.charCodeAt(0),
              ),
              { httpMetadata: { contentType: "image/jpeg" } },
            );
            m.photo = key;
          }
        }
      }
      const names = {
        elevate: "Elevação em lote · " + body.values?.cohort,
        eraseMember: "Membro removido",
        transition: "Transição de gestão",

        confirmBirth:"Secretaria · Confirmação de nascimento",
        withdraw:"Resposta retirada",launchCleanup:"Limpeza das respostas de teste",
        profile: "Perfil",
        record: "Registro",
        pin:"Aviso principal fixado",unpin:"Aviso principal retirado",
        meeting:"Ficha e escala da reunião",detachMeeting:"Ficha desvinculada",
        syncCall: "Chamada atualizada",
        remove: "Exclusão",
        billing: "Mensalidades e Pix",
        policy: "Permissões",
        grant: "Aprovação de cadastro",
        reject: "Solicitação recusada",
        review: "Justificativa avaliada",
        reason: "Justificativa enviada",
        sign: "Assinatura de presença",
        rsvp: "Confirmação de evento",
        payment: "Comprovante avaliado",
      };
      summary =
        names[body.op] +
        (body.op === "payment"
          ? " · " + body.id + (body.values.approve ? " aprovado" : " devolvido")
          : "") +
        (body.k ? " · " + ({docs:"Documentos",teams:"Comissões",history:"Trajetória",budgets:"Orçamentos"}[body.k]||"Registro") : "");
    } catch (e) {
      return fail(400, e.message);
    }
  } else {
    if (!r.call) return fail(403);
    const data = body.data;
    if (
      !data ||
      !["lists", "events", "members", "money", "access"].every(
        (k) =>
          Array.isArray(data[k]) &&
          data[k].every((x) => x && typeof x.id === "string"),
      )
    )
      return fail(400);
    if (
      !finance &&
      r.manage &&
      JSON.stringify(data.money) !== JSON.stringify(view(d, role, mid, r).money)
    )
      return fail(403);
    if (
      admin &&
      data.members.some(
        (x) =>
          !x.name?.trim() ||
          (x.grade!=="Maçom" && !x.demolay?.trim() &&
            !d.members.some((m) => m.id === x.id && !m.demolay)),
      )
    )
      return fail(400, "Confira o nome e o ID DeMolay.");
    if (
      admin &&
      data.access.some((x) => !data.members.some((m) => m.id === x.member))
    )
      return fail(400, "Confira os membros vinculados às contas.");
    if (
      admin &&
      d.members.some((m) => !data.members.some((x) => x.id === m.id))
    )
      return fail(400, "Use a confirmação APAGAR.");
    if (admin && data.members.some((m) => m.grade!=="Maçom" && !validCohort(m.cohort)))
      return fail(400, "Confira a gestão de iniciação.");
    if (
      admin &&
      data.members.some(
        (m) =>
          !d.members.some((old) => old.id === m.id) &&
          m.position !== "Sem cargo",
      )
    )
      return fail(400, "Novos membros começam sem cargo.");
    if (
      admin &&
      d.access.some((a) => !data.access.some((x) => x.id === a.id)) &&
      body.confirm !== "APAGAR"
    )
      return fail(400, "Digite APAGAR para excluir o acesso.");
    if(admin)for(const m of data.members){
      const old=d.members.find(x=>x.id===m.id);
      if(m.grade==="Sênior" && old?.birthDate && anniversary(old.birthDate)>today())return fail(400,"Sênior exige 21 anos completos.");
      if(!grades.includes(m.grade) && (!old||old.grade!==m.grade))return fail(400,"Confira o grau ou vínculo.");
      if(m.grade==="Maçom"){
        if(typeof m.lodge!=="string"||m.lodge.length>120||!/\p{L}/u.test(m.lodge))return fail(400,"Informe a Loja.");
        if(old && old.grade!=="Maçom")return fail(400,"Mantenha o histórico DeMolay. Cadastre a Loja em um vínculo separado.");
        m.cohort="";m.demolay="";m.joined="";m.elevated="";
      }else if(old?.grade==="Maçom"||m.status==="Maçom")return fail(400,"Confira o vínculo maçônico.");
      m.status=memberCategory(m);
      if(!["Ativo","Sênior","Maçom","Inativo"].includes(m.status))return fail(400,"Situação inválida.");
      if(m.status!=="Ativo")m.position="Sem cargo";
    }
    const previousEntries=new Map(d.money.map(x=>[x.id,x]));
    if(finance&&!validMoney(data.money,previousEntries,d.members))return fail(400,"Confira valores, datas e mensalidades duplicadas.");
    if(finance && (new Set(data.money.map(x=>x.id)).size!==data.money.length ||
      data.money.some(entry=>{
        const old=previousEntries.get(entry.id);
        return old?.proof && (old.member!==entry.member || old.type!==entry.type);
      }))) return fail(400,"Confira lançamentos repetidos. Não é possível transferir um comprovante para outro titular ou tipo.");
    const base = update(d, data, role);
    next = {
      ...d,
      events: base.events.map(({ marks, ...e }) => e),
      lists: base.lists,
      money: finance ? data.money.map(({proof,...entry})=>{
        // Only the upload endpoint can attach a file. Never transfer receipts between members.
        const old=previousEntries.get(entry.id);
        return old?.proof && old.member===entry.member && old.type===entry.type
          ? {...entry,proof:old.proof} : entry;
      }) : d.money,
    };
    if (admin) {
      Object.assign(next, {
        members: data.members.map(({ mentor,level,birthDate,holdSenior,autoSenior,pastAwards,...m }) => {
          const old = d.members.find((x) => x.id === m.id);
          delete m.photo;
          if(old){
            if(old.photo)m.photo=old.photo;
            for(const key of ["birthDate","holdSenior","pastAwards","autoSenior"])m[key]=old[key];
            if(old.birthDate)m.birthday=old.birthDate.slice(5);
          }
          return old?.mentor ? { ...m, mentor: old.mentor } : m;
        }),
        access: data.access.map(({ userId, ...a }) => {
          const old = d.access.find(
            (x) =>
              x.id === a.id &&
              x.email.toLowerCase() === a.email.toLowerCase() &&
              x.member === a.member,
          );
          return old?.userId ? { ...a, userId: old.userId } : a;
        }),
        term: data.term,
      });
      for (const a of next.access)
        a.role = syncRole(next.members.find((m) => m.id === a.member));
    }
    summary = next.term !== saved.term ? "Alteração da gestão" : "Atualização";
  }
  for(const l of next.lists)l.term=saved.lists.find(x=>x.id===l.id)?.term||saved.term;
  archiveAwards(saved,next);
  promote(next);
  for (const m of next.members) {
    const old = saved.members.find((x) => x.id === m.id);
    if (old?.position !== m.position || old?.grade !== m.grade)
      next.history.unshift({
        id: crypto.randomUUID(),
        member: m.id,
        date: body.op === "elevate" ? body.values.date : today(),
        title: [next.term, m.position, m.grade].filter(Boolean).join(" · "),
      });
  }
  if (body.action !== "portal" && r.manage && body.data?.docs) {
    const before = new Set(d.docs.map((x) => x.id));
    const additions = body.data.docs.filter((x) => !before.has(x.id));
    if (
      additions.length &&
      r.secretary &&
      additions.every(
        (x) =>
          x.level === "Secretaria" &&
          x.kind === "Informativo" &&
          typeof x.text === "string",
      )
    )
      next.docs = [
        ...additions.map((x) => {
          next.docSerial = (next.docSerial || 0) + 1;
          return {
            ...x,
            serial:
              String(next.docSerial).padStart(3, "0") +
              "/" +
              today().slice(0, 4),
            term: next.term,
          };
        }),
        ...d.docs,
      ];
  }
  try{syncMeetings(next)}catch(e){return fail(400,e.message)}
  next.responses = reconcileResponses(next);
  const issue = validate(next);
  if (issue) return fail(400, issue);
  const fees = next.money
    .filter((m) => m.type === "Mensalidade")
    .map((m) => m.member + "|" + m.month);
  if (
    new Set(fees).size !== fees.length ||
    next.money.some(
      (m) =>
        !(Number(m.value) > 0) ||
        !Number.isSafeInteger(Math.round(Number(m.value) * 100)),
    )
  )
    return fail(400, "Revise valores e mensalidades repetidas.");
  const conflict = await commit(next, summary, body.op === "transition");
  if (!conflict && body.op !== "transition") env.notify?.(init(migrate(structuredClone(saved))),next,row.owner,false);
  if (!conflict && body.action === "portal" && body.op === "eraseMember") {
    const photo = saved.members.find((m) => m.id === body.id)?.photo;
    if (
      photo &&
      !next.members.some((m) => m.photo === photo) &&
      !next.money.some((m) => m.proof === photo)
    )
      await env.BUCKET.delete(photo);
  }
  if (!conflict && body.op === "grant")
    await db
      .prepare("DELETE FROM pending WHERE email=?")
      .bind(body.values.email)
      .run();
  return (
    conflict || response({ rev: rev + 1, access: admin ? next.access : [] })
  );
}
