import { act, fireEvent, render, screen, within } from "@testing-library/react";
import React, { useRef } from "react";
import { describe, expect, it, vi } from "vitest";

import GameHUD from "../components/GameHUD";
import HomeScreen from "../components/HomeScreen";
import { HARDCORE_LIVES } from "../config/gameConstants";
import { useTranslation } from "../config/i18n";
import { useGameSessionProps } from "../hooks/useGameSessionProps";
import { dockViewport } from "./dockViewport";

function Round({ lang = "fr", ...overrides }) {
  const { hudProps } = useGameSessionProps({
    currentScreen: "game",
    mode: "countries",
    lang,
    t: useTranslation(lang),
    selectedCountry: "Portugal",
    extInputRef: useRef(null),
    showLearnPanel: false,
    score: 12,
    totalPossible: 236,
    foundList: [],
    activeDataMap: {},
    localRecords: {},
    lastScores: {},
    timeLeft: 91,
    viewport: { width: 375, height: 722, top: 0 },
    isHardcoreRun: true,
    livesLeft: 3,
    ...overrides,
  });
  return <GameHUD {...hudProps} />;
}

describe("Maps match controls on mobile", () => {
  dockViewport(false);
  it("groups round controls above the globe and reserves the footer for answers", () => {
    const setShowInfoModal = vi.fn();
    const goHome = vi.fn();
    render(<Round setShowInfoModal={setShowInfoModal} goHome={goHome} />);
    const head = within(screen.getByRole("banner"));
    expect(head.getByRole("heading").textContent).toBe("Pays");
    const lives = head.getByRole("img", { name: /Vies restantes/ });
    expect(lives.querySelectorAll("svg")).toHaveLength(1);
    expect(lives.textContent).toBe("3");
    expect(lives.getAttribute("aria-label")).toContain(`3/${HARDCORE_LIVES}`);
    const score = head.getByRole("button", { name: /Progression/ });
    expect(score.textContent).toContain("12/236");
    fireEvent.click(score);
    expect(setShowInfoModal).toHaveBeenCalledWith(true);
    fireEvent.click(head.getByRole("button", { name: /Retour/ }));
    expect(goHome).toHaveBeenCalledOnce();
    expect(head.getByRole("timer").textContent).toBe("1:31");
    expect(head.getByRole("button", { name: "Lancer le chrono" })).toBeTruthy();
    const answers = within(screen.getByRole("navigation"));
    expect(answers.queryByRole("timer")).toBeNull();
    expect(answers.getByRole("combobox")).toBeTruthy();
    expect(answers.getAllByRole("button")).toHaveLength(2);
  });
  it("deals a temporary penalty on each lost life without stealing focus", () => {
    vi.useFakeTimers();
    try {
      const view = render(<Round livesLeft={3} isPlaying />);
      const field = screen.getByRole("combobox");
      const penalty = () => document.querySelector(".ui-card--penalty");
      act(() => field.focus());
      expect(penalty()).toBeNull();
      view.rerender(<Round livesLeft={2} isPlaying />);
      const first = penalty();
      const frame = first.parentElement;
      expect(frame.style.height).toBe("722px");
      expect(screen.getByRole("img", { name: /Vies restantes/ }).dataset.impact).toBe("true");
      view.rerender(
        <Round livesLeft={2} isPlaying viewport={{ top: 40, left: 3, width: 370, height: 320 }} />
      );
      expect(penalty()).toBe(first);
      expect(frame.style.height).toBe("320px");
      expect(frame.style.top).toBe("40px");
      expect(frame.style.left).toBe("3px");
      expect(first.querySelector(".penalty-back").getAttribute("aria-hidden")).toBe("true");
      expect(first.querySelector(".penalty-front")).toBeTruthy();
      expect(first.textContent).toContain("−1");
      act(() => vi.advanceTimersByTime(600));
      view.rerender(<Round livesLeft={1} isPlaying />);
      expect(penalty()).not.toBe(first);
      act(() => vi.advanceTimersByTime(600));
      expect(penalty()).toBeTruthy();
      expect(document.activeElement).toBe(field);
      act(() => vi.advanceTimersByTime(800));
      expect(penalty()).toBeNull();
      view.rerender(<Round livesLeft={3} />);
      expect(penalty()).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
  it("keeps a single live count next to the timer and play or stop last", () => {
    const view = render(<Round livesLeft={HARDCORE_LIVES} />);
    const head = within(screen.getByRole("banner"));
    for (const n of [HARDCORE_LIVES, 1, 0]) {
      view.rerender(<Round livesLeft={n} isPlaying={n !== HARDCORE_LIVES} />);
      const counter = head.getByRole("img", { name: /Vies restantes/ });
      expect(counter.textContent).toBe(String(n));
      expect(counter.querySelectorAll("svg")).toHaveLength(1);
      expect(counter.nextElementSibling).toBe(head.getByRole("timer"));
      const stats = counter.parentElement;
      expect(stats.firstElementChild).toBe(head.getByRole("button", { name: /Progression/ }));
      const action = stats.nextElementSibling;
      expect(action.hasAttribute("data-tvrs-sticker")).toBe(false);
      expect(action.dataset.running).toBe(String(n !== HARDCORE_LIVES));
      expect(head.getAllByRole("button").at(-1)).toBe(action);
    }
  });
  it("starts on the current target, and keeps next, previous and stop distinct", () => {
    const navigateFocus = vi.fn(),
      setIsPlaying = vi.fn(),
      handleCustomConfirm = vi.fn(),
      stopGame = vi.fn();
    const props = {
      navigateFocus,
      setIsPlaying,
      handleCustomConfirm,
      stopGame,
      lang: "en",
      mode: "capitals",
      isHardcoreRun: false,
    };
    const view = render(<Round {...props} />);
    expect(screen.getByRole("heading").textContent).toBe("Capitals");
    expect(screen.queryByRole("img", { name: /Lives/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Start timer" }));
    expect(setIsPlaying).toHaveBeenCalledWith(true);
    expect(navigateFocus).not.toHaveBeenCalled();
    view.rerender(<Round {...props} isPlaying timeLeft={23} />);
    expect(screen.getByRole("timer").dataset.urgent).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(screen.getByRole("button", { name: "Previous" }));
    expect(navigateFocus.mock.calls).toEqual([["next"], ["prev"]]);
    fireEvent.click(screen.getByRole("button", { name: "Stop" }));
    expect(handleCustomConfirm).toHaveBeenCalledWith(expect.any(String), stopGame);
  });
  it("keeps learning untimed with a table shortcut", () => {
    const setShowLearnPanel = vi.fn();
    render(<Round mode="learn" isHardcoreRun={false} setShowLearnPanel={setShowLearnPanel} />);
    expect(screen.queryByRole("timer")).toBeNull();
    expect(screen.queryByText("Lancer le chrono")).toBeNull();
    expect(screen.queryByRole("combobox")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Tableau des données", expanded: false }));
    expect(setShowLearnPanel).toHaveBeenCalledOnce();
  });
  it("keeps the home header free of match counters across modes", () => {
    const home = (mode) => (
      <HomeScreen
        lang="fr"
        homeMode={mode}
        gameDuration={360}
        onOpenConquest={vi.fn()}
        onStartGame={vi.fn()}
      />
    );
    const view = render(home("countries"));
    const header = screen.getByRole("banner");
    for (const mode of ["countries", "flight", "conquest"]) {
      view.rerender(home(mode));
      expect(within(header).getByRole("heading", { name: "Maps" })).toBeTruthy();
      expect(within(header).getByRole("button", { name: "Réglages" })).toBeTruthy();
      expect(header.textContent).not.toMatch(/6:00|1:00|1v1|Vies restantes/);
    }
  });
});

describe("Maps match controls on desktop", () => {
  dockViewport(true);

  it("uses the dock for navigation and preserves focus on the answer", () => {
    const navigateFocus = vi.fn();
    const setIsPlaying = vi.fn();
    const goHome = vi.fn();
    const view = render(
      <Round viewport={{ width: 1366, height: 768 }} {...{ navigateFocus, setIsPlaying, goHome }} />
    );
    const dock = within(screen.getByRole("navigation", { name: "Maps" }));
    const input = screen.getByRole("combobox");
    act(() => input.focus());
    const next = dock.getByRole("button", { name: "Suivant" });
    expect(fireEvent.mouseDown(next)).toBe(false);
    fireEvent.click(next);
    expect(navigateFocus).toHaveBeenCalledWith("next");
    expect(document.activeElement).toBe(input);
    fireEvent.click(dock.getByRole("button", { name: "Lancer le chrono" }));
    expect(setIsPlaying).toHaveBeenCalledWith(true);
    const immersive = dock.getByRole("button", { name: "Mode immersif", pressed: false });
    fireEvent.click(immersive);
    expect(dock.queryByRole("button", { name: "Suivant" })).toBeNull();
    fireEvent.click(immersive);
    fireEvent.click(dock.getByRole("button", { name: /Retour/ }));
    expect(goHome).toHaveBeenCalledOnce();
    expect(within(screen.getByRole("banner")).getByRole("timer").textContent).toBe("1:31");
    view.unmount();
    expect(document.querySelector(".tvrs-apps, .tvrs-dock-tip")).toBeNull();
  });
});
