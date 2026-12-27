import { describe, expect, it } from "vitest";

import { getHomeGeoRequest } from "../components/homeModes";
import { countryDataMap } from "../data/gameData";
import { createRun, distanceKm, HOLD_MS, START } from "../flight/course";
import { readFlightLink } from "../flight/flightLink";
import { milestones } from "../flight/records";

function route(seed) {
  const run = createRun(seed, 0);
  const names = [];
  for (let i = 0; i < 32; i++) {
    names.push(run.snapshot(i).target.fr);
    run.skip(i);
  }
  expect(run.snapshot(32).done).toBe(true);
  expect(run.snapshot(32).hits).toHaveLength(0);
  return names;
}

function aim(run, time) {
  const { pose, target } = run.snapshot(time);
  run.move(pose.lng - target.lng, target.lat - pose.lat, time);
  return target;
}

describe("À vol d’oiseau", () => {
  it("keeps shared itineraries, five milestones and only city names", () => {
    expect(getHomeGeoRequest("flight")).toEqual({ mode: "countries", learnSubMode: "countries" });
    expect(milestones).toHaveLength(5);
    const link = readFlightLink("?vol=60&route=2&score=3");
    expect(link).toEqual({ seed: 2, rival: 3 });
    expect(route(link.seed)).toEqual(route(2));
    expect(route(2).slice(0, 3)).toEqual(["Lisbonne", "La Havane", "Lima"]);
    expect(createRun(2, 0).snapshot(0).target.en).toBe("Lisbon");
    expect(new Set(route(12)).size).toBe(32);
    expect(route(12)).not.toEqual(route(13));
    expect(readFlightLink("?vol=60&conquest=ABCDEF")).toBeNull();
    expect(readFlightLink("?vol=60&route=2&score=9999").rival).toBeNull();
  });
  it("starts over a country, varies with the route and keeps 60 seconds after arrival", () => {
    const run = createRun(2, 0, 950);
    expect(run.pose).toEqual(createRun(2, 300).pose);
    expect(run.pose).not.toEqual(createRun(3, 0).pose);
    expect(Object.values(countryDataMap)).toContainEqual(expect.objectContaining(run.pose));
    expect(run.displayPose(0)).toEqual(START);
    expect(run.displayPose(475)).not.toEqual(run.pose);
    expect(run.displayPose(950)).toBe(run.pose);
    expect(run.secondsLeft(950)).toBe(60);
    expect(run.snapshot(60949).done).toBe(false);
    expect(run.snapshot(60950).done).toBe(true);
    const interrupted = createRun(2, 0, 950);
    interrupted.move(1, 0, 200);
    expect(interrupted.displayPose(201)).toBe(interrupted.pose);
    expect(interrupted.snapshot(60200).done).toBe(true);
  });

  it("uses great circle distance across the date line", () => {
    expect(distanceKm({ lat: 0, lng: -179 }, { lat: 0, lng: 179 })).toBeCloseTo(222.39, 1);
    expect(distanceKm(START, START)).toBe(0);
  });
  it("does not score for sweeping through the target in one or several moves", () => {
    for (const steps of [1, 2, 20]) {
      const run = createRun(2, 0);
      const { target, pose } = run.snapshot(0);
      for (let i = 0; i < steps; i++) {
        run.move(
          (2 * (pose.lng - target.lng)) / steps,
          (2 * (target.lat - pose.lat)) / steps,
          i * 10
        );
        run.settle(i * 10 + 5);
      }
      run.settle(2000);
      expect(run.snapshot(2000)).toMatchObject({ hits: [], missed: true, target });
    }
  });
  it("takes the same time to test any aim and awards a stationary hit only once", () => {
    const run = createRun(2, 0);
    const miss = createRun(2, 0);
    const first = aim(run, 100);
    miss.move(2, 0, 100);
    for (const game of [run, miss]) {
      expect(game.progress(100 + HOLD_MS / 2)).toBe(0.5);
      expect(game.settle(99 + HOLD_MS)).toBe(false);
      expect(game.settle(100 + HOLD_MS)).toBe(true);
      expect(game.settle(2000)).toBe(false);
    }
    expect(run.snapshot(2000).hits).toEqual([first]);
    expect(miss.snapshot(2000).hits).toHaveLength(0);
  });
  it("restarts the hold on accumulated movement and tolerates a little jitter", () => {
    const run = createRun(2, 0);
    aim(run, 100);
    run.move(0, 0.2, 400);
    expect(run.progress(500)).toBe(0.5);
    run.move(0, 0.2, 600);
    expect(run.progress(600)).toBe(0);
    run.move(0, 0.01, 900);
    expect(run.settle(1399)).toBe(false);
    expect(run.settle(1400)).toBe(true);
    expect(run.snapshot(1500).hits).toHaveLength(1);
  });
  it("cancels a pending aim when interrupted or skipped", () => {
    const run = createRun(2, 0);
    aim(run, 10);
    run.cancel();
    expect(run.settle(1000)).toBe(false);
    run.move(0, 0.1, 1200);
    run.skip(1500);
    expect(run.settle(2900)).toBe(false);
    expect(run.snapshot(3000)).toMatchObject({ hits: [], passed: 1 });
  });
  it("counts completed holds before the deadline and rejects late holds", () => {
    for (const delta of [-1, 0, 1]) {
      const run = createRun(2, 100);
      aim(run, 60100 - HOLD_MS + delta);
      run.settle(60200);
      expect(run.snapshot(60200).hits).toHaveLength(delta < 0 ? 1 : 0);
      expect(run.snapshot(60200).done).toBe(true);
    }
  });
});
