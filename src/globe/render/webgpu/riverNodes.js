import {
  abs,
  clamp,
  dFdx,
  dFdy,
  dot,
  float,
  floor,
  fract,
  length,
  log2,
  max,
  min,
  mix,
  smoothstep,
  sqrt,
  step,
  texture,
  vec2,
} from "three/tsl";

import { getRiverSegments, GRID, RIVER_WIDTH, SLOTS } from "../riverSegments";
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

export function riverCoverage(uv, detail) {
  const grid = vec2(...GRID),
    p = uv.mul(grid);
  const dx = dFdx(p),
    dy = dFdy(p);
  const det = max(abs(dx.x.mul(dy.y).sub(dy.x.mul(dx.y))), 1e-9);
  const project = (q) =>
    vec2(dy.y.mul(q.x).sub(dy.x.mul(q.y)), dx.x.mul(q.y).sub(dx.y.mul(q.x))).div(det);
  const offset = fract(p).sub(0.5);
  let best = float(100);
  for (const [x, y] of SLOTS) {
    const location = floor(p)
      .add(vec2(x * 0.5 + 0.25, y * 0.5 + 0.25))
      .div(grid);
    const ends = texture(getRiverSegments(), location).mul(255).sub(128).div(50);
    const a = project(ends.xy.sub(offset)),
      v = project(ends.zw.sub(ends.xy));
    const vv = dot(v, v);
    const delta = a.sub(v.mul(clamp(dot(a, v).div(max(vv, 1e-6)), -1, 0)));
    best = min(best, dot(delta, delta).add(float(1).sub(step(1e-6, vv)).mul(100)));
  }
  const radius = outlinePx.mul(mix(...RIVER_WIDTH, detail)).div(2 * OUTLINE_CSS_PX);
  return float(1).sub(smoothstep(radius.sub(0.65), radius.add(0.65), sqrt(best)));
}
