import { fireEvent, render, screen } from "@testing-library/react";
import React, { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import HomeScreenCategoryCarousel from "../components/HomeScreenCategoryCarousel";

describe("HomeScreenCategoryCarousel & ModeCard", () => {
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

  it("keeps Next after the deck and wraps from first to last mode", () => {
    const setHomeMode = vi.fn();
    render(
      <HomeScreenCategoryCarousel
        homeMode="countries"
        setHomeMode={setHomeMode}
        lang="fr"
        onStartGame={vi.fn()}
      />
    );

    const prev = screen.getByRole("button", { name: "Précédent" });
    const next = screen.getByRole("button", { name: "Suivant" });
    const stage = document.querySelector(".deck-stage");
    expect(prev.querySelector("svg").getAttribute("aria-hidden")).toBe("true");
    expect(next.querySelector("svg").getAttribute("aria-hidden")).toBe("true");
    expect(next.getAttribute("aria-description")).toBe("Capitales du Monde");
    expect(prev.compareDocumentPosition(stage) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(stage.compareDocumentPosition(next) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(prev);
    expect(setHomeMode).toHaveBeenCalledWith("flight");
  });

  it("disables navigation buttons while exiting", () => {
    render(
      <HomeScreenCategoryCarousel
        homeMode="countries"
        setHomeMode={vi.fn()}
        lang="en"
        onStartGame={vi.fn()}
        exiting
      />
    );

    expect(screen.getByRole("button", { name: "Previous" }).disabled).toBe(true);
    expect(screen.getByRole("button", { name: "Next" }).disabled).toBe(true);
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
    expect(buttons[0].style.getPropertyValue("--slot")).toBe("0");
    expect(buttons[6].style.getPropertyValue("--slot")).toBe("-1");
    expect(buttons[1].style.getPropertyValue("--slot")).toBe("1");
    expect(Array.from(buttons).filter((button) => button.tabIndex === 0)).toEqual([buttons[0]]);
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
    expect(active()).toBe("flight");
    fireEvent.click(next);
    fireEvent.click(next);
    expect(active()).toBe("capitals");
    expect(document.querySelectorAll(".ui-card--mode-deck")).toHaveLength(1);
    expect(screen.getAllByText("Jouer")).toHaveLength(1);
  });
});
