import { describe, expect, it } from "vitest";

import { getHomeGeoRequest } from "../components/homeModes";
import { createRun, direction, distanceKm, START } from "../flight/course";
import { readFlightLink } from "../flight/flightLink";
import { milestones } from "../flight/records";

function route(seed) {
  const run = createRun(seed, 0);
  const names = [];
  for (let i = 0; i < 32; i++) {
    names.push(run.snapshot(i).target.fr[0]);
    run.skip(i);
  }
  expect(run.snapshot(32).done).toBe(true);
  expect(run.snapshot(32).hits).toHaveLength(0);
  return names;
}

describe("À vol d’oiseau", () => {
  it("uses the world datasets, has five milestones and replays shared courses", () => {
    expect(getHomeGeoRequest("flight")).toEqual({ mode: "countries", learnSubMode: "countries" });
    expect(milestones).toHaveLength(5);
    const link = readFlightLink("?vol=60&route=12&score=3");
    expect(link).toEqual({ seed: 12, rival: 3 });
    expect(route(link.seed)).toEqual(route(12));
    expect(new Set(route(12)).size).toBe(32);
    expect(route(12)).not.toEqual(route(13));
    expect(readFlightLink("?vol=60&conquest=ABCDEF")).toBeNull();
    expect(readFlightLink("?vol=60&route=2&score=9999").rival).toBeNull();
  });
  it("uses great circle distance and indicates the short drag across the date line", () => {
    const west = { lat: 0, lng: -179 },
      east = { lat: 0, lng: 179 };
    expect(distanceKm(west, east)).toBeCloseTo(222.39, 1);
    expect(direction(west, east)).toBeCloseTo(0);
    expect(distanceKm(START, START)).toBe(0);
  });
  it("validates a target crossed between frames and advances once per swipe", () => {
    const run = createRun(3, 1000);
    const { target } = run.snapshot(1000);
    run.move((START.lng - target.lng) * 2, (target.lat - START.lat) * 2, 1500);
    const hit = run.snapshot(1500);
    expect(hit.pose.lat).toBe(target.lat);
    expect(hit.hits).toEqual([target]);
    expect(hit.target).not.toEqual(target);
    expect(hit.timeLeft).toBe(60);
    run.skip(1501);
    expect(run.snapshot(1501).hits).toHaveLength(1);
    expect(run.snapshot(1501).target).not.toEqual(hit.target);
  });
  it("scores up to the deadline, never after it even if the frame loop stalls", () => {
    const run = createRun(100, 50);
    const { target } = run.snapshot(50);
    expect(run.snapshot(60049).timeLeft).toBe(1);
    run.move(START.lng - target.lng, target.lat - START.lat, 60050);
    run.skip(61000);
    expect(run.snapshot(80000)).toMatchObject({ done: true, hits: [], target, timeLeft: 0 });
  });
});
