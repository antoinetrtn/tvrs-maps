import {
  dot,
  float,
  materialReference,
  max,
  mix,
  smoothstep,
  step,
  texture,
  vec3,
} from "three/tsl";

import { getBiomeTexture } from "../biomeTexture";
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
  const contextAmt = max(
    materialReference("userData.homeWorld", "float").mul(p.uRegionalNode),
    float(1).sub(p.ghostMask)
  );
  const soft = texture(getBiomeTexture(), p.cartUv).level(2.2);
  const contextInk = vec3(...CONTEXT_BASE).add(soft.rgb.mul(vec3(...CONTEXT_RANGE)));
  const shadow = homeShadow(p.sphereNormal).mul(float(1).sub(contextAmt));
  const terrainLit = mix(terrain, contextInk, contextAmt).mul(
    vec3(1).sub(vec3(...LAND_SHADOW).mul(shadow))
  );
  const cityPower = p.cityPower
    .mul(float(1).sub(contextAmt))
    .mul(float(1).sub(homeActive).add(shadow));
  return { terrainLit, cityPower };
}
