import { MathUtils, Vector3 } from "three";

import { SKY } from "../../config/worldPaletteTokens";

// A zero vector disables the entire effect in play. The sky's own timeline
// supplies the direction on the home screen, including reverse iterations.
export const homeSun = { value: new Vector3() };
let sky;

export function bindHomeSky(canvas) {
  sky = canvas?.getAnimations?.().find((a) => a.animationName === "sky-paper")?.effect ?? null;
  return () => {
    sky = undefined;
    homeSun.value.setScalar(0);
  };
}

export function stepHomeLight(camera) {
  if (sky === undefined || !camera?.quaternion) return;
  const phase = sky?.getComputedTiming().progress ?? (SKY.cycle ? 0.5 : 0);
  // Match the static holds in sky-paper and sky-ink. At dusk the source
  // is below and left of the globe, along the gradient printed in skyDepth.
  const angle = Math.PI * (MathUtils.smoothstep(phase, 0.12, 0.88) - 0.5);
  const reach = Math.cos(angle);
  homeSun.value
    .set(-0.635 * reach, -0.773 * reach, -Math.sin(angle))
    .applyQuaternion(camera.quaternion);
}

export const HOME_LIGHT_GLSL = `
  uniform vec3 uHomeSun;
  float homeActive() { return step(0.5, dot(uHomeSun, uHomeSun)); }
  float homeShadow(vec3 normalDir) {
    return homeActive() * (1.0 - smoothstep(-0.45, 0.45, dot(normalDir, uHomeSun)));
  }
`;

// Both renderers use the same print inks and shadow strengths.
export const LAND_SHADOW = [0.64, 0.57, 0.38];
export const SEA_SHADOW = [0.55, 0.55, 0.48];
export const CONTEXT_BASE = [0.028, 0.047, 0.09];
export const CONTEXT_RANGE = [0.41, 0.48, 0.51];

export const HOME_TERRAIN_GLSL = `
      float contextAmt = max(uHomeWorld * uIsRegionalMode, uIsGhost);
      vec4 terrainSample = biomeSample;
      vec3 contextInk = vec3(${CONTEXT_BASE.join(", ")}) + terrainSample.rgb * vec3(${CONTEXT_RANGE.join(", ")});
      contextInk *= 1.0 + terrainDetail(cartUv);
      activeTerrainLit = mix(activeTerrainLit, contextInk, contextAmt);
      cityPower *= (1.0 - contextAmt) * (1.0 - 0.42 * isConquestOwned);
      float shadowAmt = homeShadow(sphereNormal) * (1.0 - contextAmt);
      activeTerrainLit *= 1.0 - vec3(${LAND_SHADOW.join(", ")}) * shadowAmt;
      cityPower *= 1.0 - homeActive() + shadowAmt;
`;
