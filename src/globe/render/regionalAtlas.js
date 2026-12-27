import * as THREE from "three";

import { departmentsDataMap } from "../../data/departmentsData";
import { usStatesDataMap } from "../../data/usStatesData";
import { forEachRiver } from "./globeTopographyStamper";

// The state centres used by the camera are often far from the statehouse.
const seats = {
  AL: [32.377, -86.3],
  AK: [58.302, -134.42],
  AZ: [33.45, -112.07],
  AR: [34.75, -92.29],
  CA: [38.58, -121.49],
  CO: [39.74, -104.99],
  CT: [41.76, -72.68],
  DE: [39.16, -75.52],
  FL: [30.44, -84.28],
  GA: [33.75, -84.39],
  HI: [21.31, -157.86],
  ID: [43.62, -116.2],
  IL: [39.8, -89.65],
  IN: [39.77, -86.16],
  IA: [41.59, -93.62],
  KS: [39.05, -95.68],
  KY: [38.2, -84.87],
  LA: [30.45, -91.19],
  ME: [44.31, -69.78],
  MD: [38.98, -76.49],
  MA: [42.36, -71.06],
  MI: [42.73, -84.55],
  MN: [44.95, -93.1],
  MS: [32.3, -90.18],
  MO: [38.58, -92.17],
  MT: [46.59, -112.04],
  NE: [40.81, -96.7],
  NV: [39.16, -119.77],
  NH: [43.21, -71.54],
  NJ: [40.22, -74.76],
  NM: [35.69, -105.94],
  NY: [42.65, -73.76],
  NC: [35.78, -78.64],
  ND: [46.81, -100.78],
  OH: [39.96, -83],
  OK: [35.47, -97.52],
  OR: [44.94, -123.03],
  PA: [40.27, -76.89],
  RI: [41.82, -71.41],
  SC: [34, -81.03],
  SD: [44.37, -100.35],
  TN: [36.16, -86.78],
  TX: [30.27, -97.74],
  UT: [40.76, -111.89],
  VT: [44.26, -72.58],
  VA: [37.54, -77.44],
  WA: [47.04, -122.9],
  WV: [38.35, -81.63],
  WI: [43.07, -89.38],
  WY: [41.14, -104.82],
};

export function stateSeat(code) {
  const seat = seats[code];
  return seat ? { lat: seat[0], lng: seat[1] } : null;
}

// A local plate for each close-up. Red carries river coverage, green a
// distance field for prefectures and state capitals. No extra scene objects.
const size = 1536;
let atlas;
export function getRegionalAtlas() {
  if (atlas) return atlas;
  const pixels = new Uint8Array(size * size * 2);
  function plate(west, south, width, height, offset, locations) {
    const xy = ([lat, lng]) => [
      ((lng - west) * size) / width,
      ((lat - south) * size) / (2 * height) + offset,
    ];
    const stamp = (x, y, r, channel) => {
      for (let j = Math.floor(y - r); j <= y + r; j++) {
        if (j < offset || j >= offset + size / 2) continue;
        for (let i = Math.floor(x - r); i <= x + r; i++) {
          if (i < 0 || i >= size) continue;
          const d = Math.hypot(i + 0.5 - x, j + 0.5 - y);
          const idx = 2 * (j * size + i) + channel;
          pixels[idx] = Math.max(pixels[idx], Math.round(255 * (1 - d / r)));
        }
      }
    };
    forEachRiver((path) => {
      for (let i = 1; i < path.length; i++) {
        const [x, y] = xy(path[i - 1]),
          [u, v] = xy(path[i]);
        if (
          Math.max(x, u) < 0 ||
          Math.min(x, u) >= size ||
          Math.max(y, v) < offset ||
          Math.min(y, v) >= offset + size / 2
        )
          continue;
        const steps = Math.ceil(Math.hypot(u - x, v - y) * 2);
        for (let j = 0; j < steps; j++)
          stamp(x + ((u - x) * j) / steps, y + ((v - y) * j) / steps, 1.35, 0);
      }
    });
    for (const point of locations) stamp(...xy(point), 11, 1);
  }
  plate(
    -126,
    23,
    60,
    28,
    0,
    Object.values(usStatesDataMap).map((s) => seats[s.code])
  );
  plate(
    -6,
    41,
    16,
    11,
    size / 2,
    Object.values(departmentsDataMap).map((d) => [d.lat, d.lng])
  );
  atlas = new THREE.DataTexture(pixels, size, size, THREE.RGFormat);
  atlas.magFilter = atlas.minFilter = THREE.LinearFilter;
  atlas.needsUpdate = true;
  return atlas;
}
