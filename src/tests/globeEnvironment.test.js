import { act, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { getThemeColors } from "../config/designSystem";
import { DAYLIGHT } from "../config/globePalette";
import { useGlobeEnvironment } from "../globe/hooks/useGlobeEnvironment";
import { useGlobeMaterial } from "../globe/hooks/useGlobeMaterial";

afterEach(() => vi.unstubAllGlobals());

it("switches the sea and atmosphere with the system without recoloring countries", () => {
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
  const shaderTints = () => {
    const shader = {
      uniforms: {},
      vertexShader: "",
      fragmentShader: "#include <dithering_fragment>",
    };
    result.current.material.onBeforeCompile(shader);
    if (result.current.colors === base) {
      expect(result.current.material.defines.TVRS_DAYLIGHT).toBeUndefined();
      expect(shader.uniforms.uOceanRelief).toBeUndefined();
    } else {
      expect(result.current.material.defines.TVRS_DAYLIGHT).toBe(1);
      expect(shader.uniforms.uReliefMix.value).toBe(0.65);
      expect(shader.uniforms.uOceanRelief.value.isDataTexture).toBe(true);
    }
    return [
      shader.uniforms.uOceanTint.value.toArray(),
      shader.uniforms.uHorizonTint.value.toArray(),
    ];
  };

  expect(matchMedia).toHaveBeenCalledWith("(prefers-color-scheme: dark)");
  expect(result.current.colors.mapBorder).toBe(base.mapBorder);
  expect(result.current.colors.glowColorHex).toBe(DAYLIGHT.glowColorHex);
  expect(shaderTints()).toEqual([DAYLIGHT.oceanTint, DAYLIGHT.horizonTint]);
  switchTheme(true);
  expect(result.current.colors).toBe(base);
  expect(shaderTints()).toEqual([
    [0, 0, 0],
    [0, 0, 0],
  ]);
  switchTheme(false);
  expect(shaderTints()).toEqual([DAYLIGHT.oceanTint, DAYLIGHT.horizonTint]);
  unmount();
});
