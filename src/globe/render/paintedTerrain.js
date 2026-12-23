import * as THREE from "three";

// One channel of local contrast, centred on 50% grey, north up. The top
// two thirds cover Earth. The last third continues well past France.
export const EUROPE_BOUNDS = { lngMin: -20, lngMax: 28, latMin: 34, latMax: 58 };
const b = EUROPE_BOUNDS;
export const PAINTED_RECT = new THREE.Vector4(
  b.lngMin / 360 + 0.5,
  b.latMin / 180 + 0.5,
  (b.lngMax - b.lngMin) / 360,
  (b.latMax - b.latMin) / 180
);

function detailTexture(bytes, width, height) {
  const tex = new THREE.DataTexture(bytes, width, height, THREE.RedFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

export const paintedTerrainUniforms = {
  uPaintedMap: { value: detailTexture(new Uint8Array([128]), 1, 1) },
  uPaintedRect: { value: PAINTED_RECT },
};

const listeners = new Set();
export function onPaintedTerrainReady(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// Bound the temporary RGBA allocation and yield between bands on slow
// devices. The globe keeps its base colours until the atlas is complete.
async function decodeDetail(image) {
  const { width, height } = image;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = 128;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;
  const data = new Uint8Array(width * height);
  let start = performance.now();
  for (let y = 0; y < height; y += canvas.height) {
    ctx.drawImage(image, 0, -y);
    const rgba = ctx.getImageData(0, 0, width, canvas.height).data;
    for (let i = 0, j = y * width; i < rgba.length; i += 4) data[j++] = rgba[i];
    if (performance.now() - start > 5) {
      await new Promise(requestAnimationFrame);
      start = performance.now();
    }
  }
  const tex = detailTexture(data, width, height);
  const placeholder = paintedTerrainUniforms.uPaintedMap.value;
  paintedTerrainUniforms.uPaintedMap.value = tex;
  listeners.forEach((fn) => fn(tex));
  placeholder.dispose();
}

let requested = false;
export function ensurePaintedTerrain() {
  if (requested || typeof Image === "undefined") return;
  requested = true;
  const image = new Image();
  image.decoding = "async";
  image.onload = () => decodeDetail(image);
  image.onerror = () => {
    requested = false;
  };
  image.src = "/textures/terrain-detail.webp";
}

export const DETAIL_STRENGTH = 1.04;
// Geographic print cells. Fade the screen out before it aliases at a distance.
export const PRINT_CELLS = [5760, 2880];

export const PAINTED_GLSL_DECLARATIONS = `
    uniform sampler2D uPaintedMap;
    uniform vec4 uPaintedRect;
    float terrainDetail(vec2 uv) {
      vec2 region = (uv - uPaintedRect.xy) / uPaintedRect.zw;
      vec2 edge = min(region, 1.0 - region);
      float blend = smoothstep(0.0, 0.16, min(edge.x, edge.y));
      float world = texture2D(uPaintedMap, vec2(uv.x, (1.0 - uv.y) * 2.0 / 3.0)).r;
      float local = texture2D(uPaintedMap, vec2(region.x, 1.0 - region.y / 3.0)).r;
      float detail = (mix(world, local, blend) - 128.0 / 255.0) * ${DETAIL_STRENGTH};
      vec2 grid = uv * vec2(${PRINT_CELLS.join(", ")});
      vec2 footprint = fwidth(grid);
      float zoom = 1.0 - smoothstep(0.55, 1.4, max(footprint.x, footprint.y));
      float seed = fract(dot(floor(grid), vec2(0.75487766, 0.56984029)));
      float printed = floor(detail * 6.0 + seed) / 6.0;
      return mix(detail, printed, zoom);
    }
`;

// Preserve the inks of the base map, including subdued neighbouring countries.
export const PAINTED_GLSL_BODY = `
      landSurface *= 1.0 + terrainDetail(cartUv) * mix(1.0, 0.6, isAwakenedCap);
`;

export const PAINTED_SELECTION_GLSL_BODY = `
  unfoundRestColor *= 1.0 + terrainDetail(selUv) * (1.0 - isWall);
`;
