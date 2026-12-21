import { today } from "./core.js";
import {anniversary} from "./trajectory.js";
export const grades = ["Iniciático", "DeMolay", "Sênior", "Maçom"];
export const keyID = (s) =>
  String(s || "")
    .trim()
    .toLowerCase();
export function validBirthday(s) {
  return (
    typeof s === "string" &&
    /^\d{2}-\d{2}$/.test(s) &&
    Number.isFinite(Date.parse("2000-" + s)) &&
    new Date("2000-" + s).toISOString().slice(5, 10) === s
  );
}
export const validCohort = (value) =>
  typeof value === "string" &&
  /^(19|20)\d{2}\/[12]$/.test(value) &&
  value.slice(0, 4) <= today().slice(0, 4);
export const eligible = (m, cohort) =>
  m.cohort === cohort && m.status === "Ativo" && m.grade === "Iniciático";
export function registration(body) {
  const field = (key, max) => {
    const s = body[key] ?? "";
    if (typeof s !== "string" || s.trim().length > max)
      throw Error("Confira o tamanho dos campos.");
    return s.trim();
  };
  const fullname = field("name", 100),
    grade = field("grade", 30),
    mason = grade==="Maçom",
    lodge = mason ? field("lodge",120) : "",
    code = mason ? "" : field("code", 40),
    cohort = mason ? "" : field("cohort", 6),
    picture = field("picture", 100000),
    joined = mason ? "" : field("joined", 10),
    birthDate = field("birthDate", 10);
  if (!/^\S+\s+.+/u.test(fullname)) throw Error("Informe nome e sobrenome.");
  if (mason && !/\p{L}/u.test(lodge)) throw Error("Informe o nome da Loja.");
  if (!mason && (!/^[\p{L}\d.-]+$/u.test(code) || !/[\p{L}\d]/u.test(code)))
    throw Error("Confira o ID DeMolay.");
  if (!mason && !validCohort(cohort))
    throw Error("Informe a gestão de iniciação, como 2026/2.");
  if (!grades.includes(grade)) throw Error("Selecione o grau.");
  const valid = (s) =>
    /^\d{4}-\d\d-\d\d$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString().startsWith(s);
  if (!valid(birthDate) || birthDate < "1900-01-01" || birthDate >= today())
    throw Error("Informe a data completa de nascimento.");
  if(grade==="Sênior" && anniversary(birthDate)>today())throw Error("O cadastro de Sênior exige 21 anos completos. Confere a data de nascimento.");
  if (!mason && (!valid(joined) || joined > today() || joined <= birthDate))
    throw Error("Informe a iniciação após o nascimento e até hoje.");
  const birthday = birthDate.slice(5);
  if (picture) {
    if (!/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/.test(picture))
      throw Error("Foto inválida.");
    let raw;
    try {
      raw = atob(picture.slice(23));
    } catch {
      throw Error("Foto inválida.");
    }
    if (raw.length < 100 || !raw.endsWith("\xff\xd9"))
      throw Error("Foto inválida.");
  }
  return { fullname, code, cohort, grade, lodge, picture, joined, birthDate, birthday };
}
export function unpack({ email, fullname, code, details }) {
  return {
    email,
    fullname,
    code,
    requestId: "",
    ...JSON.parse(details || "{}"),
  };
}

export const gradeLabel = grade => ["Maçom","Sênior"].includes(grade) ? grade : grade ? "Grau "+grade : "Não informado";
export function matchedMember(members,q){
  return q.grade==="Maçom"
    ? members.find(m=>m.grade==="Maçom" && keyID(m.name)===keyID(q.fullname) && keyID(m.lodge)===keyID(q.lodge))
    : members.find(m=>!!keyID(q.code)&&keyID(m.demolay)===keyID(q.code));
}
export function memberCategory(m){
  if(m.status==="Inativo")return "Inativo";
  if(["Maçom","Sênior"].includes(m.grade))return m.grade;
  return m.status;
}
