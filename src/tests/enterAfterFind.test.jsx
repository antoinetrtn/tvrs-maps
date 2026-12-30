import { act, renderHook } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FEEDBACK_TIMING } from "../config/gameConstants";
import { useGameSession } from "../hooks/useGameSession";

const DATA = {
  France: { lat: 46, lng: 2, region: "Europe", name_fr: "France", name_en: "France" },
  Belgium: { lat: 50.6, lng: 4.6, region: "Europe", name_fr: "Belgique", name_en: "Belgium" },
};

function useHarness(overrides = {}) {
  const [selectedCountry, setSelectedCountry] = useState("France");
  const session = useGameSession({
    mode: "countries",
    allCountryKeys: Object.keys(DATA),
    totalPossible: 3,
    gameDuration: 300,
    lang: "fr",
    userProfile: { unlockedBadges: [], stats: {} },
    setUserProfile: vi.fn(),
    localRecords: {},
    session: null,
    updateGameRecord: vi.fn(),
    addAchievementToQueue: vi.fn(),
    t: (k) => k,
    selectedCountry,
    setSelectedCountry,
    activeDataMap: DATA,
    extInputRef: { current: null },
    effectiveKeyboardMode: false,
    globeFeedbackApplierRef: { current: null },
    ...overrides,
  });
  return { ...session, selectedCountry };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("Entrée juste après avoir trouvé un pays", () => {
  it("compte la réponse et sélectionne la suivante sans attendre le flash", () => {
    const { result } = renderHook(() => useHarness());

    act(() => {
      expect(result.current.specificCountryGuess("France")).toBe("SUCCESS");
    });
    expect(result.current.foundList).toEqual(["France"]);
    expect(result.current.selectedCountry).toBe("Belgium");
    expect(result.current.popupSuccess).toBe(true);
    expect(result.current.globeFeedbackRef.current.isSuccess).toBe(false);

    act(() => {
      expect(result.current.specificCountryGuess("Belgique")).toBe("SUCCESS");
    });
    expect(result.current.foundList).toEqual(["France", "Belgium"]);
    expect(result.current.selectedCountry).toBeNull();
    expect(result.current.mistakes).toBe(0);
    act(() => vi.advanceTimersByTime(FEEDBACK_TIMING.successFlashMs));
    expect(result.current.popupSuccess).toBe(false);
    expect(result.current.foundList).toEqual(["France", "Belgium"]);
  });

  it("termine la partie avec le score et la région de la dernière réponse", async () => {
    const updateGameRecord = vi.fn();
    const apply = vi.fn();
    const { result } = renderHook(() =>
      useHarness({
        totalPossible: 2,
        updateGameRecord,
        globeFeedbackApplierRef: { current: apply },
      })
    );
    act(() => result.current.specificCountryGuess("France"));
    expect(apply).toHaveBeenCalledExactlyOnceWith("France", { isSuccess: true, isError: false });
    await act(async () => {
      result.current.specificCountryGuess("Belgique");
    });
    expect(result.current.showEndScreen).toBe(true);
    expect(updateGameRecord).toHaveBeenCalledExactlyOnceWith(
      "countries",
      2,
      0,
      2,
      300,
      ["Europe"],
      false
    );
  });

  it("le flash précédent ne masque pas une erreur sur le pays suivant", () => {
    const { result } = renderHook(() => useHarness());
    act(() => result.current.specificCountryGuess("France"));
    act(() => result.current.specificCountryGuess("Zzz"));
    expect(result.current.mistakes).toBe(1);
    act(() => vi.advanceTimersByTime(FEEDBACK_TIMING.successFlashMs));
    expect(result.current.popupError).toBe(true);
    expect(result.current.foundList).toEqual(["France"]);
    expect(result.current.selectedCountry).toBe("Belgium");
  });
});
