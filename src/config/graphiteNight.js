import { GRAPHITE_NIGHT } from "./globePalette.js";

/** Keep WebGL and WebGPU sourced from exactly the same display colours. */
export const graphiteRgb = (key) => {
  const hex = GRAPHITE_NIGHT[key];
  return [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255);
};

export const graphiteGlsl = (key) =>
  `vec3(${graphiteRgb(key)
    .map((v) => v.toFixed(5))
    .join(", ")})`;
