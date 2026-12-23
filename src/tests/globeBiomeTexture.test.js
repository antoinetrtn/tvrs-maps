import fs from "node:fs";

import { LinearFilter, LinearMipmapLinearFilter } from "three";
import { describe, expect, it } from "vitest";

import { RIVER_INK } from "../config/worldPaletteTokens";
import { getBiomeTexture } from "../globe/render/biomeTexture";
import {
  bakeLandcover,
  hexToRgb,
  LANDCOVER_CLASSES,
  WORLD_PALETTE,
} from "../globe/render/worldPalette";

describe("world palette", () => {
  it("has 4 tones for every drawn land-cover class", () => {
    LANDCOVER_CLASSES.slice(1).forEach((name) => {
      expect(WORLD_PALETTE[name]).toHaveLength(4);
    });
  });

  it("keeps all 16 levels of land luminance and leaves the sea transparent", () => {
    const grey = Uint8Array.from({ length: 256 }, (_, i) => i);
    const rgba = bakeLandcover(grey, 16, 16);
    expect(rgba.slice(0, 64)).toEqual(new Uint8Array(64));
    LANDCOVER_CLASSES.slice(1).forEach((_, i) => {
      const start = (i + 1) * 64;
      let previous = 0;
      for (let j = start; j < start + 64; j += 4) {
        expect(rgba[j + 3]).toBe(255);
        const luminance = rgba[j] + rgba[j + 1] + rgba[j + 2];
        expect(luminance).toBeGreaterThan(previous);
        previous = luminance;
      }
    });
  });

  it("keeps forest inks green and inland water blue across the default tonal range", () => {
    for (const biome of ["taiga", "temperate", "tropical"]) {
      for (const [r, g, b] of WORLD_PALETTE[biome].map(hexToRgb)) {
        expect(g).toBeGreaterThan(Math.max(r, b));
      }
    }
    const inland = [...WORLD_PALETTE.water, ...WORLD_PALETTE.shallow].map(hexToRgb);
    for (const [r, g, b] of [...inland, RIVER_INK.deep, RIVER_INK.light]) {
      expect(b).toBeGreaterThan(Math.max(r, g));
    }
  });

  it("does not print a grid or a diagonal pattern on uniform terrain", () => {
    for (const biome of ["sand", "tropical"]) {
      const value = LANDCOVER_CLASSES.indexOf(biome) * 16 + 7;
      const rgba = bakeLandcover(new Uint8Array(256).fill(value), 16, 16);
      expect(new Set(new Uint32Array(rgba.buffer)).size).toBe(1);
    }
  });

  it("ships the real land-cover raster", () => {
    expect(fs.existsSync("public/textures/world-landcover-1440.png")).toBe(true);
  });

  it("filters the magnified terrain and uses mipmaps at a distance", () => {
    const tex = getBiomeTexture();
    expect(tex.magFilter).toBe(LinearFilter);
    expect(tex.minFilter).toBe(LinearMipmapLinearFilter);
    expect(tex.generateMipmaps).toBe(true);
    expect(tex.image.width).toBe(1440);
  });
});
