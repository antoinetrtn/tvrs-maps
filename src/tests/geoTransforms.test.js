import { expect, it } from "vitest";

import { shouldRefine } from "../globe/render/refinedConicPolygonGeometry";
import {
  transformCountries,
  transformDepartments,
  transformUsStates,
} from "../hooks/geoDataTransforms";

const west = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
  [0, 0],
];
const east = [
  [1, 0],
  [2, 0],
  [2, 1],
  [1, 1],
  [1, 0],
];
const island = [
  [
    [4, 0],
    [5, 0],
    [4, 1],
    [4, 0],
  ],
];
function feature(ADMIN, ring, extra) {
  const geometry = extra
    ? { type: "MultiPolygon", coordinates: [extra, [ring]] }
    : { type: "Polygon", coordinates: [ring] };
  return { properties: { ADMIN }, geometry };
}
it("supprime la frontière partagée sans perdre les îles des deux géométries", () => {
  const secondIsland = [
    [
      [7, 0],
      [8, 0],
      [7, 1],
      [7, 0],
    ],
  ];
  const merged = transformCountries([
    feature("Somaliland", east, secondIsland),
    feature("Somalia", west, island),
  ]);
  expect(merged).toHaveLength(1);
  expect(merged[0].properties.ADMIN).toBe("Somalia");
  const outline = [
    [0, 0],
    [1, 0],
    [2, 0],
    [2, 1],
    [1, 1],
    [0, 1],
    [0, 0],
  ];
  expect(merged[0].renderGeometry).toEqual({
    type: "MultiPolygon",
    coordinates: [[outline], island, secondIsland],
  });
});
it("conserve un pays isolé et ses points de sélection en nettoyant les doublons pour le rendu", () => {
  const ring = [west[0], ...west];
  const [country] = transformCountries([feature("Somalia", ring)]);
  expect(country.geometry.coordinates[0]).toEqual(ring);
  expect(country.renderGeometry.coordinates[0]).toEqual(west);
  expect(shouldRefine(country.renderGeometry.coordinates)).toBe(false);
});
it("réserve la triangulation affinée aux cartes régionales et sépare leurs identifiants", () => {
  const input = [feature("A", west), feature("B", east)];
  const departments = transformDepartments(input),
    states = transformUsStates(input);
  expect(new Set([...departments, ...states].map((f) => f.__id)).size).toBe(4);
  expect(transformDepartments(input).map((f) => f.__id)).toEqual(departments.map((f) => f.__id));
  for (const region of [...departments, ...states]) {
    expect(shouldRefine(region.renderGeometry.coordinates)).toBe(true);
  }
});
