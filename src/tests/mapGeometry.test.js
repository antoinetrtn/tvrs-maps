import { expect, it, vi } from "vitest";

import {
  clientToGlobeCoords,
  featureContainsLngLat,
  getCanonicalPosition,
  getFeaturePolygons,
  getLngLatBounds,
  getLngLatDistance,
  getPanelData,
  getRenderGeometry,
} from "../utils/utils";

const coast = [
  [0, 0],
  [10, 0],
  [10, 8],
  [0, 8],
  [0, 0],
];
const lake = [
  [3, 3],
  [6, 3],
  [6, 5],
  [3, 5],
  [3, 3],
];
const island = [
  [20, 0],
  [22, 0],
  [22, 2],
  [20, 2],
  [20, 0],
];

it("distinguishes islands, lakes and empty space inside one bounding box", () => {
  const geometry = { type: "MultiPolygon", coordinates: [[coast, lake], [island]] };
  const polygons = getFeaturePolygons({ geometry });
  const bounds = getLngLatBounds(polygons);
  expect(bounds).toEqual({ minLng: 0, maxLng: 22, minLat: 0, maxLat: 8 });
  const hit = (lng, lat) => featureContainsLngLat({ bounds, polygons }, lng, lat);
  expect(hit(1, 1)).toBe(true);
  expect(hit(4, 4)).toBe(false);
  expect(hit(15, 1)).toBe(false);
  expect(hit(21, 1)).toBe(true);
  expect(hit(25, 1)).toBe(false);
});

it("cleans geometry for drawing while keeping holes intact for hit tests", () => {
  const rough = [[0, 0], ["10", 0], [10, 0], null, [10, 8], [0, 8], [Infinity, 0]];
  const geometry = { type: "MultiPolygon", coordinates: [[rough, lake], [[[1, 2]]], [island]] };
  expect(getRenderGeometry({ geometry })).toEqual({
    type: "MultiPolygon",
    coordinates: [[coast], [island]],
  });
  expect(geometry.coordinates[0][1]).toBe(lake);
  expect(rough).toHaveLength(7);
  expect(
    getRenderGeometry({
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [1, 1],
            [1, 1],
          ],
        ],
      },
    })
  ).toBeNull();
  expect(getRenderGeometry({ geometry: { type: "MultiPolygon", coordinates: [] } })).toBeNull();
});

it("uses the first polygon without double-counting its closing point, then falls back to path or coordinates", () => {
  const data = {
    lat: 25,
    lng: 20,
    path: [
      [1, 2],
      [3, 4],
      [5, 6],
    ],
  };
  expect(getCanonicalPosition(data, [[coast, lake], [island]])).toEqual({ lat: 4, lng: 5 });
  expect(getCanonicalPosition(data, [[[]]])).toEqual({ lat: 3, lng: 4 });
  expect(getCanonicalPosition({ path: [[9, 8]] })).toEqual({ lat: 9, lng: 8 });
  expect(getCanonicalPosition({ lat: 0, lng: 0 })).toEqual({ lat: 0, lng: 0 });
  expect(getCanonicalPosition()).toBeNull();
  expect(getLngLatDistance(179, 0, -179, 0)).toBe(2);
});

it("translates screen taps to canvas coordinates only when a renderer is mounted", () => {
  const toGlobeCoords = vi.fn((x, y) => [x, y]);
  const globe = { current: { toGlobeCoords } };
  expect(clientToGlobeCoords(null, 30, 40)).toBeNull();
  expect(clientToGlobeCoords(globe, 30, 40)).toEqual([30, 40]);
  globe.current.renderer = () => ({
    domElement: { getBoundingClientRect: () => ({ left: 11, top: 15 }) },
  });
  expect(clientToGlobeCoords(globe, 30, 40)).toEqual([19, 25]);
});

it("localizes capitals, ranks solved entries first and never reveals extras accidentally", () => {
  const dataMap = {
    a: {
      region: "group",
      name_fr: "Autriche",
      name_en: "Austria",
      iso2: "AT",
      capital: "Vienna",
      capital_fr: "Vienne",
    },
    b: { region: "group", name_fr: "Espagne", name_en: "Spain", capital: "Madrid", iso2: "ES" },
  };
  const extraEntries = [
    { key: "a", data: {} },
    { key: "c", data: { region: "group", name_en: "Italy", capital: "Rome" } },
  ];
  const options = { dataMap, extraEntries, foundList: ["b"], mode: "capitals" };
  const result = getPanelData(options);
  expect(result.rowsByRegion.group.some((row) => row.iso2)).toBe(false);
  expect(result.total).toBe(3);
  expect(result.rowsByRegion.group).toMatchObject([
    { key: "b", name: "Madrid", sublabel: "Espagne", revealed: true },
    { key: "a", name: "Vienne", sublabel: "Autriche", revealed: false },
    { key: "c", name: "Rome", sublabel: "Italy", revealed: false },
  ]);
  const learn = getPanelData({ ...options, lang: "en", revealAll: true, mode: "countries" });
  expect(learn.rowsByRegion.group[1]).toMatchObject({
    name: "Austria",
    iso2: "AT",
    sublabel: "Vienna",
    found: false,
    revealed: true,
  });
  expect(Object.keys(dataMap)).toEqual(["a", "b"]);
});

it("keeps units and department codes distinct in the data panel", () => {
  const { rowsByRegion } = getPanelData({
    lang: "en",
    dataMap: {
      a: { region: "group", type: "river", length: 2450 },
      b: { region: "group", type: "mountain", height: 3810 },
      c: { region: "group", code: "01" },
    },
  });
  expect(rowsByRegion.group[0].sublabel).toContain("2,450 km");
  expect(rowsByRegion.group[1].sublabel).toContain("3,810 m");
  expect(rowsByRegion.group[2].sublabel).toBe("01");
});
