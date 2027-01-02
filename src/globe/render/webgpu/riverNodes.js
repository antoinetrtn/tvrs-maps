import {
  clamp,
  dFdx,
  dFdy,
  floor,
  fract,
  length,
  log2,
  max,
  mix,
  smoothstep,
  texture,
  vec2,
} from "three/tsl";

import { ATLAS, GRID, onRiverAtlasReady, RIVER_PAINT, riverUniforms, TILE } from "../riverAtlas";
import { OUTLINE_CSS_PX, selectionOutlinePx } from "../selectionOutline";
import { mirrorUniform } from "./tslCommon";

// Keep the projection and antialiasing identical to riverShader.js.
const outlinePx = mirrorUniform(selectionOutlinePx);
export function mapDetail(uv) {
  const lat = uv.y.mul(1800);
  const footprint = length(vec2(dFdx(lat), dFdy(lat)))
    .mul(outlinePx)
    .div(OUTLINE_CSS_PX);
  return clamp(log2(max(0.001, footprint)).div(-3.75), 0, 1);
}

const index = texture(riverUniforms.uRiverIndex.value);
const ink = texture(riverUniforms.uRiverInk.value);
onRiverAtlasReady(({ uRiverIndex, uRiverInk }) => {
  index.value = uRiverIndex;
  ink.value = uRiverInk;
});

export function riverCoverage(uv, detail) {
  const tile = floor(index.sample(uv).rg.mul(255).add(0.5));
  const offset = tile
    .mul(TILE + 2)
    .add(1)
    .add(fract(uv.mul(vec2(...GRID))).mul(TILE));
  const coverage = ink.sample(offset.div(vec2(...ATLAS))).r;
  return coverage.mul(mix(RIVER_PAINT.distant, RIVER_PAINT.close, smoothstep(0.03, 0.86, detail)));
}
