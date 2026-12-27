import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { buildAtlas, choicesFor } from "../components/atlas/places";
import { fly, phase } from "../components/atlas/projection";
import { departmentsDataMap } from "../data/departmentsData";
import { countryDataMap } from "../data/gameData";
import { riversMountainsDataMap } from "../data/riversMountainsData";
import { usStatesDataMap } from "../data/usStatesData";

const inputs = {
  world: JSON.parse(readFileSync("public/data/countries-50m-low.json", "utf8")).features,
  departments: JSON.parse(readFileSync("public/data/departements-1000m.geojson", "utf8")).features,
  states: JSON.parse(readFileSync("public/data/us-states.json", "utf8")).features,
  lang: "fr",
  t: (key) => key,
};

describe("end-of-round atlas", () => {
  it.each([
    ["countries", countryDataMap],
    ["capitals", countryDataMap],
    ["departments", departmentsDataMap],
    ["us_states", usStatesDataMap],
    ["rivers_mountains", riversMountainsDataMap],
  ])("maps every %s answer and only offers misses for review", (mode, data) => {
    const [missing, ...foundList] = Object.keys(data);
    const atlas = buildAtlas({ ...inputs, mode, data, foundList });
    expect(atlas.items.every((item) => item.parts.length && Number.isFinite(item.box.x))).toBe(
      true
    );
    expect(atlas.groups.reduce((n, group) => n + group.count, 0)).toBe(foundList.length);
    expect(atlas.groups.flatMap((group) => group.missed)).toEqual(atlas.missed);
    expect(atlas.missed.map((item) => item.key)).toEqual([missing]);
    const options = choicesFor(atlas.items, atlas.missed[0]);
    expect(options).toContain(atlas.missed[0]);
    expect(new Set(options.map((item) => item.answer)).size).toBe(3);
  });

  it("uses cities as answers for capitals and handles a perfect run", () => {
    const data = { France: countryDataMap.France };
    const atlas = buildAtlas({ ...inputs, mode: "capitals", data, foundList: ["France"] });
    expect(atlas.items[0]).toMatchObject({ answer: "Paris", hint: "France" });
    expect(atlas.missed).toEqual([]);
  });

  it("ends the camera flight at the exact framing even after a dropped frame", () => {
    const from = { lon: 12, lat: 50, scale: 35, w: 360 };
    const to = { lon: -130, lat: -20, scale: 20, w: 360 };
    expect(fly(from, to, phase(0, 40, 710))).toEqual(from);
    expect(fly(from, to, phase(340, 40, 710)).scale).toBeLessThan(to.scale);
    expect(fly(from, to, phase(799, 40, 710))).toEqual(to);
  });
});
