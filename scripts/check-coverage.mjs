import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { relative } from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";

function git(...args) {
  return execFileSync("git", args, { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
}

function readLines(report) {
  const sources = new Map();
  let lines;
  for (const row of report.split(/\r?\n/)) {
    if (row.startsWith("SF:")) {
      lines = new Map();
      sources.set(relative(process.cwd(), row.slice(3)), lines);
    }
    const match = /^DA:(\d+),(\d+)/.exec(row);
    if (match) lines.set(Number(match[1]), Number(match[2]));
  }
  return sources;
}

function* addedLines(patch) {
  for (const hunk of patch.matchAll(/^@@ -[\d,]+ \+(\d+)(?:,(\d+))? @@/gm)) {
    const start = Number(hunk[1]);
    const count = Number(hunk[2] ?? 1);
    for (let i = 0; i < count; i++) yield start + i;
  }
}

export function assess(report, changes) {
  const sources = readLines(report);
  const uncovered = [];
  let total = 0;
  for (const [file, patch] of changes) {
    const lines = sources.get(file);
    for (const line of addedLines(patch)) {
      if (!lines) throw new Error("Fichier absent de la couverture LCOV — " + file);
      if (!lines.has(line)) continue;
      total++;
      if (lines.get(line) === 0) uncovered.push(file + ":" + line);
    }
  }
  const covered = total - uncovered.length;
  return { covered, total, uncovered, pass: covered * 100 >= 80 * total };
}

function* changesSince(base) {
  const sha = git("rev-parse", "--verify", "--end-of-options", base + "^{commit}").trim();
  const files = git(
    "diff",
    "--name-only",
    "--no-renames",
    "--diff-filter=AM",
    "-z",
    sha,
    "--",
    "src"
  );
  for (const file of files.split("\0")) {
    if (!/\.jsx?$/.test(file) || file.startsWith("src/tests/") || /\.(test|spec)\.jsx?$/.test(file))
      continue;
    yield [file, git("diff", "--no-renames", "--no-ext-diff", "--unified=0", sha, "--", file)];
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const base = process.argv[2] || "origin/main";
  const report = readFileSync("coverage/lcov.info", "utf8");
  const { covered, total, uncovered, pass } = assess(report, changesSince(base));
  console.log(
    total
      ? covered + "/" + total + " lignes modifiées couvertes (minimum 80 %)"
      : "Aucune ligne exécutable modifiée"
  );
  for (const entry of uncovered.slice(0, 50)) console.log("À tester", entry);
  if (!pass) process.exitCode = 1;
}
