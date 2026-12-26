// Natural Earth, populated places 1:10m, public domain.
// node scripts/town-lights.mjs ne_10m_populated_places_simple.geojson
// Source: https://naturalearthdata.com/downloads/10m-cultural-vectors/10m-populated-places/
import process from "node:process";
import { URL } from "node:url";
import console from "node:console";
import { readFile, writeFile } from "node:fs/promises";
const { features } = JSON.parse(await readFile(process.argv[2], "utf8"));
const cells = new Map();
for (const {
  properties: { pop_max: people },
  geometry: {
    coordinates: [lon, lat],
  },
} of features) {
  if (people < 50000 || !Number.isFinite(people)) continue;
  const cell = Math.floor((lat + 90) * 10) * 3600 + Math.floor((lon + 180) * 10);
  const size = people >= 1500000 ? 3 : people >= 500000 ? 2 : people >= 150000 ? 1 : 0;
  cells.set(cell, Math.max(cells.get(cell) ?? 0, size));
}
const packed = Array.from(cells, ([cell, size]) => 4 * cell + size).sort((a, b) => a - b);
await writeFile(
  new URL("../src/data/town-lights.json", import.meta.url),
  JSON.stringify(packed) + "\n"
);
console.log(packed.length, "urban cores");
