// TSL twin of terrainDetail in paintedTerrain.js. Both samples have
// continuous UVs so the GPU can select mip levels even during a fly-in.
import {
  dot,
  float,
  floor,
  fract,
  fwidth,
  max,
  min,
  mix,
  smoothstep,
  texture,
  uniform,
  vec2,
} from "three/tsl";

import {
  DETAIL_STRENGTH,
  onPaintedTerrainReady,
  PAINTED_RECT,
  paintedTerrainUniforms,
  PRINT_CELLS,
} from "../paintedTerrain";

const rect = uniform(PAINTED_RECT);
const atlas = texture(paintedTerrainUniforms.uPaintedMap.value);
onPaintedTerrainReady((tex) => {
  atlas.value = tex;
});

export function applyPaintedTerrain(land, uv, weight) {
  const region = uv.sub(rect.xy).div(rect.zw);
  const edge = min(region, float(1).sub(region));
  const blend = smoothstep(0, 0.16, min(edge.x, edge.y));
  const world = atlas.sample(
    vec2(
      uv.x,
      float(1)
        .sub(uv.y)
        .mul(2 / 3)
    )
  ).r;
  const local = atlas.sample(vec2(region.x, float(1).sub(region.y.div(3)))).r;
  const detail = mix(world, local, blend)
    .sub(128 / 255)
    .mul(DETAIL_STRENGTH);
  const grid = uv.mul(vec2(...PRINT_CELLS));
  const footprint = fwidth(grid);
  const zoom = float(1).sub(smoothstep(0.55, 1.4, max(footprint.x, footprint.y)));
  const seed = fract(dot(floor(grid), vec2(0.75487766, 0.56984029)));
  const printed = floor(detail.mul(6).add(seed)).div(6);
  return land.mul(mix(detail, printed, zoom).mul(weight).add(1));
}
