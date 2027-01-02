// TSL ports of the onBeforeCompile effects (WebGPU only): country relief, blackout ocean
// currents, mountain glitch — each mirrors its GLSL twin (tslCommon.js).
import * as THREE from "three";
import {
  abs,
  asin,
  atan,
  cameraPosition,
  clamp,
  dot,
  float,
  floor,
  Fn,
  fract,
  fwidth,
  length,
  materialReference,
  max,
  min,
  mix,
  normalize,
  normalWorld,
  output,
  positionWorld,
  pow,
  sin,
  smoothstep,
  step,
  texture,
  vec2,
  vec3,
} from "three/tsl";
import { MeshPhongNodeMaterial, MeshStandardNodeMaterial } from "three/webgpu";

import { RIVER_INK } from "../../../config/worldPaletteTokens";
import { getCapitalLightsTexture } from "../capitalLightsTexture";
import { isGlobeWebGPU } from "../globeRendererFlag";
import { polygonGlitchUniforms } from "../polygonGlitchShader";
import { getRegionalAtlas } from "../regionalAtlas";
import { LIGHT } from "../regionalShader";
import { applyBiomePalette } from "./biomeNodes";
import { blackoutRiverTone, buildBlackoutLand } from "./blackoutNodes.js";
import { applyDiscoveryAmber, revealLand, wakePower } from "./discoveryNodes";
import { applyFeatureMode } from "./featureNodes";
import { homeActive, lightHomeTerrain } from "./homeLightNodes";
import { buildIgnition, homeShowcase, igniteSpark } from "./igniteNodes";
import { blackoutOceanOutputNode } from "./oceanNodes";
import { mapDetail, riverCoverage } from "./riverNodes";
import { displayOutput, hash, litDisplayColor, mirrorUniform } from "./tslCommon";

export { blackoutOceanOutputNode };

/** MeshPhongMaterial, or its node twin when the globe renders with WebGPU. */
export function createPhongMaterial(params) {
  return isGlobeWebGPU() ? new MeshPhongNodeMaterial(params) : new THREE.MeshPhongMaterial(params);
}

/** MeshStandardMaterial, or its node twin when the globe renders with WebGPU. */
export function createStandardMaterial(params) {
  return isGlobeWebGPU()
    ? new MeshStandardNodeMaterial(params)
    : new THREE.MeshStandardMaterial(params);
}

// Saturated blue rivers stay legible over both player tints (GLSL twin in globeShaders.js).
const CONQUEST_RIVER_DEEP = vec3(0.05, 0.12, 0.34);
const CONQUEST_RIVER_SHINE = vec3(0.36, 0.66, 0.98);

function buildTerrainReliefAndRivers(p) {
  const {
    cartUv,
    baseLit,
    capitalSample,
    cityHash,
    cityPower,
    isSoloFound,
    isConquestOwned,
    uTimeNode,
    uRegionalNode,
    uFeatureNode,
    uReducedMotionNode,
    ghostMask,
  } = p;
  const stampScale = mix(0.16, 1, smoothstep(0.14, 0.65, fwidth(cartUv.y).mul(1800)));
  const stamps = ghostMask.mul(stampScale);
  const reliefMask = stamps
    .mul(float(1).sub(homeActive.mul(0.64)))
    .mul(mix(float(1.0), cityPower.mul(0.36), uRegionalNode));
  const spurMask = reliefMask.mul(float(1.0).sub(uRegionalNode));
  const rawCrest = step(0.76, capitalSample.b);
  const rawSpur = float(1.0).sub(rawCrest).mul(step(0.38, capitalSample.b));
  const rawValley = float(1.0).sub(max(rawCrest, rawSpur)).mul(step(0.12, capitalSample.b));
  const ridgeCrest = rawCrest.mul(reliefMask);
  const ridgeSpur = rawSpur.mul(spurMask);
  const valleyGap = rawValley.mul(spurMask);
  const darkReliefLit = baseLit
    .mul(float(1.0).sub(valleyGap.mul(0.16)))
    .add(vec3(0.058).mul(ridgeCrest))
    .add(vec3(0.03).mul(ridgeSpur));
  const soloCrestTone = mix(vec3(0.62, 0.48, 0.28), vec3(0.92, 0.78, 0.48), isSoloFound);
  const soloSpurTone = mix(vec3(0.36, 0.29, 0.19), vec3(0.68, 0.5, 0.24), isSoloFound);
  const awakenedCrestTone = mix(
    soloCrestTone,
    min(vec3(1.0), baseLit.mul(1.65).add(vec3(0.22))),
    isConquestOwned
  );
  const awakenedSpurTone = mix(
    soloSpurTone,
    min(vec3(1.0), baseLit.mul(1.28).add(vec3(0.09))),
    isConquestOwned
  );
  const awakeSlope = mix(
    baseLit.mul(float(1.0).sub(valleyGap.mul(0.28))),
    awakenedSpurTone,
    ridgeSpur.mul(cityHash.mul(0.18).add(0.68))
  );
  const awakeReliefLit = mix(awakeSlope, awakenedCrestTone, ridgeCrest.mul(0.86));
  const terrainPower = p.terrainPower || cityPower;
  const reliefLit = mix(darkReliefLit, awakeReliefLit, terrainPower);

  const riverMask = ghostMask
    .mul(float(1).sub(homeActive.mul(0.18)))
    .mul(mix(float(1.0), cityPower.mul(0.78), uRegionalNode));
  const channel = smoothstep(0.46, 0.9, capitalSample.a);
  const detail = mapDetail(cartUv);
  const riverCore = mix(riverCoverage(cartUv, detail), channel, uFeatureNode).mul(riverMask);
  const riverBank = float(1)
    .sub(channel)
    .mul(smoothstep(0.2, 0.38, capitalSample.a))
    .mul(uFeatureNode)
    .mul(riverMask);
  const riverShimmer = sin(uTimeNode.mul(2.2).add(cartUv.x.mul(140.0)).add(cartUv.y.mul(90.0)))
    .mul(0.22)
    .add(0.78);
  const darkRiver = blackoutRiverTone(p.blackoutAmt);
  const darkRiverLit = mix(
    reliefLit.mul(float(1.0).sub(riverBank.mul(0.1))),
    darkRiver.tone,
    riverCore.mul(darkRiver.strength)
  );
  const soloRiverColor = mix(vec3(...RIVER_INK.deep), vec3(...RIVER_INK.light), riverShimmer);
  const conquestRiverColor = mix(CONQUEST_RIVER_DEEP, CONQUEST_RIVER_SHINE, riverShimmer.mul(0.6));
  const awakeRiverTone = mix(soloRiverColor, conquestRiverColor, isConquestOwned);
  // A centre texel can fall between pixels at world scale. Tint the stamped bank too.
  const riverInk = mix(
    riverCore.mul(0.96).add(riverBank.mul(0.56)),
    riverCore.mul(0.88),
    isConquestOwned
  );
  const awakeRiverLit = mix(
    reliefLit.mul(float(1.0).sub(riverBank.mul(0.22))),
    awakeRiverTone,
    riverInk
  );

  return {
    riverCore,
    detail,
    terrainLit: applyFeatureMode({
      baseLit,
      valleyGap,
      ridgeSpur,
      ridgeCrest,
      cityHash,
      riverShimmer,
      riverBank,
      riverCore,
      cartUv,
      uTimeNode,
      uFeatureNode,
      uReducedMotionNode,
      terrainLit: mix(darkRiverLit, awakeRiverLit, terrainPower),
    }),
  };
}

function buildCityLightsLayer(p) {
  const { cartUv, isConquestOwned, uTimeNode, uRegionalNode, uFeatureNode } = p;
  const lampGrid = vec2(dot(cartUv, vec2(3200, 820)), dot(cartUv, vec2(-1260, 1660)));
  const cityCellId = floor(lampGrid);
  const capitalSample = texture(getCapitalLightsTexture(), cartUv);
  const cityDensity = capitalSample.r;
  const cityAura = capitalSample.g;
  const cityHash = hash(cityCellId);
  const cityHash2 = hash(cityCellId.add(vec2(37.2, 91.7)));
  const degreesXY = cartUv.mul(vec2(360, 180)).sub(vec2(180, 90));
  const east = step(-30, degreesXY.x);
  const local = mix(
    degreesXY.add(vec2(126, -23)).div(vec2(60, 28)),
    degreesXY.add(vec2(6, -41)).div(vec2(16, 11)),
    east
  );
  const inPlate = step(0, min(local.x, local.y)).mul(step(max(local.x, local.y), 1));
  const printUv = vec2(local.x, local.y.add(east).mul(0.5));
  const plate = texture(getRegionalAtlas(), printUv).r.mul(inPlate);
  const pinRadius = clamp(fwidth(printUv.y).mul((1536 * 2.2) / 11), 0.12, 0.56);
  const lamp = step(float(1).sub(pinRadius), plate);
  const {
    terrainLit: terrain,
    riverCore,
    detail,
  } = buildTerrainReliefAndRivers({
    ...p,
    capitalSample,
    cityHash,
  });
  const { terrainLit, cityPower, shadow } = lightHomeTerrain(terrain, p);
  const isRegionalPin = mix(step(0.975, cityAura), lamp, inPlate.mul(uRegionalNode));
  const worldAura = cityAura.mul(float(1.0).sub(isRegionalPin.mul(step(cityDensity, 0.25))));
  const effectiveAura = mix(
    worldAura,
    max(isRegionalPin, plate.mul(plate).mul(2.5)),
    uRegionalNode
  ).mul(float(1.0).sub(uFeatureNode));
  const lampOffset = fract(lampGrid).sub(0.5).add(vec2(cityHash, cityHash2).sub(0.5).mul(0.24));
  const lampCore = float(1).sub(smoothstep(LIGHT.inner, LIGHT.outer, length(lampOffset)));
  const ink = detail
    .mul(LIGHT.gain)
    .add(LIGHT.base)
    .add(smoothstep(0.04, 0.56, detail).mul(LIGHT.contrast).mul(lampCore.sub(LIGHT.mean)));
  const lampInk = ink.add(shadow.mul(LIGHT.nightLift).mul(ink).mul(float(LIGHT.ceiling).sub(ink)));
  const trafficWave = sin(uTimeNode.mul(2.8).sub(worldAura.mul(8.5)).add(cityHash.mul(6.2831853)))
    .mul(0.2)
    .add(0.8);
  const satTwinkle = sin(uTimeNode.mul(4.2).add(cityHash2.mul(6.2831853)))
    .mul(0.22)
    .add(0.78);
  const tierPinpoint = smoothstep(0.73, 0.94, cityDensity);
  const tierArterial = float(1.0)
    .sub(tierPinpoint)
    .mul(smoothstep(0.44, 0.67, cityDensity));
  const tierTentacle = float(1)
    .sub(tierPinpoint)
    .sub(tierArterial)
    .mul(smoothstep(0.14, 0.39, cityDensity));

  const auraColor = mix(
    vec3(0.68, 0.4, 0.12),
    max(terrainLit.mul(1.35), vec3(0.75, 0.55, 0.22)),
    isConquestOwned.mul(0.5)
  );
  const withAura = mix(
    terrainLit,
    max(terrainLit, auraColor),
    effectiveAura
      .mul(mix(0.34, 1, uRegionalNode))
      .mul(0.32)
      .mul(cityPower)
  );
  const colorOuterTentacle = mix(
    vec3(0.94, 0.54, 0.16),
    vec3(1.0, 0.84, 0.48),
    isConquestOwned.mul(0.45)
  );
  const colorMainArterial = mix(
    mix(vec3(0.98, 0.72, 0.18), vec3(1.0, 0.84, 0.34), cityHash2),
    vec3(1.0, 0.94, 0.72),
    isConquestOwned.mul(0.55)
  );
  const colorMetroHeart = mix(
    vec3(1.0, 0.94, 0.7),
    vec3(1.0, 0.99, 0.92),
    smoothstep(0.82, 1.0, max(cityDensity, isRegionalPin))
  );
  const worldSparkColor = tierPinpoint
    .mul(colorMetroHeart)
    .add(tierArterial.mul(colorMainArterial))
    .add(tierTentacle.mul(colorOuterTentacle));
  const sparkColor = igniteSpark(
    mix(worldSparkColor, colorMetroHeart, uRegionalNode),
    p.igniteFlash
  );
  const worldSparkAlpha = tierPinpoint
    .mul(0.98)
    .add(tierArterial.mul(cityHash2.mul(0.16).add(0.78)).mul(trafficWave))
    .add(tierTentacle.mul(cityHash2.mul(0.24).add(0.5)).mul(satTwinkle));
  const regionalSparkAlpha = isRegionalPin.mul(satTwinkle.mul(0.12).add(0.88));
  const sparkAlpha = mix(worldSparkAlpha.mul(lampInk), regionalSparkAlpha, uRegionalNode)
    .mul(cityPower)
    .mul(float(1.0).sub(uFeatureNode));
  const lit = mix(withAura, sparkColor, clamp(sparkAlpha, 0.0, 1.0));
  const water = shadow
    .mul(riverCore)
    .mul(float(1).sub(uFeatureNode))
    .mul(mix(0.25, 0.9, detail));
  return { capRgb: mix(lit, vec3(...LIGHT.water), water) };
}

let grainNode = null;
let grainTimeNode = null;
let ghostGrainNode = null;
let showcaseLightsNode = null;
let regionalModeNode = null;
let featureModeNode = null;
let reducedMotionNode = null;
let igniteSelfNode = null;
let igniteRefs = null;
/** Per-material ignition holder values (globePolygonMaterial defineIgniteReferences). */
function getIgniteRefs() {
  if (!igniteRefs) {
    igniteRefs = {
      origin: materialReference("userData.igniteOrigin", "vec3"),
      start: materialReference("userData.igniteStart", "float"),
      radius: materialReference("userData.igniteRadius", "float"),
      duration: materialReference("userData.igniteDuration", "float"),
      revealStart: materialReference("userData.revealStart", "float"),
      landRadius: materialReference("userData.landRadius", "float"),
    };
  }
  return igniteRefs;
}
function buildCountryGeometryInfo() {
  const sphereNormal = normalize(positionWorld);
  const geomNormal = normalize(normalWorld);
  const isSideWall = step(abs(dot(geomNormal, sphereNormal)), 0.55);

  const viewDir = normalize(cameraPosition.sub(positionWorld));
  const ndv = clamp(dot(sphereNormal, viewDir), 0.0, 1.0);
  const limbFactor = mix(float(0.95), float(1.02), smoothstep(0.0, 0.65, ndv));
  const rimSheen = pow(float(1.0).sub(ndv), 3.2).mul(0.045);

  const cLat = asin(clamp(sphereNormal.y, -1.0, 1.0));
  const cLng = atan(sphereNormal.x, sphereNormal.z);
  const cartUv = vec2(cLng.div(6.2831853).add(0.5), cLat.div(3.14159265).add(0.5));
  const topoGrid = cartUv.mul(vec2(72.0, 36.0));
  const topoDist = abs(fract(topoGrid.add(0.5)).sub(0.5)).div(max(fwidth(topoGrid), vec2(0.001)));
  const parallelLine = clamp(float(1.0).sub(topoDist.y), 0.0, 1.0);
  const crossTick = clamp(float(1.0).sub(max(topoDist.x, topoDist.y).mul(0.6)), 0.0, 1.0);

  return { sphereNormal, isSideWall, ndv, limbFactor, rimSheen, cartUv, parallelLine, crossTick };
}

/** countryGrainOutputNode: uniform cartographic country relief + architectural side-walls */
export function countryGrainOutputNode(isGhostCountry = false) {
  if (isGhostCountry && ghostGrainNode) return ghostGrainNode;
  if (!isGhostCountry && grainNode) return grainNode;
  const node = Fn(() => {
    const uGhost = float(isGhostCountry ? 1.0 : 0.0);
    const ghostMask = float(1.0).sub(uGhost);
    const geometry = buildCountryGeometryInfo();
    const { sphereNormal, isSideWall, ndv, cartUv } = geometry;

    const uTimeNode = (grainTimeNode ||= mirrorUniform(polygonGlitchUniforms.uTime));
    const uShowcaseNode = (showcaseLightsNode ||= mirrorUniform(
      polygonGlitchUniforms.uShowcaseLights
    ));
    const uRegionalNode = (regionalModeNode ||= mirrorUniform(
      polygonGlitchUniforms.uIsRegionalMode
    ));
    const uFeatureNode = (featureModeNode ||= mirrorUniform(polygonGlitchUniforms.uFeatureMode));
    const uReducedMotionNode = (reducedMotionNode ||= mirrorUniform(
      polygonGlitchUniforms.uReducedMotion
    ));
    const lit = litDisplayColor();
    const surfaceLuma = dot(lit, vec3(0.299, 0.587, 0.114));
    const maxC = max(lit.x, max(lit.y, lit.z));
    const minC = min(lit.x, min(lit.y, lit.z));
    const chroma = maxC.sub(minC);
    const isSoloFound = step(0.45, lit.y)
      .mul(step(lit.z.mul(1.32), lit.y))
      .mul(step(lit.x.mul(2.2), lit.z));
    const isConquestOwned = float(1.0)
      .sub(isSoloFound)
      .mul(step(0.15, chroma))
      .mul(step(0.36, maxC))
      .mul(float(1).sub(uRegionalNode));
    const isAwakenedCap = max(isSoloFound, isConquestOwned).mul(ghostMask);
    const lumaThresh = mix(float(0.44), float(0.64), uRegionalNode);
    const isUnfoundDarkCap = float(1.0)
      .sub(isAwakenedCap)
      .mul(ghostMask)
      .mul(float(1.0).sub(smoothstep(lumaThresh, lumaThresh.add(0.14), surfaceLuma)));
    const uSelfNode = (igniteSelfNode ||= materialReference("userData.igniteSelf", "float"));
    const ign = buildIgnition({
      cartUv,
      sphereNormal,
      uTimeNode,
      uRegionalNode,
      uSelfNode,
      refs: getIgniteRefs(),
    });
    const { showcaseNow, showcaseLand, homeFlash } = homeShowcase({
      cartUv,
      sphereNormal,
      uShowcaseNode,
      uRegionalNode,
    });
    const wake = { isAwakenedCap, showcaseNow, isUnfoundDarkCap, ghostMask };
    const cityPower = wakePower(ign.igniteMask, wake);
    const terrainPower = wakePower(ign.landMask, wake);

    const { blackoutAmt, unfoundLand } = buildBlackoutLand({
      lit,
      surfaceLuma,
      uShowcaseNode: showcaseLand,
      isUnfoundDarkCap,
      uRegionalNode,
      uGhost,
      uHomeNode: uShowcaseNode,
    });
    const soloAwakenedLand = vec3(0.48, 0.34, 0.15).add(
      vec3(0.15, 0.1, 0.04).mul(float(1.0).sub(ndv))
    );
    const conquestAwakenedLand = lit.mul(0.84).add(lit.mul(0.22).mul(float(1.0).sub(ndv)));
    const baseLand = mix(unfoundLand, conquestAwakenedLand, isConquestOwned);
    const paletteLand = applyBiomePalette({
      landSurface: mix(baseLand, soloAwakenedLand, isSoloFound),
      cartUv,
      ndv,
      ghostMask,
      isSoloFound,
      isConquestOwned,
      lit,
      maxC,
      isUnfoundDarkCap,
      isAwakenedCap,
      uShowcaseNode: showcaseLand,
      uRegionalNode,
    });
    const { landSurface, baseLit } = revealLand(paletteLand, ign.landMask, isAwakenedCap, geometry);
    const { capRgb } = buildCityLightsLayer({
      showcaseLand,
      sphereNormal,
      cartUv,
      baseLit,
      cityPower,
      terrainPower,
      isSoloFound,
      isConquestOwned,
      uTimeNode,
      uRegionalNode,
      uFeatureNode,
      uReducedMotionNode,
      ghostMask,
      blackoutAmt,
      igniteFlash: max(ign.igniteFlash, homeFlash),
    });
    const rgb = applyDiscoveryAmber({
      capRgb,
      landSurface,
      ign,
      isAwakenedCap,
      uRegionalNode,
      cartUv,
      isSideWall,
    });
    return displayOutput(rgb, output.a);
  })();
  if (isGhostCountry) ghostGrainNode = node;
  else grainNode = node;
  return node;
}
