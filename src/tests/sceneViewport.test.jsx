import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { KEYBOARD_CLOSE_DELAY_MS } from "../config/gameConstants";
import { useGlobePanelShift } from "../globe/hooks/useGlobePanelShift";
import { useViewport } from "../hooks/useViewport";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function resize(width, height) {
  vi.stubGlobal("innerWidth", width);
  vi.stubGlobal("innerHeight", height);
  act(() => {
    window.dispatchEvent(new Event("resize"));
    vi.advanceTimersByTime(20);
  });
}

describe("mobile scene framing", () => {
  it("preserves the scene through incremental keyboard resizes and resets on rotation", () => {
    vi.useFakeTimers();
    vi.stubGlobal("visualViewport", null);
    resize(390, 844);
    const input = document.body.appendChild(document.createElement("input"));
    input.focus();
    const { result } = renderHook(useViewport);
    for (const height of [790, 710, 640, 570, 510, 480]) {
      resize(390, height);
      expect(result.current.viewport).toMatchObject({ height, sceneHeight: 844 });
    }
    expect(result.current.isKeyboardMode).toBe(true);
    input.remove();
    resize(390, 844);
    act(() => vi.advanceTimersByTime(KEYBOARD_CLOSE_DELAY_MS));
    expect(result.current.isKeyboardMode).toBe(false);
    resize(844, 390);
    expect(result.current.viewport).toMatchObject({ width: 844, height: 390, sceneHeight: 390 });
  });

  it("handles a visual viewport that shrinks and scrolls over a fixed layout", () => {
    vi.useFakeTimers();
    resize(390, 844);
    const vv = Object.assign(new EventTarget(), { width: 390, height: 844, offsetTop: 0 });
    vi.stubGlobal("visualViewport", vv);
    const { result } = renderHook(useViewport);
    act(() => {
      Object.assign(vv, { height: 480, offsetTop: 70 });
      vv.dispatchEvent(new Event("resize"));
      vi.advanceTimersByTime(20);
    });
    expect(result.current.isKeyboardMode).toBe(true);
    expect(result.current.viewport).toMatchObject({ height: 480, top: 70, sceneHeight: 844 });
  });

  it("restores the camera lens after repeated keyboard opens without changing orbit distance", () => {
    vi.useFakeTimers();
    const camera = { zoom: 1, updateProjectionMatrix: vi.fn() };
    const globe = { current: { camera: () => camera, pointOfView: vi.fn() } };
    const wrapper = { current: document.createElement("div") };
    const { rerender } = renderHook(
      (open) =>
        useGlobePanelShift({ x: 0, y: open ? -182 : 0, zoom: open ? 1.1 : 1 }, wrapper, globe),
      { initialProps: false }
    );
    for (const open of [true, false, true, false]) {
      rerender(open);
      act(() => vi.advanceTimersByTime(500));
      expect(camera.zoom).toBe(open ? 1.1 : 1);
      expect(wrapper.current.style.getPropertyValue("--globe-keyboard-shift")).toBe(
        open ? "-182px" : "0px"
      );
    }
    expect(globe.current.pointOfView).not.toHaveBeenCalled();
  });
});
