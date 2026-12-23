/**
 * World land-cover classes & tonal palette (see docs/world-palette.md).
 * Class ids match scripts/build-world-landcover.py (grey = classId * 16 + level).
 * Geography and brightness come from NASA Blue Marble, inks from the TVRS prints.
 */
import { WORLD_PALETTE } from "../../config/worldPaletteTokens";

export const LANDCOVER_CLASSES = [
  "none",
  "water",
  "shallow",
  "ice",
  "tundra",
  "taiga",
  "temperate",
  "meadow",
  "tropical",
  "savanna",
  "steppe",
  "sand",
  "rock",
  "alpine",
  "wetland",
];

export { WORLD_PALETTE };

export function hexToRgb(hex) {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// Decode each of the 16 measured luminance levels once. A uniform stretch
// of desert or forest must stay uniform, whatever its position on the map.
const inks = new Uint8Array(256 * 4);
for (const [id, name] of LANDCOVER_CLASSES.entries()) {
  if (!id) continue;
  const ramp = WORLD_PALETTE[name].map(hexToRgb);
  for (let level = 0; level < 16; level++) {
    const tone = 0.2 + (level / 15) * 2.2;
    const index = Math.floor(tone);
    const offset = (id * 16 + level) * 4;
    for (let channel = 0; channel < 3; channel++) {
      const a = ramp[index][channel];
      inks[offset + channel] = Math.round(a + (ramp[index + 1][channel] - a) * (tone - index));
    }
    inks[offset + 3] = 255;
  }
}

/** Grey land-cover levels (row 0 = 90°S) → RGBA pixels; alpha 0 = sea / no data. */
export function bakeLandcover(grey, width, height) {
  const out = new Uint8Array(width * height * 4);
  const palette = new Uint32Array(inks.buffer);
  const pixels = new Uint32Array(out.buffer);
  for (let i = 0; i < pixels.length; i++) pixels[i] = palette[grey[i]];
  return out;
}
