import { Color } from "three";
import { expect, it, vi } from "vitest";

import { DESELECT_FADE_START, GLITCH_SELECTION_TRANSITION_MS } from "../config/gameConfig";
import { PERFORMANCE } from "../config/gameConstants";
import {
  checkNeedsSharedTime,
  getCachedMaterialSafe,
  handleSelectionChangeMaterials,
  handleTransitioningPreviousCountry,
  hasShaderOnSelected,
  isUrgentAnimation,
  shouldThrottleFrame,
  syncSelectedMaterials,
  updateGraticuleStylesIfNeeded,
  updateInnerGlow,
} from "../globe/hooks/animationLoopHelpers";

const ref = (current) => ({ current });

function material(admin) {
  const uniforms = {
    uIsError: refUniform(1),
    uIsSuccess: refUniform(1),
    uIsSelection: refUniform(1),
    uIsFound: refUniform(0),
    uFadeProgress: refUniform(0),
    uSelectInTransition: refUniform(1),
    uTargetColor: refUniform(new Color()),
  };
  return { userData: { admin, shader: { uniforms }, isGlitchShaderCap: true } };
}
function refUniform(value) {
  return { value };
}

function scene() {
  const cap = material("FR");
  const side = material("FR");
  const cache = ref({ cap: new Map([["FR", cap]]), side: new Map([["FR", side]]) });
  return { cap, side, cache };
}

it("limits background frames but presents user feedback immediately", () => {
  expect(shouldThrottleFrame(101, 0, false)).toBe(false);
  for (const isMobile of [true, false]) {
    const budget = PERFORMANCE.animationFrameMs[isMobile ? "mobile" : "desktop"];
    expect(shouldThrottleFrame(100, 100, false, { isMobile })).toBe(budget > 0);
    expect(shouldThrottleFrame(101 + budget, 100, false, { isMobile })).toBe(false);
    expect(shouldThrottleFrame(100, 100, true, { isMobile })).toBe(false);
  }
  expect(isUrgentAnimation(false, false, null, false)).toBe(false);
  expect(isUrgentAnimation(false, false, "FR", false)).toBe(true);
  expect(isUrgentAnimation(false, false, null, true)).toBe(true);
  expect(checkNeedsSharedTime(false, true, true, "FR", true)).toBe(false);
  expect(checkNeedsSharedTime(true, false, false, null, false)).toBe(false);
  expect(checkNeedsSharedTime(true, false, false, null, true)).toBe(true);
});

it("settles the glow over multiple frames without overshooting", () => {
  const uniforms = {
    glowColor: refUniform(new Color(0, 0, 0)),
    power: refUniform(0),
    coef: refUniform(1),
  };
  const lighting = { innerGlow: { material: { uniforms } } };
  const white = new Color(1, 1, 1);
  expect(updateInnerGlow(null, white, 2, 0)).toBe(true);
  expect(updateInnerGlow(lighting, white, 2, 0)).toBe(false);
  expect(uniforms.power.value).toBeCloseTo(0.16);
  expect(uniforms.coef.value).toBeCloseTo(0.92);
  for (let i = 0; i < 120; i++) updateInnerGlow(lighting, white, 2, 0);
  expect(updateInnerGlow(lighting, white, 2, 0)).toBe(true);
  expect(uniforms.glowColor.value.r).toBeCloseTo(1, 3);
  expect(uniforms.power.value).toBeLessThan(2);
});

it("coalesces repeated grid updates and stops after the refresh window", () => {
  const needed = ref(true),
    last = ref(0),
    until = ref(200);
  const style = vi.fn(),
    light = vi.fn();
  const refresh = (time) => updateGraticuleStylesIfNeeded(time, needed, last, until, style, light);
  refresh(120);
  expect(style).not.toHaveBeenCalled();
  refresh(121);
  refresh(201);
  refresh(500);
  expect(style).toHaveBeenCalledOnce();
  expect(light).toHaveBeenCalledOnce();
  expect(last.current).toBe(121);
  expect(needed.current).toBe(false);
});

it("selects only the requested country and resets both faces when the selection changes", () => {
  const { cap, side, cache } = scene();
  expect(getCachedMaterialSafe(cache.current.cap, null)).toBeNull();
  expect(getCachedMaterialSafe(cache.current.cap, "FR")).toBe(cap);
  expect(hasShaderOnSelected("FR", null, side)).toBe(true);
  expect(hasShaderOnSelected(null, cap, side)).toBe(false);
  const other = material("DE");
  syncSelectedMaterials(cap, other, "FR", false, true, new Set(["FR"]));
  expect(other.userData.kind).toBeUndefined();
  expect(cap.userData.kind).toBe("cap");
  expect(cap.userData.shader.uniforms.uIsFound.value).toBe(1);
  const selected = ref("FR");
  const style = { lighting: { material: { capEmissive: 0.1, sideEmissive: 0.2 } } };
  const choose = (admin) =>
    handleSelectionChangeMaterials(selected, admin, cache, {}, "quiz", true, style);
  choose("FR");
  expect(cap.userData.shader.uniforms.uIsSuccess.value).toBe(1);
  choose("DE");
  expect(selected.current).toBe("DE");
  for (const mat of [cap, side]) {
    const u = mat.userData.shader.uniforms;
    expect([u.uIsSuccess.value, u.uIsError.value, u.uIsSelection.value]).toEqual([0, 0, 0]);
    expect(u.uFadeProgress.value).toBe(DESELECT_FADE_START);
  }
  expect(cap.emissiveIntensity).toBeCloseTo(0.28);
  expect(side.emissiveIntensity).toBeCloseTo(0.38);
});

it("primes both target colors once, completes the fade and clears the previous selection", () => {
  const { cap, side, cache } = scene();
  const opts = {
    selectionTransitionStartRef: ref(500),
    transitioningPreviousCountryRef: ref("FR"),
    setTransitioningPreviousCountryState: vi.fn(),
    polygonMaterialCacheRef: cache,
    transitionColorsPrimedRef: ref(null),
    getBaseColorForCountryAndKind: vi.fn((_, kind) => (kind === "cap" ? 0xff0000 : 0x00ff00)),
    foundSet: new Set(["FR"]),
  };
  const frame = (elapsed, mode = "quiz") =>
    handleTransitioningPreviousCountry({ ...opts, time: 500 + elapsed, mode });
  frame(0, "learn");
  expect(opts.getBaseColorForCountryAndKind).not.toHaveBeenCalled();
  frame(0);
  frame(GLITCH_SELECTION_TRANSITION_MS / 2);
  expect(opts.getBaseColorForCountryAndKind).toHaveBeenCalledTimes(2);
  const top = cap.userData.shader.uniforms,
    edge = side.userData.shader.uniforms;
  expect(top.uTargetColor.value.getHex()).toBe(0xff0000);
  expect(edge.uTargetColor.value.getHex()).toBe(0x00ff00);
  expect(top.uIsFound.value).toBe(1);
  expect(top.uSelectInTransition.value).toBe(0);
  expect(top.uFadeProgress.value).toBeGreaterThanOrEqual(DESELECT_FADE_START);
  frame(GLITCH_SELECTION_TRANSITION_MS);
  expect(opts.setTransitioningPreviousCountryState).toHaveBeenCalledWith(null);
  expect(opts.transitioningPreviousCountryRef.current).toBeNull();
  expect(top.uFadeProgress.value).toBe(1);
  expect(edge.uFadeProgress.value).toBe(1);
  frame(GLITCH_SELECTION_TRANSITION_MS + 1);
  expect(opts.transitionColorsPrimedRef.current).toBeNull();
});
