import { describe, expect, it } from "vitest";

import { usStatesDataMap } from "../../data/usStatesData";
import { getRegionalAtlas, stateSeat } from "./regionalAtlas";

describe("regional drawing plates", () => {
  it("centres a lamp over Bordeaux and Sacramento, independently of the camera target", () => {
    const { data, width, height } = getRegionalAtlas().image;
    function sample(x, y) {
      return data[(Math.floor(y * height) * width + Math.floor(x * width)) * 2 + 1];
    }
    expect(sample((6 - 0.5792) / 16, 0.5 + (44.8378 - 41) / 22)).toBeGreaterThan(225);
    expect(sample((126 - 121.49) / 60, (38.58 - 23) / 56)).toBeGreaterThan(225);
    expect(stateSeat("CA")).not.toMatchObject({ lat: usStatesDataMap.California.lat });
    for (const state of Object.values(usStatesDataMap)) expect(stateSeat(state.code)).toBeTruthy();
  });
  it("keeps thin river coverage on both plates and reuses a single texture", () => {
    const atlas = getRegionalAtlas();
    expect(getRegionalAtlas()).toBe(atlas);
    const { data } = atlas.image;
    for (const start of [0, data.length / 2]) {
      let wet = 0,
        partial = 0;
      for (let i = start; i < start + data.length / 2; i += 2) {
        if (data[i] > 0) wet++;
        if (data[i] > 0 && data[i] < 200) partial++;
      }
      expect(wet).toBeGreaterThan(100);
      expect(partial).toBeGreaterThan(wet * 0.5);
    }
  });
});
