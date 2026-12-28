import { discover, mastered, pending, respond } from "../solo";

export { discover as startCountry };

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
  return ids.map((id) => progress[id] ?? discover(id, lang, round));
}
export function mistakes(rows) {
  return rows.flatMap((r) => r.steps.filter((step, i) => r.attempts[i]?.ok === false));
}
