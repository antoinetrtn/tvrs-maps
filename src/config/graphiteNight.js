/** Graphite 03, approved from the Night Render Lab prototype. Display-space sRGB. */
export const GRAPHITE_NIGHT = Object.freeze({
  ocean: "#101114",
  land: "#3b3e43",
  border: "#92969b",
  selected: "#493c2b",
  selectedBorder: "#f2ca83",
});

/** Keep WebGL and WebGPU sourced from exactly the same display colours. */
export const graphiteRgb = (key) => {
  const hex = GRAPHITE_NIGHT[key];
  return [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255);
};

export const graphiteGlsl = (key) =>
  `vec3(${graphiteRgb(key)
    .map((v) => v.toFixed(5))
    .join(", ")})`;
