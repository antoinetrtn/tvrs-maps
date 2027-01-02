import { GRID, RIVER_WIDTH, SLOTS } from "./riverSegments";
import { OUTLINE_CSS_PX } from "./selectionOutline";

// Project local longitude/latitude offsets into the screen tangent plane.
// The sign of the determinant only reflects the axes, so distance is unchanged.
export const RIVER_DECLARATIONS = `
uniform sampler2D uRiverSegments;
uniform float uSurfaceOutlinePx;
float segmentDistance(vec2 uv, vec2 offset, mat2 project) {
  vec4 ends = (texture2D(uRiverSegments, uv)*255.0 - 128.0) / 50.0;
  vec2 a = project * (ends.xy - offset);
  vec2 v = project * (ends.zw - ends.xy);
  float vv = dot(v,v);
  vec2 delta = a - v * clamp(dot(a,v)/max(vv,0.000001),-1.0,0.0);
  return dot(delta,delta) + (1.0-step(0.000001,vv))*100.0;
}
float riverDistancePx(vec2 uv) {
  vec2 grid = vec2(${GRID.join(".0,")}.0);
  vec2 p = uv * grid;
  vec2 dx=dFdx(p), dy=dFdy(p);
  mat2 project = mat2(dy.y,-dx.y,-dy.x,dx.x) / max(abs(dx.x*dy.y-dy.x*dx.y),0.000000001);
  vec2 offset=fract(p)-0.5;
  float best=100.0;
  ${SLOTS.map(([x, y]) => `best = min(best, segmentDistance((floor(p)+vec2(${x * 0.5 + 0.25},${y * 0.5 + 0.25}))/grid, offset, project));`).join("\n")}
  return sqrt(best);
}
// Use the projected CSS size of a 0.1-degree cell. Its gradient length
// stays stable when the camera rotates or the renderer changes pixel ratio.
float mapDetail(vec2 uv) {
  float lat = uv.y * 1800.0;
  float footprint = length(vec2(dFdx(lat),dFdy(lat))) * uSurfaceOutlinePx / ${OUTLINE_CSS_PX};
  return clamp(-log2(max(0.001, footprint)) / 3.75, 0.0, 1.0);
}
float riverCoverage(vec2 uv, float detail) {
  float width = mix(${RIVER_WIDTH.join(", ")},detail);
  float radius = uSurfaceOutlinePx * width / ${2 * OUTLINE_CSS_PX};
  return 1.0-smoothstep(radius-0.65,radius+0.65,riverDistancePx(uv));
}`;
