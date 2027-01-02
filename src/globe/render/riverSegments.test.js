import { expect, it } from "vitest";

import { forEachRiver } from "./globeTopographyStamper";
import { getRiverSegments, GRID, SLOTS } from "./riverSegments";

it("keeps river endpoints and tile crossings on the same line worldwide", () => {
  const atlas = getRiverSegments();
  expect(getRiverSegments()).toBe(atlas);
  const { width, data } = atlas.image;
  const misses = [];
  let total = 0;
  function check(x, y) {
    const col = Math.floor(x),
      row = Math.floor(y);
    let distance = Infinity;
    for (const [u, v] of SLOTS) {
      const offset = ((row * 2 + v) * width + col * 2 + u) * 4;
      const a = (data[offset] - 128) / 50 + col + 0.5 - x,
        b = (data[offset + 1] - 128) / 50 + row + 0.5 - y;
      const dx = (data[offset + 2] - data[offset]) / 50,
        dy = (data[offset + 3] - data[offset + 1]) / 50;
      if (!dx && !dy) continue;
      const t = Math.max(0, Math.min(1, -(a * dx + b * dy) / (dx * dx + dy * dy)));
      distance = Math.min(distance, Math.hypot(a + dx * t, b + dy * t));
    }
    total++;
    if (distance > 0.016) misses.push([x, y, distance]);
  }
  forEachRiver((path) => {
    for (let i = 1; i < path.length; i++) {
      const [lat, lng] = path[i - 1],
        [endLat, endLng] = path[i];
      const steps = Math.ceil(Math.hypot(endLng - lng, endLat - lat) * 20);
      for (let j = 0; j <= steps; j++)
        check(
          ((lng + ((endLng - lng) * j) / steps + 180) * GRID[0]) / 360,
          ((lat + ((endLat - lat) * j) / steps + 90) * GRID[1]) / 180
        );
    }
  });
  expect(total).toBeGreaterThan(10000);
  expect(misses).toEqual([]);
});
