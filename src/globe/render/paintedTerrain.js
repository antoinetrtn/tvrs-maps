import * as THREE from "three";

import { WORLD_PALETTE } from "../../config/worldPaletteTokens";
import { hexToRgb } from "./worldPalette";

/**
 * Smooth "painted" high-res France terrain for the regional (Départements) mode.
 * 2048x1366 WebP (~135 KB, NASA Blue Marble NG 500 m, scripts/build-painted-france.py),
 * preloaded on first material use. Until it decodes the biome inks remain
 * visible. The thin borders and selection outline are drawn on top.
 */
export const PAINTED_FRANCE_BOUNDS = { lngMin: -5.6, lngMax: 10.0, latMin: 41.0, latMax: 51.4 };
const PAINTED_URL = "/textures/painted-france-2048.webp";

const b = PAINTED_FRANCE_BOUNDS;
// cartUv = (lng / 360 + 0.5, lat / 180 + 0.5) in both shaders.
export const PAINTED_RECT = new THREE.Vector4(
  b.lngMin / 360 + 0.5,
  b.latMin / 180 + 0.5,
  (b.lngMax - b.lngMin) / 360,
  (b.latMax - b.latMin) / 180
);

function placeholder() {
  const tex = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

export const paintedTerrainUniforms = {
  uPaintedMap: { value: placeholder() },
  uPaintedRect: { value: PAINTED_RECT },
  uPaintedReady: { value: 0 },
};

const listeners = new Set();
export function onPaintedTerrainReady(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

let requested = false;
export function ensurePaintedTerrain() {
  if (requested || typeof Image === "undefined") return;
  requested = true;
  new THREE.TextureLoader().load(
    PAINTED_URL,
    (tex) => {
      tex.colorSpace = THREE.NoColorSpace;
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.anisotropy = 4;
      tex.generateMipmaps = true;
      tex.needsUpdate = true;
      paintedTerrainUniforms.uPaintedMap.value = tex;
      paintedTerrainUniforms.uPaintedReady.value = 1;
      listeners.forEach((fn) => fn(tex));
    },
    undefined,
    () => {
      requested = false;
    }
  );
}

// Use the original relief as a value plate for the same inks as the globe.
// UV-anchored hatching stays on the terrain while panning and zooming.
export const TERRAIN_INKS = [
  WORLD_PALETTE.taiga[0],
  WORLD_PALETTE.temperate[1],
  WORLD_PALETTE.meadow[2],
  WORLD_PALETTE.ice[2],
].map((hex) => hexToRgb(hex).map((v) => v / 255));

const [shade, mid, light, paper] = TERRAIN_INKS.map((rgb) => `vec3(${rgb.join(", ")})`);

export const PAINTED_GLSL_DECLARATIONS = `
    uniform sampler2D uPaintedMap;
    uniform vec4 uPaintedRect;
    uniform float uPaintedReady;
    vec3 terrainInk(vec2 uv, float value) {
      vec2 cell = floor(uv * vec2(512.0, 342.0));
      float hatch = fract((cell.x + cell.y) * 0.25) - 0.375;
      float v = value * 1.65 + 0.06 + hatch * 0.13;
      vec3 ink = mix(${shade}, ${mid}, smoothstep(0.18, 0.38, v));
      ink = mix(ink, ${light}, smoothstep(0.38, 0.62, v));
      return mix(ink, ${paper}, smoothstep(0.62, 0.84, v));
    }
`;

/**
 * Painted France on unfound regional caps (rest state of the home and the game). Awakened (found) caps keep their
 * tone and only borrow the painted relief as a light luminance modulation.
 */
export const PAINTED_GLSL_BODY = `
      vec2 paintedUv = (cartUv - uPaintedRect.xy) / uPaintedRect.zw;
      float paintedIn = step(0.0, paintedUv.x) * step(paintedUv.x, 1.0) * step(0.0, paintedUv.y) * step(paintedUv.y, 1.0);
      vec4 paintedSample = texture2D(uPaintedMap, clamp(paintedUv, 0.0, 1.0));
      float paintedAmt = uPaintedReady * uIsRegionalMode * (1.0 - uIsGhost) * paintedIn * paintedSample.a;
      float paintedLuma = dot(paintedSample.rgb, vec3(0.299, 0.587, 0.114));
      vec3 paintedNight = terrainInk(paintedUv, paintedLuma) * (0.88 + 0.18 * (1.0 - ndv));
      landSurface = mix(landSurface, paintedNight, paintedAmt * isUnfoundDarkCap * 0.94);
      landSurface *= mix(1.0, 0.7 + paintedLuma * 1.2, paintedAmt * isAwakenedCap * 0.6);
`;

export const PAINTED_SELECTION_GLSL_BODY = `
  vec2 paintedUv = (selUv - uPaintedRect.xy) / uPaintedRect.zw;
  float paintedIn = step(0.0, paintedUv.x) * step(paintedUv.x, 1.0) * step(0.0, paintedUv.y) * step(paintedUv.y, 1.0);
  vec4 paintedSample = texture2D(uPaintedMap, clamp(paintedUv, 0.0, 1.0));
  float paintedAmt = uPaintedReady * uIsRegionalMode * (1.0 - isWall) * paintedIn * paintedSample.a;
  float paintedLuma = dot(paintedSample.rgb, vec3(0.299, 0.587, 0.114));
  vec3 paintedNight = terrainInk(paintedUv, paintedLuma) * (0.88 + 0.18 * (1.0 - ndv));
  unfoundRestColor = mix(unfoundRestColor, paintedNight, paintedAmt * 0.94);
`;
