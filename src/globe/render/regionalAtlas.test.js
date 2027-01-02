import { describe, expect, it } from "vitest";

import { usStatesDataMap } from "../../data/usStatesData";
import { getRegionalAtlas, stateSeat } from "./regionalAtlas";

describe("regional drawing plates", () => {
  it("centres a lamp over Bordeaux and Sacramento, independently of the camera target", () => {
    const { data, width, height } = getRegionalAtlas().image;
    function sample(x, y) {
      return data[Math.floor(y * height) * width + Math.floor(x * width)];
    }
    expect(sample((6 - 0.5792) / 16, 0.5 + (44.8378 - 41) / 22)).toBeGreaterThan(225);
    expect(sample((126 - 121.49) / 60, (38.58 - 23) / 56)).toBeGreaterThan(225);
    expect(stateSeat("CA")).not.toMatchObject({ lat: usStatesDataMap.California.lat });
    for (const state of Object.values(usStatesDataMap)) expect(stateSeat(state.code)).toBeTruthy();
  });
  it("reuses a single channel for regional lamps", () => {
    const atlas = getRegionalAtlas();
    expect(getRegionalAtlas()).toBe(atlas);
    expect(atlas.image.data.length).toBe(atlas.image.width * atlas.image.height);
  });
});
