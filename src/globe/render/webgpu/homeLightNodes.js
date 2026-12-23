import { dot, float, materialReference, mix, smoothstep, step, vec3 } from "three/tsl";

import { CONTEXT_BASE, CONTEXT_RANGE, homeSun, LAND_SHADOW, SEA_SHADOW } from "../homeLight";
import { mirrorUniform } from "./tslCommon";

const sun = mirrorUniform(homeSun);
export const homeActive = step(0.5, dot(sun, sun));

function homeShadow(normal) {
  return homeActive.mul(float(1).sub(smoothstep(-0.45, 0.45, dot(normal, sun))));
}

export function oceanLight(normal) {
  return vec3(1).sub(vec3(...SEA_SHADOW).mul(homeShadow(normal)));
}

export function lightHomeTerrain(terrain, p) {
  const contextAmt = materialReference("userData.homeWorld", "float").mul(p.uRegionalNode);
  const paperLuma = dot(terrain, vec3(0.299, 0.587, 0.114));
  const contextInk = vec3(...CONTEXT_BASE).add(paperLuma.mul(vec3(...CONTEXT_RANGE)));
  const shadow = homeShadow(p.sphereNormal);
  const terrainLit = mix(terrain, contextInk, contextAmt).mul(
    vec3(1).sub(vec3(...LAND_SHADOW).mul(shadow))
  );
  const cityPower = p.cityPower
    .mul(float(1).sub(contextAmt))
    .mul(float(1).sub(homeActive.mul(0.96)).add(shadow.mul(0.81)));
  return { terrainLit, cityPower };
}
