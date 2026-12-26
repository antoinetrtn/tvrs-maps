import { fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { describe, expect, it, vi } from "vitest";

import HomeScreen from "../components/HomeScreen";

describe("HomeScreen Action Dock", () => {
  const defaultProps = {
    onStartGame: vi.fn(),
    lang: "fr",
    setLang: vi.fn(),

    userProfile: { id: "test-user", xp: 100 },
  };

  it("renders podium widget as a real button with role button and aria-label", () => {
    render(<HomeScreen {...defaultProps} />);

    const podiumButton = screen.getByRole("button", { name: "Classement" });
    expect(podiumButton).toBeTruthy();
    expect(podiumButton.tagName).toBe("BUTTON");
    expect(podiumButton.getAttribute("type")).toBe("button");
    expect(podiumButton.getAttribute("aria-label")).toBe("Classement");
    expect(podiumButton.getAttribute("data-tooltip")).toBe("Classement");
    expect(podiumButton.getAttribute("title")).toBeNull();
  });

  it("keeps profile in the dock and exposes settings as a labelled header action", () => {
    render(<HomeScreen {...defaultProps} />);

    const profileButton = screen.getByRole("button", { name: "Profil" });
    expect(profileButton).toBeTruthy();
    expect(profileButton.tagName).toBe("BUTTON");
    expect(profileButton.getAttribute("aria-label")).toBe("Profil");
    expect(profileButton.getAttribute("data-tooltip")).toBe("Profil");
    expect(profileButton.getAttribute("title")).toBeNull();

    const settingsButton = screen.getByRole("button", { name: "Réglages" });
    expect(settingsButton).toBeTruthy();
    expect(settingsButton.tagName).toBe("BUTTON");
    expect(settingsButton.getAttribute("aria-label")).toBe("Réglages");
    expect(settingsButton.closest("header")).toBe(screen.getByRole("banner"));
    expect(settingsButton.textContent).toBe("Réglages");
    expect(settingsButton.getAttribute("title")).toBeNull();
  });

  it("renders visible dock labels in the DOM for desktop display", () => {
    const { container } = render(<HomeScreen {...defaultProps} />);

    const labels = [...container.querySelectorAll(".home-dock-label")].map((el) => el.textContent);
    expect(labels).toEqual(["Apprendre", "Classement", "Profil"]);
  });

  it.each([
    ["departments", "departments"],
    ["capitals", "capitals"],
    ["conquest", "countries"],
  ])("opens the learning map for %s from the dock", (homeMode, expected) => {
    const onStartGame = vi.fn();
    render(
      <HomeScreen
        {...defaultProps}
        homeMode={homeMode}
        onOpenConquest={vi.fn()}
        onStartGame={onStartGame}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Apprendre" }));
    expect(onStartGame).toHaveBeenCalledWith("learn", expected);
    expect(screen.queryByText("Entraîner")).toBeNull();
  });

  it("pairs each footer label with a decorative drawing", () => {
    render(<HomeScreen {...defaultProps} />);
    const menu = screen.getByRole("navigation", { name: "Accueil" });
    expect(menu.classList.contains("tvrs-bar")).toBe(true);
    expect(menu.querySelectorAll("button")).toHaveLength(3);
    for (const action of menu.querySelectorAll("button")) {
      expect(action.querySelector("svg").getAttribute("aria-hidden")).toBe("true");
      expect(action.textContent).toBe(action.getAttribute("aria-label"));
    }
  });

  it("aligns brand, title and match settings on the shared header", () => {
    render(<HomeScreen {...defaultProps} />);
    const header = screen.getByRole("banner");
    expect(header.classList.contains("maps-navbar")).toBe(true);
    const [brand, settings] = header.children;
    expect(brand.querySelector("a").href).toBe("https://tvrs.fr/");
    expect(brand.querySelector("img").getAttribute("src")).toBe("/charte/tvrs-cercle.png");
    expect(brand.querySelector("h1").textContent).toBe("Maps");
    expect(settings.getAttribute("aria-haspopup")).toBe("dialog");
    expect(header.querySelector(".match-clock")).toBeNull();
  });
});
