import { describe, expect, it } from "vitest";

import { COUNTRY_SURFACE_GRAIN_FRAGMENT_BODY } from "./globeShaders";
import {
  EUROPE_BOUNDS,
  PAINTED_GLSL_BODY,
  PAINTED_RECT,
  paintedTerrainUniforms,
} from "./paintedTerrain";

describe("global detail atlas", () => {
  it("keeps the injection anchor present in the surface shader", () => {
    expect(COUNTRY_SURFACE_GRAIN_FRAGMENT_BODY).toContain(
      "      // Found land (solo tone or Conquête"
    );
  });

  it("keeps neighbouring countries inside the detailed area", () => {
    const b = EUROPE_BOUNDS;
    const toUv = (lng, lat) => [
      (lng / 360 + 0.5 - PAINTED_RECT.x) / PAINTED_RECT.z,
      (lat / 180 + 0.5 - PAINTED_RECT.y) / PAINTED_RECT.w,
    ];
    expect(toUv(b.lngMin, b.latMin)[0]).toBeCloseTo(0);
    expect(toUv(b.lngMax, b.latMax)[1]).toBeCloseTo(1);
    // Paris, Madrid, Brussels, Milan and London lie beyond the feather.
    for (const [lng, lat] of [
      [2.35, 48.86],
      [-3.7, 40.4],
      [4.35, 50.85],
      [9.19, 45.46],
      [-0.13, 51.51],
    ]) {
      const [u, v] = toUv(lng, lat);
      expect(Math.min(u, v, 1 - u, 1 - v)).toBeGreaterThan(0.16);
    }
  });

  it("leaves inks unchanged while loading and uses the same detail on both sides of borders", () => {
    expect(paintedTerrainUniforms.uPaintedMap.value.image.data[0]).toBe(128);
    expect(PAINTED_GLSL_BODY).toContain("terrainDetail(cartUv)");
    expect(PAINTED_GLSL_BODY).not.toMatch(/uIsRegionalMode|uIsGhost/);
  });
});
