import assert from "node:assert/strict";
import { test } from "node:test";
import { assess } from "./check-coverage.mjs";

const file = "src/demo.jsx";
const report = [
  "SF:" + file,
  "DA:2,1",
  "DA:3,2",
  "DA:4,1",
  "DA:5,1",
  "DA:9,0",
  "end_of_record",
].join("\n");
const change = (patch) => assess(report, [[file, patch]]);

test("80 % exactement passe, les lignes non exécutables sont ignorées", () => {
  assert.deepEqual(change("@@ -1,0 +2,5 @@\n@@ -4 +9 @@"), {
    total: 5,
    covered: 4,
    uncovered: ["src/demo.jsx:9"],
    pass: true,
  });
});
test("une ligne modifiée non couverte fait échouer le contrôle", () => {
  assert.equal(change("@@ -7 +9 @@ export function foo").pass, false);
});
test("suppression seule ou aucun changement", () => {
  assert.equal(change("@@ -2,5 +9,0 @@").total, 0);
  assert.equal(assess(report, []).pass, true);
});
test("refuse un fichier ajouté mais absent du rapport", () => {
  assert.throws(() => assess(report, [["src/new.js", "@@ -0,0 +1 @@"]]), /absent/);
});
