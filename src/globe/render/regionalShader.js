import { RIVER_INK } from "../../config/worldPaletteTokens";

// Match the close-up plates sampled in webgpu/surfaceNodes.js.
export const REGIONAL_GLSL = `
      vec2 degreesXY = cartUv * vec2(360.0,180.0) - vec2(180.0,90.0);
      float east = step(-30.0,degreesXY.x);
      vec2 local = mix((degreesXY + vec2(126.,-23.))/vec2(60.,28.),(degreesXY + vec2(6.,-41.))/vec2(16.,11.),east);
      float inPlate = step(0.,min(local.x,local.y)) * step(max(local.x,local.y),1.);
      vec2 printUv = vec2(local.x,(local.y+east)*0.5);
      float plate = texture2D(uRegionalAtlas,printUv).r * inPlate;
      float pinRadius = clamp(fwidth(printUv.y) * 1536.0 * 2.2 / 11.0,0.12,0.56);
      float lamp = step(1.0-pinRadius,plate);
      float regMicroSpark = mix(step(0.975,cityAura),lamp,inPlate);`;

export const RIVER_GLSL = `
      float riverMask = (1.0 - uIsGhost) * (1.0 - 0.18 * homeActive()) * mix(1.0, 0.78 * cityPower, uIsRegionalMode);
      // The quiz keeps the authored feature mask for hit-testing and reveals.
      float channel = smoothstep(0.46, 0.9, riverVal);
      float detail = mapDetail(cartUv);
      float riverCore = mix(riverCoverage(cartUv, detail),channel,uFeatureMode) * riverMask;
      float riverBank = (1.0-channel)*smoothstep(0.2,0.38,riverVal)*uFeatureMode*riverMask;
      float riverShimmer = 0.78 + 0.22 * sin(uTime * 2.2 + (cartUv.x * 140.0 + cartUv.y * 90.0));
      vec3 darkRiverTone = mix(vec3(0.08, 0.14, 0.19), vec3(0.10, 0.105, 0.11), blackoutAmt);
      vec3 darkRiverLit = mix(reliefLit * (1.0 - riverBank * 0.10), darkRiverTone, riverCore * mix(0.58, 0.34, blackoutAmt));
      vec3 soloRiverColor = mix(vec3(${RIVER_INK.deep.join(", ")}), vec3(${RIVER_INK.light.join(", ")}), riverShimmer);
      vec3 conquestRiverColor = mix(vec3(0.05, 0.12, 0.34), vec3(0.36, 0.66, 0.98), riverShimmer * 0.6);
      vec3 awakeRiverTone = mix(soloRiverColor, conquestRiverColor, isConquestOwned);
      float riverInk = mix(riverCore * 0.96 + riverBank * 0.56, riverCore * 0.88, isConquestOwned);
      vec3 awakeRiverLit = mix(reliefLit * (1.0 - riverBank * 0.22), awakeRiverTone, riverInk);
      vec3 terrainLit = mix(darkRiverLit, awakeRiverLit, terrainPower);`;

// Average of the radial core over a cell, including the antialiased edge.
// Subtract it before adding detail so resolving the dots never dims the city.
export const LIGHT = {
  inner: 0.06,
  outer: 0.38,
  mean: 0.168,
  base: 0.285,
  gain: 0.13,
  contrast: 0.535,
  nightLift: 0.95,
  ceiling: 0.89,
  water: [0.21, 0.6, 0.94],
};

export const LAMP_GLSL = `
float lampIntensity(vec2 offset, float detail, float shadow) {
  float core = 1.0 - smoothstep(${LIGHT.inner}, ${LIGHT.outer}, length(offset));
  float resolved = smoothstep(0.04,0.56,detail);
  float ink = ${LIGHT.base} + ${LIGHT.gain} * detail + ${LIGHT.contrast} * resolved * (core - ${LIGHT.mean});
  // Lift midtones at night while protecting the brightest lamp cores.
  return ink + shadow * ${LIGHT.nightLift} * ink * (${LIGHT.ceiling} - ink);
}
vec3 nightRiver(vec3 land, float coverage, float detail) {
  return mix(land, vec3(${LIGHT.water.join(", ")}), coverage * mix(0.25, 0.90, detail));
}`;
