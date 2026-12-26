import { DAY_INK, GRAPHITE_NIGHT } from "./globePalette.js";

// One shared, mutable uniform. A switch of system appearance must also
// reach materials already in the globe cache, including during discovery.
export const nightInk = { value: 0 };
export function graphiteRgb(key, palette = GRAPHITE_NIGHT) {
  const hex = palette[key];
  return [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255);
}
export const dayRgb = (key) => graphiteRgb(key, DAY_INK);
export const graphiteGlsl = (key, palette) =>
  `vec3(${graphiteRgb(key, palette)
    .map((v) => v.toFixed(5))
    .join(", ")})`;
export const inkGlsl = (key) => `mix(${graphiteGlsl(key, DAY_INK)}, ${graphiteGlsl(key)}, uNight)`;
