import {zipSync,strToU8} from "fflate";
import {today,when,income} from "./core.js";
export const kinds=["Ata","Ofício","Convocação","Informativo","Declaração de presença","Certificado","Prestação de contas"];
export const numberLine=x=>[x.kind,x.serial?"nº "+x.serial:"Minuta",x.term?"Gestão "+x.term:""].filter(Boolean).join(" · ");
export const chapter="Capítulo Pelotas nº 03";
export const foot="Ordem DeMolay   •   Pelotas, RS";
const cash=c=>(c/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
export function compose(d,r,f){
  const {kind,title,recipient,notes,month,signer,office}=f;
  if((!r.secretary&&!(r.finance&&kind===kinds[6]))||!kinds.includes(kind))throw Error("Acesso restrito.");
  const event=[...d.lists,...d.events].find(x=>x.id===f.event);
  const member=d.members.find(x=>x.id===f.member);
  const details=event?[event.name,when(event.date),event.time,event.place].filter(Boolean).join(" · "):"";
  const lines=[];
  if(kind===kinds[6]){
    if(!r.finance || !month)throw Error("Informe o mês e confira o acesso financeiro.");
    const rows=d.money.filter(x=>x.date?.startsWith(month)&&x.paid!=="Pendente");
    const values=rows.map(income);
    const sum=fn=>values.filter(fn).reduce((a,b)=>a+b,0);
    lines.push("Movimentação de "+when(month),"Entradas · "+cash(sum(v=>v>0)),
      "Saídas · "+cash(-sum(v=>v<0)||0),"Resultado do mês · "+cash(sum(()=>true)),
      "",...rows.map((x,i)=>[when(x.date),x.name||x.type,cash(values[i])].join(" · ")));
    if(!rows.length)lines.push("Nenhum lançamento liquidado neste mês.");
  }else if(kind===kinds[4]){
    if(!member || !d.lists.includes(event) || event.date>today() || event.marks?.[member.id]!=="Presente")
      throw Error("Selecione uma chamada realizada e um membro com presença registrada.");
    lines.push("Declaramos que "+member.name+" esteve presente na atividade indicada abaixo.",details);
  }else if(kind===kinds[5]){
    if(!member||!notes.trim())throw Error("Informe o homenageado e o motivo do certificado.");
    lines.push("O "+chapter+" confere este certificado a",member.name,details);
  }else if(kind==="Ofício"){
    if(!recipient.trim())throw Error("Informe o destinatário.");
    lines.push("À atenção de "+recipient.trim(),"Assunto · "+title,details);
  }else if(kind==="Ata"){
    lines.push(details);
    if(event?.marks && r.call)lines.push("Presenças registradas · "+Object.values(event.marks).filter(v=>v==="Presente").length);
    lines.push("Pauta e deliberações");
  }else {
    lines.push(kind==="Convocação"?"Convocamos os membros do Capítulo para a seguinte atividade.":"Irmãos, seguem as informações da atividade.",details);
  }
  if(!notes.trim() && (["Ofício","Ata"].includes(kind)||(!details && kind!==kinds[6])))throw Error("Preencha o conteúdo do documento.");
  return [...lines,notes.trim(),"Pelotas, "+new Date(today()+"T12:00:00").toLocaleDateString("pt-BR",{dateStyle:"long"})+".",
    [signer.trim(),office.trim()].filter(Boolean).join("\n")].filter(Boolean).join("\n\n");
}
const xml=s=>String(s).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
export function wordFile(x,logo){
  const rel="http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const pack="http://schemas.openxmlformats.org/package/2006/relationships";
  const ns="http://schemas.openxmlformats.org/wordprocessingml/2006/main";
  const p=(s,size=23,align="left",bold=false,color="162E4E")=>
    '<w:p><w:pPr>'+(bold?'<w:keepNext/>':'')+'<w:widowControl/><w:spacing w:after="150" w:line="345" w:lineRule="auto"/><w:jc w:val="'+align+'"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Georgia" w:hAnsi="Georgia"/>'+(bold?'<w:b/>':'')+'<w:color w:val="'+color+'"/><w:sz w:val="'+size+'"/></w:rPr><w:t xml:space="preserve">'+xml(s)+'</w:t></w:r></w:p>';
  const image='<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><wp:extent cx="800000" cy="800000"/><wp:docPr id="1" name="Brasão"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="1" name="Brasão"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="logo"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="800000" cy="800000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';
  const body=image+p(chapter,36,"center",true)+p(numberLine(x),20,"center",true,"896322")+p(x.title,32,"center",true)+x.text.split(/\r?\n/).map(s=>p(s,23,x.kind==="Certificado"?"center":"left")).join("");
  return zipSync({
    "[Content_Types].xml":strToU8('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="jpeg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>'),
    "_rels/.rels":strToU8('<Relationships xmlns="'+pack+'"><Relationship Id="doc" Type="'+rel+'/officeDocument" Target="word/document.xml"/></Relationships>'),
    "word/_rels/document.xml.rels":strToU8('<Relationships xmlns="'+pack+'"><Relationship Id="logo" Type="'+rel+'/image" Target="media/logo.jpeg"/><Relationship Id="foot" Type="'+rel+'/footer" Target="footer1.xml"/></Relationships>'),
    "word/media/logo.jpeg":logo,
    "word/footer1.xml":strToU8('<w:ftr xmlns:w="'+ns+'">'+p(foot,18,"center",false,"896322")+'<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:fldSimple w:instr="PAGE"/></w:p></w:ftr>'),
    "word/document.xml":strToU8('<w:document xmlns:w="'+ns+'" xmlns:r="'+rel+'"><w:body>'+body+'<w:sectPr><w:footerReference w:type="default" r:id="foot"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1250" w:right="1400" w:bottom="1300" w:left="1400" w:header="560" w:footer="600" w:gutter="0"/><w:pgBorders w:offsetFrom="page"><w:top w:val="single" w:sz="18" w:space="24" w:color="142F50"/><w:bottom w:val="single" w:sz="8" w:space="24" w:color="BE9859"/></w:pgBorders></w:sectPr></w:body></w:document>')
  });
}
