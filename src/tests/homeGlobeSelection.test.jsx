import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { useGlobeSelectionTransition } from "../globe/hooks/useGlobeSelectionTransition";
import { useGameSessionProps } from "../hooks/useGameSessionProps";

const WORLD_MAP = {
  France: { lat: 46.2, lng: 2.2 },
  Spain: { lat: 40.4, lng: -3.7 },
};

const DEPT_MAP = {
  "01": { lat: 46.1, lng: 5.3 },
  75: { lat: 48.8, lng: 2.3 },
};

describe("home globe selection", () => {
  it("only sends game targets to the globe in play, including on return to home", () => {
    const { result, rerender } = renderHook(
      (currentScreen) =>
        useGameSessionProps({
          currentScreen,
          homeMode: "countries",
          mode: "countries",
          selectedCountry: "Spain",
          foundList: [],
          lastScores: {},
          localRecords: {},
        }).globeProps,
      { initialProps: "home" }
    );
    expect(result.current.selectedCountry).toBeNull();
    rerender("game");
    expect(result.current.selectedCountry).toBe("Spain");
    rerender("home");
    expect(result.current.selectedCountry).toBeNull();
  });

  it("never flashes a departing game target on the home globe", () => {
    const { result, rerender } = renderHook(
      (home) => useGlobeSelectionTransition(home ? null : "France", "countries", WORLD_MAP, home),
      { initialProps: false }
    );
    rerender(true);
    expect(result.current.state.transitioningPreviousCountryState).toBeNull();
    expect(result.current.refs.transitioningPreviousCountryRef.current).toBeNull();
  });

  it("clears stale transitioningPreviousCountryState if gameDataMap changes on a subsequent render", () => {
    const { result, rerender } = renderHook(
      ({ selectedCountry, mode, map }) => useGlobeSelectionTransition(selectedCountry, mode, map),
      {
        initialProps: {
          selectedCountry: "France",
          mode: "countries",
          map: WORLD_MAP,
        },
      }
    );

    // Deselect France while still on WORLD_MAP -> France becomes transitioningPreviousCountryState
    rerender({
      selectedCountry: "Spain",
      mode: "countries",
      map: WORLD_MAP,
    });
    expect(result.current.state.transitioningPreviousCountryState).toBe("France");

    // Layer switches to DEPT_MAP without selectedCountry changing yet -> stale France is cleared
    rerender({
      selectedCountry: "Spain",
      mode: "departments",
      map: DEPT_MAP,
    });
    expect(result.current.state.transitioningPreviousCountryState).toBeNull();
    expect(result.current.refs.transitioningPreviousCountryRef.current).toBeNull();
  });
});
