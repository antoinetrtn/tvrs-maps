/**
 * TSL twin of the GLSL biome block in COUNTRY_SURFACE_GRAIN_FRAGMENT_BODY
 * (globeShaders.js): same filtered texture, same weights, line by line; then the
 * atlas detail (PAINTED_GLSL_BODY twin, paintedNodes.js).
 */
import { dot, float, max, mix, texture, vec3 } from "three/tsl";

import { getBiomeTexture } from "../biomeTexture";
import { DIM_AMBIENT, DIM_EXPOSURE } from "../selectionStyle";
import { applyPaintedTerrain } from "./paintedNodes";

export function dimTerrain(ink) {
  return ink.mul(vec3(...DIM_EXPOSURE)).add(vec3(...DIM_AMBIENT));
}

export function applyBiomePalette(p) {
  const {
    landSurface,
    cartUv,
    ndv,
    ghostMask,
    isSoloFound,
    isConquestOwned = float(0.0),
    lit,
    maxC,
    isUnfoundDarkCap,
    uShowcaseNode,
    uRegionalNode,
    isAwakenedCap = float(0.0),
  } = p;
  const painted = (land) => applyPaintedTerrain(land, cartUv, mix(1, 0.6, isAwakenedCap));
  const biomeSample = texture(getBiomeTexture(), cartUv);
  const biomeTone = biomeSample.rgb.div(max(biomeSample.a, 0.001));
  const biomeLand = biomeTone.mul(float(1.0).sub(ndv).mul(0.18).add(0.88));
  const biomeAllowed = biomeSample.a.mul(ghostMask);
  const biomeReveal = max(
    max(isSoloFound, isConquestOwned),
    max(uShowcaseNode, uRegionalNode).mul(isUnfoundDarkCap)
  ).mul(biomeAllowed);
  const biomeHint = float(1.0)
    .sub(uShowcaseNode)
    .mul(isUnfoundDarkCap)
    .mul(biomeAllowed)
    .mul(float(1.0).sub(uRegionalNode));
  const hinted = mix(landSurface, dimTerrain(biomeTone), biomeHint);
  const regionalDim = uRegionalNode.mul(float(1).sub(uShowcaseNode)).mul(isUnfoundDarkCap).mul(0.3);
  const revealed = mix(hinted, biomeLand, biomeReveal.mul(0.92)).mul(float(1).sub(regionalDim));
  if (!lit || !maxC) return painted(revealed);
  // Conquête: translucent owner tint over the realistic palette (GLSL ownerTint).
  const ownerHue = lit.div(max(maxC, 0.001));
  const ownerLuma = dot(revealed, vec3(0.299, 0.587, 0.114));
  const ownerTint = ownerHue.mul(ownerLuma.mul(1.32).add(0.18));
  return painted(mix(revealed, ownerTint, isConquestOwned.mul(biomeAllowed).mul(0.72)));
}
