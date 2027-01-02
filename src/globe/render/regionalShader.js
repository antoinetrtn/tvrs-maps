import { RIVER_INK } from "../../config/worldPaletteTokens";

// Match the close-up plates sampled in webgpu/surfaceNodes.js.
export const REGIONAL_GLSL = `
      vec2 degreesXY = cartUv * vec2(360.0,180.0) - vec2(180.0,90.0);
      float east = step(-30.0,degreesXY.x);
      vec2 local = mix((degreesXY + vec2(126.,-23.))/vec2(60.,28.),(degreesXY + vec2(6.,-41.))/vec2(16.,11.),east);
      float inPlate = step(0.,min(local.x,local.y)) * step(max(local.x,local.y),1.);
      vec2 printUv = vec2(local.x,(local.y+east)*0.5);
      vec2 plate = texture2D(uRegionalAtlas,printUv).rg * inPlate;
      float pinRadius = clamp(fwidth(printUv.y) * 1536.0 * 2.2 / 11.0,0.12,0.56);
      float lamp = step(1.0-pinRadius,plate.g);
      float regMicroSpark = mix(step(0.975,cityAura),lamp,inPlate);`;

export const RIVER_GLSL = `
      float riverMask = (1.0 - uIsGhost) * (1.0 - 0.18 * homeActive()) * mix(1.0, 0.78 * cityPower, uIsRegionalMode);
      // Taper the coarse banks first. Keep navigable features and the regional plate legible.
      float riverDetail = max(farInk, uFeatureMode);
      float channel = smoothstep(0.46, 0.9, riverVal);
      // Reuse the fine France/US plate close up, fading at its boundary.
      vec2 margin = min(local, 1.0 - local);
      float fineRiver = smoothstep(0.0, 0.06, min(margin.x, margin.y)) * (1.0 - riverDetail);
      float plateWeight = max(fineRiver, uIsRegionalMode * inPlate);
      float riverCore = mix(channel * mix(0.34, 1.0, riverDetail), plate.r, plateWeight) * riverMask;
      float riverBank = (1.0 - channel) * smoothstep(0.2, 0.38, riverVal) * riverDetail * riverMask * (1.0 - uIsRegionalMode);
      float riverShimmer = 0.78 + 0.22 * sin(uTime * 2.2 + (cartUv.x * 140.0 + cartUv.y * 90.0));
      vec3 darkRiverTone = mix(vec3(0.08, 0.14, 0.19), vec3(0.10, 0.105, 0.11), blackoutAmt);
      vec3 darkRiverLit = mix(reliefLit * (1.0 - riverBank * 0.10), darkRiverTone, riverCore * mix(0.58, 0.34, blackoutAmt));
      vec3 soloRiverColor = mix(vec3(${RIVER_INK.deep.join(", ")}), vec3(${RIVER_INK.light.join(", ")}), riverShimmer);
      vec3 conquestRiverColor = mix(vec3(0.05, 0.12, 0.34), vec3(0.36, 0.66, 0.98), riverShimmer * 0.6);
      vec3 awakeRiverTone = mix(soloRiverColor, conquestRiverColor, isConquestOwned);
      float riverInk = mix(riverCore * 0.96 + riverBank * 0.56, riverCore * 0.88, isConquestOwned);
      vec3 awakeRiverLit = mix(reliefLit * (1.0 - riverBank * 0.22), awakeRiverTone, riverInk);
      vec3 terrainLit = mix(darkRiverLit, awakeRiverLit, terrainPower);`;
