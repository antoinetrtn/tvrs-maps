import { discover, mastered, pending, respond } from "../solo";

// Alternate the two cultural questions on successive rounds.
export function startCountry(id, lang, round = 0) {
  const row = discover(id, lang);
  const core = row.steps.filter((s) => s.kind !== "knowledge");
  const pool = row.steps.filter(
    (s) => s.kind === "knowledge" && ["choice", "text"].includes(s.answer_type)
  );
  const fact = pool[Math.max(0, round) % pool.length];
  return {
    ...row,
    steps: [
      ...core,
      { ...fact, title: lang === "en" ? "General knowledge" : "Culture G", level: core.length + 1 },
    ],
  };
}

export const masteryBonus = 2;
export const points = (row) =>
  row.attempts.reduce((sum, a) => sum + a.points, 0) + (mastered(row) ? masteryBonus : 0);
export const sum = (rows) => rows.reduce((n, r) => n + points(r), 0);
export function advance(row, value) {
  const index = pending(row);
  if (index < 1) return row;
  return respond(row, index, value);
}
export function catalog(ids, progress, lang, round) {
  return ids.map((id) => progress[id] ?? startCountry(id, lang, round));
}
export function mistakes(rows) {
  return rows.flatMap((r) => r.steps.filter((step, i) => r.attempts[i]?.ok === false));
}
