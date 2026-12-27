import { act, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { getThemeColors } from "../config/designSystem";
import { DAYLIGHT } from "../config/globePalette";
import { useGlobeEnvironment } from "../globe/hooks/useGlobeEnvironment";
import { useGlobeMaterial } from "../globe/hooks/useGlobeMaterial";

afterEach(() => vi.unstubAllGlobals());

it("keeps the same blue sea and atmosphere when the UI theme changes", () => {
  const preference = new EventTarget();
  preference.matches = false;
  const matchMedia = vi.fn(() => preference);
  vi.stubGlobal("matchMedia", matchMedia);
  const base = getThemeColors();
  const { result, rerender, unmount } = renderHook(() => {
    const colors = useGlobeEnvironment(base);
    return { colors, material: useGlobeMaterial({ UI_COLORS: colors }) };
  });
  const switchTheme = (dark) => {
    preference.matches = dark;
    act(() => preference.dispatchEvent(new Event("change")));
    rerender();
  };
  const checkEnvironment = (palette) => {
    const shader = {
      uniforms: {},
      vertexShader: "",
      fragmentShader: "#include <dithering_fragment>",
    };
    result.current.material.onBeforeCompile(shader);
    expect(result.current.colors.mapBorder).toBe(base.mapBorder);
    expect(result.current.colors.glowColorHex).toBe(palette.glowColorHex);
    expect(result.current.material.defines.TVRS_OCEAN_RELIEF).toBe(1);
    expect(shader.uniforms.uReliefMix.value).toBeGreaterThan(0);
    expect(shader.uniforms.uReliefMix.value).toBe(palette.oceanRelief);
    expect(shader.uniforms.uOceanTint.value.toArray()).toEqual(palette.oceanTint);
    expect(shader.uniforms.uHorizonTint.value.toArray()).toEqual(palette.horizonTint);
    return shader.uniforms.uOceanRelief.value;
  };

  const initial = result.current.material;
  const relief = checkEnvironment(DAYLIGHT);
  expect(relief.isDataTexture).toBe(true);
  switchTheme(true);
  expect(checkEnvironment(DAYLIGHT)).toBe(relief);
  const [red, green, blue] = DAYLIGHT.oceanTint;
  expect(blue).toBeGreaterThan(Math.max(red, green));
  expect(result.current.material).toBe(initial);
  switchTheme(false);
  expect(checkEnvironment(DAYLIGHT)).toBe(relief);
  unmount();
});
