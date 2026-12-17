import { today } from "./core.js";
export const grades = ["Iniciático", "DeMolay"];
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
    code = field("code", 40),
    cohort = field("cohort", 6),
    grade = field("grade", 30),
    picture = field("picture", 100000),
    joined = field("joined", 10),
    birthDate = field("birthDate", 10);
  if (!/^\S+\s+.+/u.test(fullname)) throw Error("Informe nome e sobrenome.");
  if (!/^[\p{L}\d.-]+$/u.test(code) || !/[\p{L}\d]/u.test(code))
    throw Error("Confira o ID DeMolay.");
  if (!validCohort(cohort))
    throw Error("Informe a gestão de iniciação, como 2026/2.");
  if (!grades.includes(grade)) throw Error("Selecione o grau.");
  const valid = (s) =>
    /^\d{4}-\d\d-\d\d$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString().startsWith(s);
  if (!valid(birthDate) || birthDate < "1900-01-01" || birthDate >= today())
    throw Error("Informe a data completa de nascimento.");
  if (!valid(joined) || joined > today() || joined <= birthDate)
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
  return { fullname, code, cohort, grade, picture, joined, birthDate, birthday };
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
