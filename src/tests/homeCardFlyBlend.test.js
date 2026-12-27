import { describe, expect, it, vi } from "vitest";

import { CAMERA_MS } from "../globe/hooks/cameraTiming";
import {
  beginHomeCardFly,
  flightPose,
  getRegionalModeUniform,
  isHomeCardFlyActive,
  REGIONAL_MODE_BLEND_MS,
  setRegionalModeTarget,
  startCameraFlight,
  stepRegionalModeUniform,
} from "../globe/render/homeCardFly";
import { polygonGlitchUniforms } from "../globe/render/polygonGlitchShader";

describe("home card fly blend", () => {
  it("exposes a 550ms blend matching the home camera fly", () => {
    expect(REGIONAL_MODE_BLEND_MS).toBe(CAMERA_MS.home);
  });

  it("lerps uIsRegionalMode toward the target instead of stepping", () => {
    setRegionalModeTarget(false, { instant: true });
    expect(getRegionalModeUniform()).toBe(0);

    setRegionalModeTarget(true, { durationMs: 400, instant: false });
    // Mid-blend: advance ~200ms
    const start = polygonGlitchUniforms.uIsRegionalMode.value;
    // step uses performance.now; simulate by setting a short duration and waiting isn't
    // deterministic here, so call step immediately — value should still be near 0, not 1.
    stepRegionalModeUniform();
    expect(getRegionalModeUniform()).toBeGreaterThanOrEqual(start);
    expect(getRegionalModeUniform()).toBeLessThan(0.5);

    setRegionalModeTarget(true, { instant: true });
    expect(getRegionalModeUniform()).toBe(1);
  });

  it("snaps under reduced-motion / instant", () => {
    setRegionalModeTarget(false, { instant: true });
    setRegionalModeTarget(true, { instant: true });
    expect(getRegionalModeUniform()).toBe(1);
  });

  it("marks a home card fly as active only for its duration", () => {
    beginHomeCardFly(0);
    expect(isHomeCardFlyActive()).toBe(false);
    beginHomeCardFly(500);
    expect(isHomeCardFlyActive()).toBe(true);
    beginHomeCardFly(0);
    expect(isHomeCardFlyActive()).toBe(false);
  });
});

describe("home flight path", () => {
  const globe = { lat: 18, lng: 170, altitude: 4 };
  const france = { lat: 46, lng: -170, altitude: 0.64 };

  it("uses equal zoom ratios, the shortest longitude and a reversible path", () => {
    const mid = flightPose(globe, france, 0.5);
    expect(mid.altitude).toBeCloseTo(1.6);
    expect(mid.lng).toBeGreaterThan(170);
    expect(mid.lng).toBeLessThan(190);
    expect(mid.lat).toBeCloseTo(flightPose(france, globe, 0.5).lat);
    expect(flightPose(globe, france, 1)).toEqual(france);
  });

  it("limits the jump after a blocked frame, cancels cleanly and reaches the target", () => {
    let time = 0;
    let callback;
    vi.spyOn(performance, "now").mockImplementation(() => time);
    vi.stubGlobal("requestAnimationFrame", (fn) => {
      callback = fn;
      return 1;
    });
    vi.stubGlobal("cancelAnimationFrame", () => {
      callback = null;
    });
    const advance = (dt) => {
      time += dt;
      const fn = callback;
      callback = null;
      fn?.();
    };
    try {
      let pose = globe;
      const view = {
        pointOfView: (p) => {
          if (p) pose = p;
          return pose;
        },
      };
      const done = vi.fn();
      startCameraFlight(view, france, CAMERA_MS.home, done);
      advance(48);
      advance(48);
      const before = pose;
      advance(1500);
      expect(pose.altitude).toBeLessThan(before.altitude);
      expect(pose.altitude).toBeGreaterThan(before.altitude * 0.75);
      beginHomeCardFly(0);
      const stopped = pose;
      advance(1000);
      expect(pose).toEqual(stopped);
      expect(done).not.toHaveBeenCalled();
      startCameraFlight(view, france, CAMERA_MS.home, done);
      for (let i = 0; i < 12; i++) advance(50);
      expect(pose).toEqual(france);
      expect(done).toHaveBeenCalledTimes(1);
      expect(isHomeCardFlyActive()).toBe(false);
    } finally {
      beginHomeCardFly(0);
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    }
  });
});
