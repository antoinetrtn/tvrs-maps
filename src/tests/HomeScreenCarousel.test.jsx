import { fireEvent, render, screen } from "@testing-library/react";
import React, { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import HomeScreenCategoryCarousel from "../components/HomeScreenCategoryCarousel";
import { modes } from "../maps/modes";
import { modeList } from "../maps/round";

describe("HomeScreenCategoryCarousel & ModeCard", () => {
  it("keeps the live mode picker and its illustrated action in the same launch grid", () => {
    const start = vi.fn();
    render(
      <HomeScreenCategoryCarousel
        homeMode="solo"
        items={modeList(modes, "fr", false)}
        setHomeMode={vi.fn()}
        lang="fr"
        onStartGame={start}
      />
    );
    const play = screen.getByRole("button", { name: "Jouer en solo" });
    expect(play.matches(".tvrs-launch > .tvrs-picker + button.tvrs-inverse")).toBe(true);
    expect(play.querySelector("svg").getAttribute("aria-hidden")).toBe("true");
    fireEvent.click(play);
    expect(start).toHaveBeenCalledWith("solo");
  });

  it("DeckArrow is a real button with accessible label and calls handler", () => {
    const setHomeMode = vi.fn();
    render(
      <HomeScreenCategoryCarousel
        homeMode="countries"
        setHomeMode={setHomeMode}
        lang="fr"
        onStartGame={vi.fn()}
      />
    );

    const prevButton = screen.getByRole("button", { name: "Précédent" });
    const nextButton = screen.getByRole("button", { name: "Suivant" });

    const bar = prevButton.closest(".tvrs-launch");
    const picker = prevButton.closest(".tvrs-picker");
    expect(picker.querySelectorAll(".tvrs-arrow")).toHaveLength(2);
    expect(picker.querySelectorAll('.tvrs-reel [aria-current="true"]')).toHaveLength(1);
    expect(picker.parentElement).toBe(bar);
    expect(bar.querySelectorAll(":scope > button.tvrs-inverse")).toHaveLength(1);
    expect(prevButton.tagName).toBe("BUTTON");
    expect(prevButton.getAttribute("type")).toBe("button");
    expect(prevButton.className).toContain("ui-icon-btn--ghost");
    expect(nextButton.tagName).toBe("BUTTON");
    expect(nextButton.getAttribute("type")).toBe("button");
    expect(nextButton.className).toContain("ui-icon-btn--ghost");

    fireEvent.click(nextButton);
    expect(setHomeMode).toHaveBeenCalled();
  });

  it("DeckArrow blurs on pointer click but retains focus on keyboard trigger", () => {
    const setHomeMode = vi.fn();
    render(
      <HomeScreenCategoryCarousel
        homeMode="countries"
        setHomeMode={setHomeMode}
        lang="fr"
        onStartGame={vi.fn()}
      />
    );

    const nextButton = screen.getByRole("button", { name: "Suivant" });
    const blurSpy = vi.spyOn(nextButton, "blur");

    // Pointer click (detail > 0)
    fireEvent.click(nextButton, { detail: 1 });
    expect(blurSpy).toHaveBeenCalledTimes(1);

    // Keyboard trigger (detail === 0)
    fireEvent.click(nextButton, { detail: 0 });
    expect(blurSpy).toHaveBeenCalledTimes(1);
  });

  it("exposes all illustrated modes and selects one directly", () => {
    const setHomeMode = vi.fn();
    render(
      <HomeScreenCategoryCarousel
        lang="fr"
        homeMode="countries"
        onStartGame={vi.fn()}
        setHomeMode={setHomeMode}
        onOpenConquest={vi.fn()}
      />
    );
    const buttons = document.querySelectorAll(".deck-dot");
    expect(buttons).toHaveLength(7);
    expect(buttons[1].style.getPropertyValue("--slot")).toBe("0");
    expect(buttons[0].style.getPropertyValue("--slot")).toBe("-1");
    expect(buttons[2].style.getPropertyValue("--slot")).toBe("1");
    expect(Array.from(buttons).filter((button) => button.tabIndex === 0)).toEqual([buttons[1]]);
    expect(screen.getByRole("button", { name: "À vol d’oiseau · 60 s" })).toBeTruthy();
    expect(document.querySelector("[aria-current=true]").title).toBe("Pays du Monde");
    fireEvent.click(screen.getByRole("button", { name: "Conquête 1v1" }));
    expect(setHomeMode).toHaveBeenCalledWith("conquest");
  });

  it("only offers play and the description on the active card", () => {
    const onStartGame = vi.fn();
    render(
      <HomeScreenCategoryCarousel
        lang="fr"
        homeMode="countries"
        setHomeMode={vi.fn()}
        onStartGame={onStartGame}
      />
    );
    const actions = screen.getByRole("navigation", { name: "Pays du Monde" });
    expect(document.getElementById(actions.getAttribute("aria-describedby")).textContent).toContain(
      "pays"
    );
    const play = screen.getByRole("button", { name: "Jouer" });
    expect(play.classList.contains("tvrs-inverse")).toBe(true);
    expect(play.querySelector("svg").getAttribute("aria-hidden")).toBe("true");
    fireEvent.click(play);
    expect(onStartGame).toHaveBeenCalledWith("countries");
    expect(screen.queryByText("Entraîner")).toBeNull();
    expect(screen.queryByText("Apprendre")).toBeNull();
  });

  it("launches the duel directly for Conquest", () => {
    const onOpenConquest = vi.fn();
    render(
      <HomeScreenCategoryCarousel
        homeMode="conquest"
        lang="fr"
        setHomeMode={vi.fn()}
        onOpenConquest={onOpenConquest}
      />
    );
    const play = screen.getByRole("button", { name: "Jouer" });
    expect(play.classList.contains("tvrs-inverse")).toBe(true);
    expect(play.querySelector("svg").getAttribute("aria-hidden")).toBe("true");
    fireEvent.click(play);
    expect(onOpenConquest).toHaveBeenCalledOnce();
    expect(screen.queryByText("Entraîner")).toBeNull();
    expect(screen.queryByText("Apprendre")).toBeNull();
  });

  it("responds immediately to repeated arrows, wraps and keeps only one mode mounted", () => {
    function Home() {
      const [mode, setMode] = useState("countries");
      return (
        <HomeScreenCategoryCarousel
          homeMode={mode}
          lang="fr"
          setHomeMode={setMode}
          onStartGame={vi.fn()}
        />
      );
    }
    render(<Home />);
    const next = screen.getByRole("button", { name: "Suivant" });
    const active = () => document.querySelector(".is-top-card").dataset.mode;
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(active()).toBe("capitals");
    fireEvent.keyDown(window, { key: "ArrowLeft" });
    expect(active()).toBe("countries");
    fireEvent.click(screen.getByRole("button", { name: "Précédent" }));
    expect(active()).toBe("rivers_mountains");
    fireEvent.click(next);
    fireEvent.click(next);
    expect(active()).toBe("capitals");
    expect(document.querySelectorAll(".ui-card--mode-deck")).toHaveLength(1);
    expect(screen.getAllByText("Jouer")).toHaveLength(1);
  });
});
