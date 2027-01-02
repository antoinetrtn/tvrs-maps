import { DataTexture, NearestFilter } from "three";

import { forEachRiver } from "./globeTopographyStamper";

// Four short vectors per half-degree tile. Store endpoints in hundredths of
// degrees relative to the centre. Extend past tile edges for continuous joins.
export const GRID = [720, 360];
export const RIVER_WIDTH = [1.24, 2.95];
export const SLOTS = [
  [0, 0],
  [1, 0],
  [0, 1],
  [1, 1],
];
let atlas;

function writeSegment(buckets, [lat, lng], [endLat, endLng]) {
  const x = (lng + 180) * 2,
    y = (lat + 90) * 2;
  const dx = (endLng - lng) * 2,
    dy = (endLat - lat) * 2;
  const length = Math.hypot(dx, dy);
  if (!length) return;
  const [width, height] = GRID;
  const pad = 1.65;
  for (
    let row = Math.max(0, Math.floor(Math.min(y, y + dy) - pad));
    row < Math.min(height, Math.max(y, y + dy) + pad);
    row++
  ) {
    for (
      let col = Math.max(0, Math.floor(Math.min(x, x + dx) - pad));
      col < Math.min(width, Math.max(x, x + dx) + pad);
      col++
    ) {
      const ax = x - col - 0.5,
        ay = y - row - 0.5;
      const t = Math.min(1, Math.max(0, -(ax * dx + ay * dy) / (length * length)));
      const distance = Math.hypot(ax + dx * t, ay + dy * t);
      if (distance > pad) continue;
      const id = row * width + col;
      const entries = buckets.get(id) ?? [];
      // Clip along the path, never clamp coordinates separately (would rotate the line).
      const margin = (2.54 - distance) / length;
      const a = Math.max(0, t - margin),
        b = Math.min(1, t + margin);
      entries.push({ distance, ends: [ax + dx * a, ay + dy * a, ax + dx * b, ay + dy * b] });
      buckets.set(id, entries);
    }
  }
}

export function getRiverSegments() {
  if (atlas) return atlas;
  const [width, height] = GRID;
  const data = new Uint8Array(width * height * 16);
  const buckets = new Map();
  forEachRiver((path) => {
    for (let i = 1; i < path.length; i++) writeSegment(buckets, path[i - 1], path[i]);
  });
  for (const [id, entries] of buckets) {
    const x = (id % width) * 2,
      y = Math.floor(id / width) * 2;
    entries.sort((a, b) => a.distance - b.distance);
    for (let i = 0; i < Math.min(entries.length, SLOTS.length); i++) {
      const [u, v] = SLOTS[i];
      const index = ((y + v) * width * 2 + x + u) * 4;
      data.set(
        entries[i].ends.map((value) => 128 + Math.round(value * 50)),
        index
      );
    }
  }
  atlas = new DataTexture(data, width * 2, height * 2);
  atlas.magFilter = atlas.minFilter = NearestFilter;
  atlas.needsUpdate = true;
  return atlas;
}
