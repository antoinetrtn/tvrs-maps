import { Quaternion, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { bindHomeSky, homeSun, stepHomeLight } from "../globe/render/homeLight";

describe("home sunlight", () => {
  it("uses the sky in both directions and leaves gameplay neutral", () => {
    let progress = 0;
    const effect = { getComputedTiming: () => ({ progress }) };
    const unbind = bindHomeSky({ getAnimations: () => [{ animationName: "sky-paper", effect }] });
    const camera = { quaternion: new Quaternion() };
    stepHomeLight(camera);
    expect(homeSun.value.z).toBeCloseTo(1);
    progress = 0.5;
    stepHomeLight(camera);
    expect(homeSun.value.x).toBeLessThan(0);
    expect(homeSun.value.y).toBeLessThan(0);
    expect(homeSun.value.z).toBeCloseTo(0);
    progress = 1;
    stepHomeLight(camera);
    expect(homeSun.value.z).toBeCloseTo(-1);
    progress = 0.1;
    camera.quaternion.setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2);
    stepHomeLight(camera);
    expect(homeSun.value.x).toBeCloseTo(1);
    unbind();
    stepHomeLight(camera);
    expect(homeSun.value.length()).toBe(0);
  });

  it("holds the light at dusk when there is no animation", () => {
    const unbind = bindHomeSky(null);
    stepHomeLight({ quaternion: new Quaternion() });
    expect(homeSun.value.z).toBeCloseTo(0);
    expect(homeSun.value.length()).toBeCloseTo(1);
    unbind();
  });
});
