import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { useGlobeShaderClock } from "../globe/hooks/useGlobeShaderClock";
import {
  homeWakeState,
  polygonGlitchUniforms as uniforms,
} from "../globe/render/polygonGlitchShader";
import { prefersReducedMotion } from "../hooks/usePrefersReducedMotion";

vi.mock("../hooks/usePrefersReducedMotion", () => ({ prefersReducedMotion: vi.fn(() => false) }));
vi.mock("../globe/render/homeLight", () => ({ stepHomeLight: vi.fn() }));
vi.mock("../globe/render/homeCardFly", () => ({ stepRegionalModeUniform: vi.fn() }));
vi.mock("../globe/render/polygonGlitchShader", async () => {
  const { Vector2 } = await import("three");
  return {
    homeWakeState: { polygonsReady: false },
    polygonGlitchUniforms: {
      uShowcaseLights: { value: 1 },
      uReducedMotion: { value: 0 },
      uHomeWake: { value: 0 },
      uGlobeMotion: { value: 0 },
      uGlobeVelocity: { value: new Vector2() },
      uTime: { value: 0 },
    },
  };
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  prefersReducedMotion.mockReturnValue(false);
  homeWakeState.polygonsReady = false;
  uniforms.uShowcaseLights.value = 1;
  uniforms.uTime.value = 0;
});

function fixture() {
  const previous = vi.fn();
  const scene = { onBeforeRender: previous };
  const camera = { position: { x: -100, y: 0, z: 0.01 } };
  const uTime = { value: 0 };
  const opts = {
    globeEl: { current: { scene: () => scene, camera: () => camera } },
    globeMaterialRef: { current: { userData: { shader: { uniforms: { uTime } } } } },
    needsSharedTimeRef: { current: false },
  };
  return { scene, previous, camera, opts, uTime };
}

it("does not mistake a short crossing of the antimeridian for a full turn", () => {
  const { scene, camera, opts, previous, uTime } = fixture();
  const now = vi.spyOn(performance, "now").mockReturnValue(1000);
  const { unmount } = renderHook(() => useGlobeShaderClock(opts));
  scene.onBeforeRender();
  now.mockReturnValue(1100);
  camera.position.z = -0.01;
  scene.onBeforeRender(null, scene, camera);
  expect(uniforms.uGlobeMotion.value).toBeGreaterThan(0);
  expect(uniforms.uGlobeMotion.value).toBeLessThan(0.01);
  expect(uniforms.uGlobeVelocity.value.x).toBeGreaterThan(0);
  const moving = uniforms.uGlobeMotion.value;
  now.mockReturnValue(1200);
  scene.onBeforeRender();
  expect(uniforms.uGlobeMotion.value).toBeLessThan(moving);
  expect(uTime.value).toBeCloseTo(1.2);
  expect(uniforms.uTime.value).toBeCloseTo(1.2);
  expect(previous).toHaveBeenCalledTimes(3);
  unmount();
  expect(scene.onBeforeRender).toBe(previous);
});

it("limits the wake-up jump after a long compile and respects reduced motion", () => {
  const { scene, opts, uTime } = fixture();
  const now = vi.spyOn(performance, "now").mockReturnValue(1000);
  renderHook(() => useGlobeShaderClock(opts));
  scene.onBeforeRender();
  expect(uniforms.uHomeWake.value).toBe(0);
  homeWakeState.polygonsReady = true;
  now.mockReturnValue(8000);
  scene.onBeforeRender();
  expect(uniforms.uHomeWake.value).toBeCloseTo(0.25 / 2.4);
  prefersReducedMotion.mockReturnValue(true);
  now.mockReturnValue(9000);
  scene.onBeforeRender();
  expect(uniforms.uGlobeMotion.value).toBe(0);
  expect(uniforms.uHomeWake.value).toBe(1);
  expect(uniforms.uReducedMotion.value).toBe(1);
  expect(uTime.value).toBe(8);
  expect(uniforms.uTime.value).toBe(8);
  opts.needsSharedTimeRef.current = true;
  scene.onBeforeRender();
  expect(uniforms.uTime.value).toBe(9);
});

it("cancels a delayed scene attachment when the globe unmounts", () => {
  vi.useFakeTimers();
  const { scene, opts, previous } = fixture();
  const globe = opts.globeEl.current;
  opts.globeEl.current = null;
  const { unmount } = renderHook(() => useGlobeShaderClock(opts));
  unmount();
  opts.globeEl.current = globe;
  vi.advanceTimersByTime(100);
  expect(scene.onBeforeRender).toBe(previous);
});
