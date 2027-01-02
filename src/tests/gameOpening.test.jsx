import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import App from "../App";
import { CONQUEST_FOCUS_HOLD_MS } from "../multiplayer/conquestFocus";
import { useConquestLayer } from "../multiplayer/useConquestLayer";
import { useConquestMatch } from "../multiplayer/useConquestMatch";
import { getTrainableKeys } from "../utils/trainingPool";
import { dockViewport } from "./dockViewport";

vi.mock("../hooks/useGeoResource", () => ({
  useGeoResource: () => ({ status: "ready", data: [] }),
}));
vi.mock("../hooks/useUserProfile", () => ({
  useUserProfile: () => ({ userProfile: {}, localRecords: {}, lastScores: {} }),
}));
vi.mock("../multiplayer/conquestConfig", () => ({
  isConquestEnabled: () => true,
  readConquestPreview: () => "",
}));
vi.mock("../multiplayer/useConquestMatch", () => ({
  hasStoredConquestMatch: () => false,
  useConquestMatch: vi.fn(() => ({})),
}));
vi.mock("../globe/GlobeMapHost.jsx", () => ({
  default: ({ selectedCountry }) => <output data-testid="target">{selectedCountry}</output>,
}));

afterEach(() => {
  vi.useRealTimers();
  localStorage.clear();
  delete window.__TVRS_START_GAME__;
});

describe("game opening", () => {
  dockViewport(true);

  it("uses the keyboard to pick a game directly from the desktop dock", () => {
    localStorage.setItem("tvrs-guest-mode", "true");
    render(<App />);
    const solo = screen.getByRole("button", { name: "Solo" });
    expect(solo.closest(".tvrs-dock")).toBeTruthy();
    expect(solo.closest(".tvrs-picker")).toBeTruthy();
    expect(solo.querySelector("span")?.textContent).toBe("Solo");
    solo.focus();
    fireEvent.keyDown(solo, { key: "ArrowDown" });
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Multi" }));
    expect(screen.getByRole("button", { name: "Jouer à plusieurs" })).toBeTruthy();
  });
  it("uses the chosen layer when Play is pressed before the carousel settles", () => {
    vi.useFakeTimers();
    localStorage.setItem("tvrs-guest-mode", "true");
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "France" }));
    fireEvent.click(screen.getByRole("button", { name: "Jouer en France" }));
    expect(getTrainableKeys("departments")).toContain(screen.getByTestId("target").textContent);
  });

  it("opens a match once, releases focus and never claims the starting country", () => {
    vi.useFakeTimers();
    const claim = vi.fn();
    const match = { id: "a", status: "lobby" };
    useConquestMatch.mockReturnValue({ match, claim });
    const { result, rerender } = renderHook(
      () =>
        useConquestLayer({
          currentScreen: "conquest",
          sessionView: { globeProps: {} },
        }).sessionView.globeProps
    );
    expect(result.current.selectedCountry).toBeNull();
    match.status = "live";
    rerender();
    expect(getTrainableKeys("countries")).toContain(result.current.selectedCountry);
    expect(result.current.matchOpening).toBe(true);
    act(() => vi.advanceTimersByTime(CONQUEST_FOCUS_HOLD_MS));
    rerender();
    expect(result.current.selectedCountry).toBeNull();
    expect(claim).not.toHaveBeenCalled();
  });
});
