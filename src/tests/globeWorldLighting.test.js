import { cleanup, renderHook } from "@testing-library/react";
import { Color, Group, LineBasicMaterial, LineSegments, PerspectiveCamera, Scene } from "three";
import { afterEach, expect, it, vi } from "vitest";

import { PRINT_INKS } from "../config/designSystem";
import { PERFORMANCE } from "../config/gameConstants";
import { useGlobeLighting } from "../globe/hooks/useGlobeLighting";

afterEach(cleanup);

function setup(isMobile = false) {
  const scene = new Scene();
  const camera = new PerspectiveCamera();
  const options = {
    globeEl: { current: { scene: () => scene, camera: () => camera } },
    globeLightingEnabled: true,
    perfProfile: { isMobile },
    safeColor: () => 0xffffff,
    UI_COLORS: {
      glowColorHex: 0xabcdef,
      glowPower: 1.75,
      glowCoef: 0.22,
      graticule: PRINT_INKS.ink,
      graticuleOpacity: 0.35,
    },
  };
  return { scene, camera, options };
}

it.each([true, false])(
  "creates one lighting rig at the chosen detail level, mobile %s",
  (isMobile) => {
    const { scene, camera, options } = setup(isMobile);
    const { result, unmount } = renderHook(() => useGlobeLighting(options));
    const rig = result.current.globeLightingRef.current;
    expect(rig.group.parent).toBe(scene);
    expect(rig.keyLight.parent).toBe(camera);
    expect(rig.rimLight.visible).toBe(false);
    expect(rig.keyLight.intensity).toBeCloseTo(
      0.28 * (isMobile ? PERFORMANCE.mobileLightScale : 1)
    );
    const { geometry, material } = rig.innerGlow;
    expect(geometry.parameters.widthSegments).toBe(
      isMobile ? PERFORMANCE.innerGlowSegments.mobile : PERFORMANCE.innerGlowSegments.desktop
    );
    expect(material.uniforms.glowColor.value.getHex()).toBe(0xabcdef);
    expect(material.uniforms.power.value).toBe(1.75);
    expect(material.uniforms.coef.value).toBe(0.22);
    expect(result.current.updateGlobeLighting()).toBe(true);
    expect(result.current.globeLightingRef.current).toBe(rig);
    const released = vi.fn();
    geometry.addEventListener("dispose", released);
    material.addEventListener("dispose", released);
    unmount();
    expect(released).toHaveBeenCalledTimes(2);
    expect(camera.children).toHaveLength(0);
    expect(rig.group.parent).toBeNull();
  }
);

it("waits for the renderer and removes lights when lighting is disabled", () => {
  const { camera, options, scene } = setup();
  const globe = options.globeEl.current;
  options.globeEl.current = null;
  const { result, rerender } = renderHook((props) => useGlobeLighting(props), {
    initialProps: options,
  });
  expect(result.current.updateGlobeLighting()).toBe(false);
  options.globeEl.current = { scene: () => scene };
  expect(result.current.updateGlobeLighting()).toBe(false);
  options.globeEl.current = globe;
  expect(result.current.updateGlobeLighting()).toBe(true);
  expect(camera.children.length).toBeGreaterThan(0);
  rerender({ ...options, globeLightingEnabled: false });
  expect(camera.children).toHaveLength(0);
  expect(result.current.globeLightingRef.current).toBeNull();
});

it("styles the grid without restyling national borders or opaque lines", () => {
  const { scene, options } = setup();
  const borders = new Group();
  borders.__globeObjType = "polygon";
  scene.add(borders);
  const addLine = (parent, transparent = true) => {
    const line = new LineSegments(undefined, new LineBasicMaterial({ transparent }));
    parent.add(line);
    return line.material;
  };
  const grid = addLine(scene);
  const national = addLine(borders);
  const border = addLine(scene);
  border.userData.hasBorderDither = true;
  const opaque = addLine(scene, false);
  const { result } = renderHook(() => useGlobeLighting(options));
  result.current.styleGlobeGraticules();
  expect(grid.opacity).toBeCloseTo(0.35);
  expect(grid.depthWrite).toBe(false);
  expect(grid.color.equals(new Color(options.UI_COLORS.graticule))).toBe(true);
  for (const other of [national, border, opaque]) {
    expect(other.opacity).toBe(1);
    expect(other.depthWrite).toBe(true);
  }
  grid.opacity = 0;
  result.current.styleGlobeGraticules();
  expect(grid.opacity).toBeCloseTo(0.35);
});
