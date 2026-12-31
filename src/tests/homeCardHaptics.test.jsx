import { act, fireEvent, render } from "@testing-library/react";
import React, { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import HomeScreenCategoryCarousel from "../components/HomeScreenCategoryCarousel";
import {
  resetHapticsThrottleForTests,
  SELECTION_HAPTIC_COOLDOWN_MS,
  SELECTION_HAPTIC_TICK_MS,
  triggerSelectionHaptic,
  triggerSubtleHapticTick,
} from "../utils/haptics";

const setMatchMedia = (reduced) => {
  window.matchMedia = vi.fn().mockImplementation((q) => ({
    matches: reduced && q.includes("reduce"),
    media: q,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
  }));
};

function Deck() {
  const [mode, setMode] = useState("countries");
  return (
    <HomeScreenCategoryCarousel
      homeMode={mode}
      setHomeMode={setMode}
      lang="fr"
      onStartGame={vi.fn()}
    />
  );
}

function touchDeck() {
  const { container } = render(<Deck />);
  const rail = container.querySelector(".tvrs-reel");
  const active = () => rail.querySelector('[aria-current="true"]');
  for (const tile of rail.children) tile.getBoundingClientRect = () => ({ width: 80 });
  const point = (clientX) => ({ clientX, clientY: 210, pointerType: "touch", isPrimary: true });
  return {
    active,
    start: () => fireEvent.pointerDown(rail, point(240)),
    move: (x) => fireEvent.pointerMove(rail, point(x)),
    end: (x) => fireEvent.pointerUp(rail, point(x)),
  };
}

describe("home card change haptics", () => {
  let vibrate;
  beforeEach(() => {
    resetHapticsThrottleForTests();
    setMatchMedia(false);
    vibrate = vi.fn(() => true);
    Object.defineProperty(navigator, "vibrate", {
      value: vibrate,
      configurable: true,
      writable: true,
    });
  });
  afterEach(() => {
    delete navigator.vibrate;
    delete navigator.userActivation;
    delete HTMLInputElement.prototype.switch;
    vi.useRealTimers();
  });

  it("recovers a blocked first tick once, then commits the next swipe before re-grab", () => {
    vi.useFakeTimers();
    const activation = { hasBeenActive: false };
    Object.defineProperty(navigator, "userActivation", { value: activation, configurable: true });
    const { start, move, end, active } = touchDeck();
    const first = active();
    start();
    move(160);
    act(() => vi.advanceTimersByTime(17));
    expect(active()).toBe(first.nextElementSibling);
    expect(vibrate).not.toHaveBeenCalled();
    activation.hasBeenActive = true;
    end(160);
    expect(vibrate).toHaveBeenCalledTimes(1);
    start();
    end(320);
    start();
    expect(active()).toBe(first);
    end(240);
    act(() => vi.advanceTimersByTime(300));
    expect(vibrate).toHaveBeenCalledTimes(2);
  });

  it("toggles the native switch inside the touch event, including a flick landing", () => {
    vi.useFakeTimers();
    delete navigator.vibrate;
    Object.defineProperty(HTMLInputElement.prototype, "switch", {
      value: false,
      configurable: true,
    });
    const { start, move, end, active } = touchDeck();
    const first = active();
    start();
    move(160);
    const input = document.querySelector("input[switch]");
    expect(input.checked).toBe(true);
    expect(active()).toBe(first.nextElementSibling);
    end(160);
    start();
    end(290);
    expect(active()).toBe(first);
    expect(input.checked).toBe(false);
    act(() => vi.advanceTimersByTime(300));
    expect(input.checked).toBe(false);
    expect(document.activeElement).not.toBe(input);
  });

  it("vibrates 10ms with an explicit navigator", () => {
    const nav = { vibrate: vi.fn(() => true) };
    expect(triggerSelectionHaptic(nav, 1000)).toBe(true);
    expect(nav.vibrate).toHaveBeenCalledWith(SELECTION_HAPTIC_TICK_MS);
  });

  it("shortens closely spaced detents and restores the normal pulse after a pause", () => {
    const nav = { vibrate: vi.fn(() => true) };
    for (const time of [1000, 1016, 1120]) triggerSelectionHaptic(nav, time, true);
    expect(nav.vibrate.mock.calls).toEqual([[10], [6], [10]]);
  });

  it("throttles rapid card changes", () => {
    const nav = { vibrate: vi.fn(() => true) };
    triggerSelectionHaptic(nav, 1000);
    expect(triggerSelectionHaptic(nav, 1000 + SELECTION_HAPTIC_COOLDOWN_MS - 1)).toBe(false);
    expect(nav.vibrate).toHaveBeenCalledTimes(1);
  });

  it("regression: a deck-arrow button tick does not swallow the card-change tick", () => {
    // IconButton fires a 1ms tick on click, then the card-change effect runs ~16ms later.
    triggerSubtleHapticTick();
    expect(triggerSelectionHaptic()).toBe(true);
    expect(vibrate.mock.calls).toEqual([[1], [SELECTION_HAPTIC_TICK_MS]]);
  });

  it("no-ops without throwing when vibrate is unsupported", () => {
    expect(() => triggerSelectionHaptic({}, 5000)).not.toThrow();
  });

  it("respects prefers-reduced-motion", () => {
    setMatchMedia(true);
    const nav = { vibrate: vi.fn(() => true) };
    expect(triggerSelectionHaptic(nav, 9000)).toBe(false);
    expect(nav.vibrate).not.toHaveBeenCalled();
  });

  it("ticks once per card change in the carousel, not on mount", () => {
    const props = { setHomeMode: vi.fn(), lang: "fr", onStartGame: vi.fn() };
    const { rerender } = render(<HomeScreenCategoryCarousel {...props} homeMode="countries" />);
    expect(vibrate).not.toHaveBeenCalled();
    rerender(<HomeScreenCategoryCarousel {...props} homeMode="capitals" />);
    expect(vibrate).toHaveBeenCalledTimes(1);
    expect(vibrate).toHaveBeenCalledWith(SELECTION_HAPTIC_TICK_MS);
    console.log("[haptics-proof] vibrate calls:", JSON.stringify(vibrate.mock.calls));
  });
});
