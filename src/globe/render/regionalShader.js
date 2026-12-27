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
