// São Paulo civil time. Each period begins Sunday at 03:00.
export function period(now = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone:'America/Sao_Paulo',year:'numeric',month:'numeric',day:'numeric',
    hour:'numeric',hourCycle:'h23'
  }).formatToParts(now).map(p=>[p.type,Number(p.value)]));
  const date = new Date(Date.UTC(parts.year,parts.month-1,parts.day,parts.hour-3));
  date.setUTCDate(date.getUTCDate()-date.getUTCDay());
  return date.toISOString().slice(0,10);
}

export async function ensureWeekly(db, now = new Date()) {
  const week=period(now);
  if(await db.prepare('SELECT week FROM weekly_backups WHERE week=?').bind(week).first()) return week;
  await db.batch([
    db.prepare('INSERT OR IGNORE INTO weekly_backups(week,at,rev,snapshot) SELECT ?,?,rev,data FROM chapter WHERE id=1 AND json_valid(data)').bind(week,now.toISOString()),
    db.prepare('DELETE FROM weekly_backups WHERE week IN (SELECT week FROM weekly_backups ORDER BY week DESC LIMIT -1 OFFSET 12)')
  ]);
  if(!await db.prepare('SELECT week FROM weekly_backups WHERE week=?').bind(week).first()) throw Error('Backup indisponível');
  return week;
}

const fields = {members:'Membros',lists:'Chamadas',events:'Calendário',money:'Financeiro',access:'Acessos',teams:'Comissões',docs:'Documentos',budgets:'Orçamentos'};
export function changes(before,after){
  const lines=[];
  for(const [key,label] of Object.entries(fields)){
    const prev=new Map((before[key]||[]).map(x=>[x.id,x]));
    let added=0, edited=0;
    const changed=new Set();
    for(const x of after[key]||[]){
      const old=prev.get(x.id);
      prev.delete(x.id);
      if(!old){added++;continue}
      const keys=[...new Set([...Object.keys(old),...Object.keys(x)])].filter(k=>JSON.stringify(old[k])!==JSON.stringify(x[k]));
      if(keys.length)edited++;
      for(const k of keys) changed.add(k);
    }
    const labels={name:'nome',grade:'grau',position:'cargo',cohort:'gestão',status:'situação',marks:'presenças',value:'valor',paid:'pagamento',date:'data',time:'horário',place:'local',role:'permissão',demolay:'ID',birthday:'aniversário',joined:'iniciação',elevated:'elevação',email:'e-mail',photo:'foto',bio:'biografia',proof:'comprovante'};
    const details=[...changed].filter(k=>Object.hasOwn(labels,k)).map(k=>labels[k]).join(', ');
    if(added||edited||prev.size) lines.push(label+' · '+[added&&'inclusões '+added,edited&&'edições '+edited+(details?' ('+details+')':''),prev.size&&'exclusões '+prev.size].filter(Boolean).join(' · '));
  }
  return lines.join(' / ');
}
