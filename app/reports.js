import {zipSync,strToU8} from 'fflate';
import {income,br} from './core.js';
const chapter='Capítulo Pelotas nº 03';
const date=s=>s?.split('-').reverse().join('/')||'';
const tab=(name,cols,rows,widths,formats={})=>({name,cols,rows,widths,formats});
export function attendanceReport(a,period){
 const counts=x=>[x.present,x.absent,x.justified,x.total,x.rate==null?'':x.rate/100];
 const cols=['Presenças','Faltas','Justificadas','Registros','Frequência'];
 return {title:'Frequência',subtitle:period+'   |   '+a.calls+' chamadas',tabs:[
  tab('Por membro',['Nome','Grau','Gestão',...cols],a.rows.map(x=>[x.m.name,x.m.grade,x.m.cohort,...counts(x)]),[32,16,11,13,10,15,12,14],{7:'pct'}),
  tab('Resumo',['Período',...cols],[['Total filtrado',...counts(a.summary)]],[28,16,16,18,16,18],{5:'pct'}),
  tab('Últimos seis meses',['Mês',...cols],a.series.map(x=>[date(x.key),...counts(x)]),[28,16,16,18,16,18],{5:'pct'})
 ]};
}
export function backupReport(d,subtitle,month=''){
 const {members=[],events=[],lists=[],money=[],teams=[],docs=[],access=[],budgets=[],history=[],settings={}}=d;
 const names=new Map(members.map(m=>[m.id,m.name]));
 const person=id=>id?names.get(id)||'Membro removido':'';
 const entries=money.filter(x=>!month||x.date?.startsWith(month)).sort((a,b)=>String(a.date).localeCompare(String(b.date)));
 const paid=entries.map(income);
 const sum=fn=>paid.filter(fn).reduce((a,b)=>a+b,0)/100;
 const metrics=[['Entradas recebidas',br(sum(v=>v>0))],['Despesas pagas',br(Math.abs(sum(v=>v<0)))],['Resultado',br(sum(()=>true))],['Mensalidades pendentes',br(entries.filter(x=>x.type==='Mensalidade'&&x.paid==='Pendente').reduce((a,x)=>a+Math.round(100*x.value),0)/100)]];
 if(!month)metrics.unshift(['Membros ativos',members.filter(m=>m.status==='Ativo').length],['Eventos',events.length],['Chamadas',lists.length],['Documentos',docs.length]);
 const tabs=[
  tab('Visão geral',['Indicador','Valor'],metrics,[60,40]),
  tab('Financeiro',['Data','Tipo','Descrição','Membro','Mês','Situação','Valor'],entries.map(x=>[date(x.date),x.type,x.name,person(x.member),date(x.month),x.paid||'Efetivado',Number(x.value)]),[15,18,29,29,12,15,18],{6:'cash'})
 ];
 if(!month)tabs.push(
  tab('Membros',['Nome','ID DeMolay','Grau','Gestão','Cargo','Situação'],members.map(x=>[x.name,x.demolay,x.grade,x.cohort,x.position,x.status]),[33,16,17,12,28,14]),
  tab('Calendário',['Data','Hora','Evento','Local','Situação'],events.map(x=>[date(x.date),x.time,x.name,x.place,x.status]),[15,10,35,30,16]),
  tab('Chamadas',['Data','Atividade','Membro','Presença'],lists.flatMap(l=>{
    const marks=Object.entries(l.marks||{});
    return (marks.length?marks:[['','Sem marcações']]).map(([id,v])=>[date(l.date),l.name,person(id),v]);
  }),[16,34,34,21]),
  tab('Documentos',['Número','Tipo','Título','Acesso'],docs.map(x=>[x.serial,x.kind,x.title,x.level]),[17,25,48,17]),
  tab('Comissões',['Comissão','Presidente','Integrantes'],teams.map(x=>[x.title,person(x.leader),String(x.people||'').split(',').map(person).join(', ')]),[28,28,52]),
  tab('Orçamentos',['Descrição','Evento','Valor previsto'],budgets.map(x=>[x.title,events.find(e=>e.id===x.event)?.name,Number(x.value)]),[42,42,22],{2:'cash'}),
  tab('Registros',['Data','Membro','Honraria ou registro'],history.map(x=>[date(x.date),person(x.member),x.title]),[16,34,55]),
  tab('Acessos',['Membro','Perfil'],access.map(x=>[person(x.member),x.role]),[64,36]),
  tab('Configuração',['Item','Valor'],[['Mensalidade',br(settings.fee||0)],['Cobrança automática',settings.enabled?'Ativa':'Pausada'],['Início',date(settings.start)],['Cidade',settings.city],['Conteúdo','Resumo para consulta. O JSON contém os dados técnicos, textos e referências aos anexos.']],[35,65])
 );
 return {title:month?'Prestação de contas':'Relatório do backup',subtitle:'Gestão '+(d.term||'—')+'   |   '+subtitle,tabs};
}
const xml=s=>String(s??'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const col=i=>String.fromCharCode(65+i);
const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const pack='http://schemas.openxmlformats.org/package/2006/relationships';
export function workbook({title,subtitle,tabs}){
 const files={},put=(key,value)=>files[key]=strToU8(value);
 const relation=(id,type,path)=>'<Relationship Id="r'+id+'" Type="'+rel+'/'+type+'" Target="'+path+'"/>';
 const mime=(path,type)=>'<Override PartName="/xl/'+path+'" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.'+type+'+xml"/>';
 put('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+mime('workbook.xml','sheet.main')+mime('styles.xml','styles')+tabs.map((_,i)=>mime('worksheets/s'+i+'.xml','worksheet')).join('')+'</Types>');
 put('_rels/.rels','<Relationships xmlns="'+pack+'">'+relation(1,'officeDocument','xl/workbook.xml')+'</Relationships>');
 put('xl/workbook.xml','<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets>'+tabs.map((t,i)=>'<sheet name="'+xml(t.name)+'" sheetId="'+(i+1)+'" r:id="r'+i+'"/>').join('')+'</sheets></workbook>');
 put('xl/_rels/workbook.xml.rels','<Relationships xmlns="'+pack+'">'+relation('S','styles','styles.xml')+tabs.map((_,i)=>relation(i,'worksheet','worksheets/s'+i+'.xml')).join('')+'</Relationships>');
 const styles=[[0,0],[1,2],[2,3],[3,4],[0,0],[0,5],[0,0,9],[0,5,9],[0,0,164],[0,5,164]];
 put('xl/styles.xml','<styleSheet xmlns="'+ns+'"><numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;R$&quot; #,##0.00"/></numFmts><fonts count="4">'+['183350','FFFFFF','624511','FFFFFF'].map((c,i)=>'<font>'+(i?'<b/>':'')+'<sz val="'+(i===1?15:11)+'"/><color rgb="FF'+c+'"/><name val="Calibri"/></font>').join('')+'</fonts><fills count="6"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'+['102B4C','F5E7CA','254E70','EFF4F8'].map(c=>'<fill><patternFill patternType="solid"><fgColor rgb="FF'+c+'"/></patternFill></fill>').join('')+'</fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="10">'+styles.map(([font,fill,num])=>'<xf fontId="'+font+'" fillId="'+fill+'" borderId="0" numFmtId="'+(num||0)+'" xfId="0" applyNumberFormat="1" applyFill="1" applyFont="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>').join('')+'</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>');
 tabs.forEach(({name,cols,rows,widths,formats},i)=>{
  const last=col(cols.length-1);
  const lines=[[chapter+'   •   '+name],[title+'   |   '+subtitle],cols,...rows];
  const data=lines.map((row,r)=>{
   const height=r<3?[36,32,32][r]:Math.min(408,12+16*Math.max(1,...row.map((v,j)=>Math.ceil(String(v??'').length/(widths[j]*.8)))));
   return '<row r="'+(r+1)+'" ht="'+height+'" customHeight="1">'+row.map((v,j)=>{
    const style=r<3?r+1:(formats[j]==='cash'?8:formats[j]==='pct'?6:4)+(r%2===0?1:0);
    return '<c r="'+col(j)+(r+1)+'" s="'+style+'" '+(Number.isFinite(v)?'t="n"><v>'+v+'</v>':'t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is>')+'</c>';
   }).join('')+'</row>';
  }).join('');
  put('xl/worksheets/s'+i+'.xml','<worksheet xmlns="'+ns+'"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="3" topLeftCell="A4" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+widths.map((w,j)=>'<col min="'+(j+1)+'" max="'+(j+1)+'" width="'+w+'" customWidth="1"/>').join('')+'</cols><sheetData>'+data+'</sheetData><autoFilter ref="A3:'+last+lines.length+'"/><mergeCells count="2"><mergeCell ref="A1:'+last+'1"/><mergeCell ref="A2:'+last+'2"/></mergeCells><pageSetup orientation="landscape" paperSize="9" fitToWidth="1" fitToHeight="0"/></worksheet>');
 });
 return zipSync(files);
}

// A4 landscape, standard PDF fonts with Windows Latin encoding.
const win=s=>[...String(s??'')].map(c=>({'—':151,'–':150,'•':149,'’':146,'“':147,'”':148}[c]||(c.charCodeAt(0)<=255?c.charCodeAt(0):63))).map(n=>n.toString(16).padStart(2,'0')).join('');
function wrap(v,w,size){
 const lines=[];let line='',width=0;
 for(const word of String(v??'').replace(/\s+/g,' ').split(' ')){
   const measure=c=>size*(/[il.,:;! ']/.test(c)?.29:/[MW@%]/.test(c)?.96:/[A-ZÀ-Þ]/.test(c)?.76:.59);
   if(line&&width+[...word].reduce((n,c)=>n+measure(c),0)>w){lines.push(line.trim());line='';width=0}
   for(const c of word+' '){
     if(width+measure(c)>w){lines.push(line.trim());line='';width=0}
     line+=c;width+=measure(c);
   }
 }
 if(line.trim()||!lines.length)lines.push(line.trim());
 return lines;
}
export function reportPdf({title,subtitle,tabs}){
 const navy='.06 .16 .29',gold='.87 .71 .41',muted='.27 .36 .47',white='1 1 1';
 let pages=[],y=0;
 const add=s=>pages[pages.length-1]+=s+'\n';
 const rect=(x,top,w,h,color)=>add(color+' rg '+x+' '+(595-top-h)+' '+w+' '+h+' re f');
 const text=(s,x,top,size=10,color=navy,bold=false)=>add('BT /F'+(bold?2:1)+' '+size+' Tf '+color+' rg '+x+' '+(595-top)+' Td <'+win(s)+'> Tj ET');
 function page(){
   pages.push('');rect(0,0,842,80,navy);rect(0,80,842,3,gold);
   text('ORDEM DEMOLAY    /    PELOTAS Nº 03',34,25,10,gold,true);
   text(title,34,57,23,white,true);text(subtitle,360,53,11,white);
   rect(34,558,774,1,gold);text(chapter+'    •    Uso interno',34,577,9,muted);
   y=101;
 }
 page();
 for(const t of tabs){
  const widths=t.widths.map(w=>774*w/t.widths.reduce((a,b)=>a+b,0));
  function header(cont=false){
   text(t.name+(cont?'   /   continuação':''),34,y+14,14,navy,true);
   text(t.rows.length+(t.rows.length===1?' registro':' registros'),731,y+14,9,muted);y+=24;
   rect(34,y,774,25,'.14 .30 .44');
   let x=34;t.cols.forEach((c,j)=>{text(c,x+6,y+16,9,white,true);x+=widths[j]});y+=25;
  }
  if(y>450)page();
  header();
  if(!t.rows.length){text('Sem registros neste período.',40,y+16,10,muted);y+=23}
  t.rows.forEach((row,i)=>{
   const cells=row.map((v,j)=>wrap(Number.isFinite(v)&&t.formats[j]==='cash'?br(v):Number.isFinite(v)&&t.formats[j]==='pct'?Math.round(v*100)+'%':v,widths[j]-12,9.5));
   const total=Math.max(...cells.map(c=>c.length));
   for(let offset=0;offset<total;){
    if(y+Math.min(32,total-offset)*13+12>544){page();header(true)}
    const n=Math.min(total-offset,Math.floor((544-y-12)/13));
    rect(34,y,774,n*13+12,i%2?'.94 .96 .98':'.98 .985 .99');
    let x=34;
    cells.forEach((cell,j)=>{cell.slice(offset,offset+n).forEach((s,k)=>text(s,x+6,y+15+k*13,9.5,navy));x+=widths[j]});
    y+=n*13+12;offset+=n;
   }
  });
  y+=19;
 }
 const objs=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(5+i*2)+' 0 R').join(' ')+'] >>',...['Helvetica','Helvetica-Bold'].map(f=>'<< /Type /Font /Subtype /Type1 /BaseFont /'+f+' /Encoding /WinAnsiEncoding >>')];
 pages.forEach((p,i)=>{
  p+='BT /F1 9 Tf '+muted+' rg 722 18 Td <'+win('Página '+(i+1)+' de '+pages.length)+'> Tj ET\n';
  objs.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents '+(6+i*2)+' 0 R >>','<< /Length '+p.length+' >>\nstream\n'+p+'endstream');
 });
 let pdf='%PDF-1.4\n',xref='xref\n0 '+(objs.length+1)+'\n0000000000 65535 f \n';
 objs.forEach((o,i)=>{xref+=String(pdf.length).padStart(10,'0')+' 00000 n \n';pdf+=(i+1)+' 0 obj\n'+o+'\nendobj\n'});
 return strToU8(pdf+xref+'trailer\n<< /Size '+(objs.length+1)+' /Root 1 0 R >>\nstartxref\n'+pdf.length+'\n%%EOF\n');
}
