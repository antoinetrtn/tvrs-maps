import { countryDataMap } from "../data/gameData";
import { facts } from "./facts";
const flags = Object.values(countryDataMap)
  .map((c) => c.iso2)
  .filter(Boolean);
const fold = (value) =>
  String(value)
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const rotate = (items, n) => items.slice(n).concat(items.slice(0, n));

export const nameOf = (id, lang = "fr") => countryDataMap[id]?.[`name_${lang}`] || id;

function stepsFor(id, lang, round) {
  const { iso2, capital, capital_fr } = countryDataMap[id];
  const steps = [
    { title: lang === "fr" ? "Pays" : "Country", answer: nameOf(id, lang), kind: "country" },
  ];
  if (capital)
    steps.push({
      kind: "capital",
      title: lang === "fr" ? "Capitale" : "Capital",
      answer: lang === "fr" ? capital_fr || capital : capital,
      aliases: [capital, capital_fr].filter(Boolean),
    });
  if (iso2) {
    const at = flags.indexOf(iso2);
    const pool = [0, 11, 45, 91].map((i) => flags[(at + i) % flags.length]);
    steps.push({
      kind: "flag",
      title: lang === "fr" ? "Drapeau" : "Flag",
      answer: iso2,
      options: rotate(pool, at % 4),
    });
  }
  const pool = facts(countryDataMap[id], lang);
  steps.push(pool[Math.max(0, round) % pool.length]);
  return steps.map((step, i) => ({ ...step, country_id: id, level: i + 1 }));
}

export function accepts(step, value) {
  if (!String(value).trim()) return false;
  if (step.answer_type === "number")
    return Math.abs(Number(value) - Number(step.answer)) <= (step.tolerance || 0);
  if (step.answer_type === "order" || step.answer_type === "choice" || step.kind === "flag")
    return step.answer === value;
  return [step.answer, ...(step.aliases || [])].some((a) => fold(a) === fold(value));
}

export function describe(step, value) {
  if (step.kind === "flag")
    return Object.values(countryDataMap).find((c) => c.iso2 === value)?.name_fr || value;
  if (step.answer_type === "order") return JSON.parse(value).join(" → ");
  return [value, step.unit].filter(Boolean).join(" ");
}

export function discover(id, lang = "fr", round = 0) {
  return {
    id,
    steps: stepsFor(id, lang, round),
    attempts: [{ ok: true, points: 10, value: nameOf(id, lang) }],
  };
}
export const level = (row) => row.attempts.filter((a) => a?.ok).length;
export const mastered = (row) => level(row) === row.steps.length;
export const pending = (row) => row.steps.findIndex((s, i) => !row.attempts[i]);
export function respond(row, index, value) {
  if (index <= 0 || row.attempts[index] || !row.steps[index]) return row;
  const ok = accepts(row.steps[index], value);
  const attempts = [...row.attempts];
  attempts[index] = { value, ok, points: ok ? 1 : 0 };
  return { ...row, attempts };
}

export function targets(rows, earned) {
  const max = rows.filter(mastered).length;
  const regions = new Set(rows.map((r) => countryDataMap[r.id].region)).size;
  return [
    [
      "Premier drapeau",
      rows.filter((r) => r.steps.some((s, i) => s.kind === "flag" && r.attempts[i]?.ok)).length,
      1,
      "Reconnaître un drapeau",
    ],
    ["Explorateur", rows.length, 10, "Nommer dix pays"],
    ["Grand tour", regions, 5, "Explorer cinq régions du monde"],
    ["Sans faute", max, 1, "Maîtriser un pays"],
    ["Collectionneur", max, 5, "Maîtriser cinq pays"],
    ["Centenaire", earned, 100, "Gagner cent points"],
  ].map(([label, count, goal, description]) => ({ label, count, goal, description }));
}
