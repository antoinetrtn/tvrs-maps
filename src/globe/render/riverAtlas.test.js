import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";

import { LinearFilter, NearestFilter } from "three";
import { expect, it, vi } from "vitest";

import {
  ATLAS,
  ensureRiverAtlas,
  GRID,
  onRiverAtlasReady,
  riverUniforms,
  TILE,
  unpackRivers,
} from "./riverAtlas";

const file = readFileSync("src/data/rivers.bin");
const bytes = gunzipSync(file);

it("uses less space than the old 1440 × 720 RGBA segment table", () => {
  expect(bytes.length).toBeLessThan(1440 * 720 * 4);
  expect(() => unpackRivers(bytes.subarray(2))).toThrow("Invalid river atlas");
});

it("matches both bilinear samples across every wet tile boundary", () => {
  const { uRiverInk, uRiverIndex } = unpackRivers(bytes);
  const index = uRiverIndex.image.data;
  const ink = uRiverInk.image.data;
  const stride = ATLAS[0];
  const origin = (i) => (index[i] + index[i + 1] * stride) * (TILE + 2);
  let count = 0;
  let discontinuities = 0;
  for (let i = 0; i < index.length; i += 2) {
    const tile = origin(i);
    if (!tile) continue;
    count++;
    const east = origin(i + 2);
    const north = origin(i + 2 * GRID[0]);
    for (let k = 0; k < TILE + 2; k++) {
      for (let j = 0; j < 2; j++) {
        if (ink[tile + k * stride + TILE + j] !== ink[east + k * stride + j]) discontinuities++;
        if (ink[tile + (TILE + j) * stride + k] !== ink[north + j * stride + k]) discontinuities++;
      }
    }
  }
  expect(count).toBeGreaterThan(12000);
  expect(discontinuities).toBe(0);
});

it("loads once and shares the decoded textures across both renderers", async () => {
  const request = vi.fn(async () => new Response(file));
  vi.stubGlobal("fetch", request);
  const ready = vi.fn();
  onRiverAtlasReady(ready);
  try {
    await Promise.all([ensureRiverAtlas(), ensureRiverAtlas()]);
    expect(request).toHaveBeenCalledTimes(1);
    const { uRiverIndex, uRiverInk } = ready.mock.calls[0][0];
    expect(riverUniforms.uRiverIndex.value).toBe(uRiverIndex);
    expect(riverUniforms.uRiverInk.value).toBe(uRiverInk);
    expect(uRiverIndex.magFilter).toBe(NearestFilter);
    expect(uRiverInk.magFilter).toBe(LinearFilter);
  } finally {
    vi.unstubAllGlobals();
  }
});
