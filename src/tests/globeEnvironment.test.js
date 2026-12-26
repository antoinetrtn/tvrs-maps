import { act, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { getThemeColors } from "../config/designSystem";
import { DAYLIGHT, NIGHT } from "../config/globePalette";
import { nightInk } from "../config/graphiteNight";
import { useGlobeEnvironment } from "../globe/hooks/useGlobeEnvironment";
import { useGlobeMaterial } from "../globe/hooks/useGlobeMaterial";

afterEach(() => vi.unstubAllGlobals());

it("switches ocean, atmosphere and city lights without changing game state", () => {
  const preference = new EventTarget();
  preference.matches = false;
  const matchMedia = vi.fn(() => preference);
  vi.stubGlobal("matchMedia", matchMedia);
  const base = getThemeColors();
  const { result, unmount } = renderHook(() => {
    const colors = useGlobeEnvironment(base);
    return { colors, material: useGlobeMaterial({ UI_COLORS: colors }) };
  });
  const switchTheme = (dark) => {
    preference.matches = dark;
    act(() => preference.dispatchEvent(new Event("change")));
  };
  const checkEnvironment = (palette) => {
    const shader = {
      uniforms: {},
      vertexShader: "",
      fragmentShader: "#include <dithering_fragment>",
    };
    result.current.material.onBeforeCompile(shader);
    expect(nightInk.value).toBe(Number(palette === NIGHT));
    expect(result.current.colors.mapBorder).toBe(base.mapBorder);
    expect(result.current.colors.glowColorHex).toBe(palette.glowColorHex);
    expect(result.current.material.defines.TVRS_OCEAN_RELIEF).toBe(1);
    expect(shader.uniforms.uReliefMix.value).toBeGreaterThan(0);
    expect(shader.uniforms.uReliefMix.value).toBe(palette.oceanRelief);
    expect(shader.uniforms.uOceanTint.value.toArray()).toEqual(palette.oceanTint);
    expect(shader.uniforms.uHorizonTint.value.toArray()).toEqual(palette.horizonTint);
    return shader.uniforms.uOceanRelief.value;
  };

  expect(matchMedia).toHaveBeenCalledWith("(prefers-color-scheme: dark)");
  const relief = checkEnvironment(DAYLIGHT);
  expect(relief.isDataTexture).toBe(true);
  switchTheme(true);
  expect(checkEnvironment(NIGHT)).toBe(relief);
  const [red, green, blue] = NIGHT.oceanTint;
  expect(blue).toBeGreaterThan(Math.max(red, green));
  expect(blue).toBeLessThan(DAYLIGHT.oceanTint[2]);
  switchTheme(false);
  expect(checkEnvironment(DAYLIGHT)).toBe(relief);
  unmount();
});
