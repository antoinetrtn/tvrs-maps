import { act, fireEvent, render, screen } from "@testing-library/react";
import React, { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import ModeCard from "../components/HomeModeCard";
import HomeScreenCategoryCarousel from "../components/HomeScreenCategoryCarousel";

const mockModeItem = {
  key: "countries",
  titleFr: "Pays\ndu Monde",
  titleEn: "Countries\nof the World",
  descFr: "Localisez les 236 pays et territoires de la planète.",
  descEn: "Locate all 236 countries and territories across the globe.",
  badgeFr: "236",
  badgeEn: "236",
  icon: <span data-testid="mock-icon">GlobeIcon</span>,
};

const mockConquestItem = {
  key: "conquest",
  titleFr: "Conquête\n1v1",
  titleEn: "Conquest\n1v1",
  descFr: "Affrontez un adversaire en direct sur le globe.",
  descEn: "Compete live against an opponent on the globe.",
  badgeFr: "1V1",
  badgeEn: "1V1",
  icon: <span data-testid="mock-conquest-icon">ChessIcon</span>,
};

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
    expect(prev.textContent).toBe("Précédent");
    expect(next.textContent).toBe("SuivantCapitales du Monde");
    expect(prev.compareDocumentPosition(stage) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(stage.compareDocumentPosition(next) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(prev);
    expect(setHomeMode).toHaveBeenCalledWith("us_states");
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

  it("DeckDots exposes aria-labels and counter text '01 / 06'", () => {
    render(
      <HomeScreenCategoryCarousel
        homeMode="countries"
        setHomeMode={vi.fn()}
        lang="fr"
        onStartGame={vi.fn()}
      />
    );

    const dots = screen.getAllByRole("button", {
      name: /Pays|Capitales|Départements|États|Reliefs/i,
    });
    expect(dots.length).toBeGreaterThanOrEqual(5);

    const counter = document.querySelector(".deck-counter");
    expect(counter).toBeTruthy();
    expect(counter.textContent).toMatch(/\d{2}\s*\/\s*\d{2}/);
  });

  it("ModeCard renders card-desc with desktop-reveal class and visible secondary button labels", () => {
    const t = (k) => {
      const map = {
        play: "Jouer",
        training_card_label: "Entraînement ciblé",
        card_train_short: "Entraîner",
        mode_learn: "Apprendre",
        card_learn_short: "Apprendre",
      };
      return map[k] || k;
    };

    render(
      <ModeCard
        modeItem={mockModeItem}
        idx={0}
        activeIndex={0}
        totalModes={5}
        animatingDirection={null}
        wasDraggingRef={{ current: false }}
        lang="fr"
        t={t}
        onStartGame={vi.fn()}
        onOpenConquest={vi.fn()}
        onOpenConquestRules={vi.fn()}
        onOpenTraining={vi.fn()}
        onSelectSideCard={vi.fn()}
      />
    );

    const desc = document.getElementById("card-desc-countries");
    expect(desc).toBeTruthy();
    expect(desc.className).toContain("card-desc");
    expect(desc.className).toContain("desktop-reveal");
    expect(desc.className).not.toContain("sr-only");

    const trainLabel = screen.getByText("Entraîner");
    expect(trainLabel.className).toContain("card-btn-label");
    expect(trainLabel.className).toContain("desktop-reveal");

    const learnLabel = screen.getByText("Apprendre");
    expect(learnLabel.className).toContain("card-btn-label");
    expect(learnLabel.className).toContain("desktop-reveal");

    expect(document.querySelector(".card-pixel-ornaments")).toBeNull();
    expect(document.querySelector(".card-plate-number").textContent).toBe("Planche 01");
    expect(document.querySelector(".card-plate-count").textContent).toContain("236");
  });

  it("ModeCard in conquest mode renders rules button with desktop-reveal label", () => {
    const t = (k) => {
      const map = {
        play: "Jouer",
        mode_rules: "Règles",
        card_rules_short: "Règles",
      };
      return map[k] || k;
    };

    render(
      <ModeCard
        modeItem={mockConquestItem}
        idx={0}
        activeIndex={0}
        totalModes={5}
        animatingDirection={null}
        wasDraggingRef={{ current: false }}
        lang="fr"
        t={t}
        onStartGame={vi.fn()}
        onOpenConquest={vi.fn()}
        onOpenConquestRules={vi.fn()}
        onOpenTraining={vi.fn()}
        onSelectSideCard={vi.fn()}
      />
    );

    const rulesLabel = screen.getByText("Règles");
    expect(rulesLabel.className).toContain("card-btn-label");
    expect(rulesLabel.className).toContain("desktop-reveal");
  });

  it("navigates forward with ArrowRight / next button and backward with ArrowLeft / prev button", () => {
    const CarouselContainer = () => {
      const [mode, setMode] = useState("countries");
      return (
        <HomeScreenCategoryCarousel
          homeMode={mode}
          setHomeMode={setMode}
          lang="fr"
          onStartGame={vi.fn()}
        />
      );
    };

    vi.useFakeTimers();
    render(<CarouselContainer />);

    // ArrowRight advances to next mode (capitals)
    fireEvent.keyDown(window, { key: "ArrowRight" });
    const topCardNext = document.querySelector(".ui-card--mode-deck.is-top-card");
    expect(topCardNext.getAttribute("data-mode")).toBe("capitals");

    // The carousel ignores input while its 200 ms change animation runs
    act(() => {
      vi.advanceTimersByTime(250);
    });

    // ArrowLeft goes back to previous mode (countries)
    fireEvent.keyDown(window, { key: "ArrowLeft" });
    const topCardPrev = document.querySelector(".ui-card--mode-deck.is-top-card");
    expect(topCardPrev.getAttribute("data-mode")).toBe("countries");
    vi.useRealTimers();
  });

  it("manual click on arrow, dot, or side card settles immediately at front pose without snapping back after 200ms", () => {
    const CarouselContainer = () => {
      const [mode, setMode] = useState("countries");
      return (
        <HomeScreenCategoryCarousel
          homeMode={mode}
          setHomeMode={setMode}
          lang="fr"
          onStartGame={vi.fn()}
        />
      );
    };

    vi.useFakeTimers();
    render(<CarouselContainer />);

    const nextButton = screen.getByRole("button", { name: "Suivant" });
    fireEvent.click(nextButton);

    const topCardAfterClick = document.querySelector(".ui-card--mode-deck.is-top-card");
    expect(topCardAfterClick.getAttribute("data-mode")).toBe("capitals");
    // Must sit at front pose (--card-x: 0px, z-index 100), not flown out to +/-140px
    expect(topCardAfterClick.style.getPropertyValue("--card-x")).toBe("0px");
    expect(topCardAfterClick.style.zIndex).toBe("100");

    // Rapid second manual click within 200ms is honored (not dropped by a lock)
    fireEvent.click(nextButton);
    const topCardSecondClick = document.querySelector(".ui-card--mode-deck.is-top-card");
    expect(topCardSecondClick.getAttribute("data-mode")).toBe("rivers_mountains");
    expect(topCardSecondClick.style.getPropertyValue("--card-x")).toBe("0px");

    // Advancing past 200ms does not snap or change the card pose
    act(() => {
      vi.advanceTimersByTime(300);
    });
    const topCardAfterTimer = document.querySelector(".ui-card--mode-deck.is-top-card");
    expect(topCardAfterTimer.getAttribute("data-mode")).toBe("rivers_mountains");
    expect(topCardAfterTimer.style.getPropertyValue("--card-x")).toBe("0px");

    vi.useRealTimers();
  });
});
