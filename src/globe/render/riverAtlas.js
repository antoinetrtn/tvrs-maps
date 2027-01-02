import { DataTexture, LinearFilter, RedFormat, RGFormat } from "three";

import url from "../../data/rivers.bin?url";

// scripts/build-river-atlas.py stores only wet half-degree tiles. The index
// uses nearest sampling. The ink interpolates into a one-texel shared gutter.
export const GRID = [720, 360];
export const TILE = 15;
export const ATLAS = [1904, 1870];
export const RIVER_PAINT = { distant: 0.06, close: 0.56, home: 0.82, opacity: 0.96 };

function texture(bytes, [w, h], format) {
  const map = new DataTexture(bytes, w, h, format);
  if (format === RedFormat) map.minFilter = map.magFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}

export function unpackRivers(bytes) {
  const offset = GRID[0] * GRID[1] * 2;
  if (bytes.length !== offset + ATLAS[0] * ATLAS[1]) throw new Error("Invalid river atlas");
  return {
    uRiverIndex: texture(bytes.subarray(0, offset), GRID, RGFormat),
    uRiverInk: texture(bytes.subarray(offset), ATLAS, RedFormat),
  };
}

export const riverUniforms = {
  uRiverIndex: { value: texture(new Uint8Array(2), [1, 1], RGFormat) },
  uRiverInk: { value: texture(new Uint8Array(1), [1, 1], RedFormat) },
};

const listeners = new Set();
export function onRiverAtlasReady(fn) {
  listeners.add(fn);
}

async function load() {
  const response = await fetch(url);
  if (!response.ok) throw new Error("River atlas unavailable");
  const stream = response.body.pipeThrough(new DecompressionStream("gzip"));
  const atlas = unpackRivers(new Uint8Array(await new Response(stream).arrayBuffer()));
  for (const [name, map] of Object.entries(atlas)) {
    const placeholder = riverUniforms[name].value;
    riverUniforms[name].value = map;
    placeholder.dispose();
  }
  listeners.forEach((fn) => fn(atlas));
}

// A failed optional texture must not block terrain, city lights or the quiz.
let pending;
export function ensureRiverAtlas() {
  if (typeof window === "undefined" || typeof DecompressionStream === "undefined") return;
  pending ??= load().catch(() => {
    pending = undefined;
  });
  return pending;
}
