import { ATLAS, GRID, RIVER_PAINT, TILE } from "./riverAtlas";
import { OUTLINE_CSS_PX } from "./selectionOutline";

export const RIVER_DECLARATIONS = `
uniform sampler2D uRiverIndex;
uniform sampler2D uRiverInk;
uniform float uSurfaceOutlinePx;
// Use the projected CSS size of a 0.1-degree cell. Its gradient length
// stays stable when the camera rotates or the renderer changes pixel ratio.
float mapDetail(vec2 uv) {
  float lat = uv.y * 1800.0;
  float footprint = length(vec2(dFdx(lat),dFdy(lat))) * uSurfaceOutlinePx / ${OUTLINE_CSS_PX};
  return clamp(-log2(max(0.001, footprint)) / 3.75, 0.0, 1.0);
}
float riverCoverage(vec2 uv, float detail) {
  vec2 grid = vec2(${GRID.join(".0,")}.0);
  vec2 tile = floor(texture2D(uRiverIndex, uv).rg * 255.0 + 0.5);
  vec2 offset = tile * ${TILE + 2}.0 + 1.0 + fract(uv * grid) * ${TILE}.0;
  float ink = texture2D(uRiverInk, offset / vec2(${ATLAS.join(".0,")}.0)).r;
  return ink * mix(${RIVER_PAINT.distant}, ${RIVER_PAINT.close}, smoothstep(0.03, 0.86, detail));
}`;
