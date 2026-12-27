import { fireEvent, render, screen, within } from "@testing-library/react";
import React from "react";
import { describe, expect, it, vi } from "vitest";

import HomeScreen from "../components/HomeScreen";
import SettingsPanel from "../components/SettingsPanel";
import base from "../index.css?raw";

describe("Charte Atelier", () => {
  it("keeps TVRS tokens and the system theme owned by the shared sheet", () => {
    expect(base).not.toMatch(/--tvrs-[\w-]+\s*:|color-scheme\s*:/);
  });

  it("uses the shared frame around the globe", () => {
    render(<HomeScreen lang="fr" homeMode="countries" onStartGame={vi.fn()} />);
    const header = screen.getByRole("banner");
    expect(header.classList.contains("tvrs-header")).toBe(true);
    expect(within(header).getByRole("heading").textContent).toBe("Maps");
    expect(header.querySelector(".match-clock, .home-lives, .home-rules")).toBeNull();
    const settings = within(header).getByRole("button", { name: "Réglages" });
    expect(settings.getAttribute("aria-haspopup")).toBe("dialog");
    expect(settings.getAttribute("aria-expanded")).toBe("false");
    expect(document.querySelectorAll(".home-bottom-right button")).toHaveLength(3);
    const play = screen.getByRole("button", { name: "Jouer" });
    expect(play.matches(".ui-btn--cta.tvrs-inverse")).toBe(true);
    expect(document.querySelector("[data-tvrs-sticker]")).toBeNull();
    expect(header.querySelector("a").href).toBe("https://tvrs.fr/");
    expect(
      screen.getByRole("navigation", { name: "Accueil" }).matches(".tvrs-footer.tvrs-tools")
    ).toBe(true);
  });

  it("keeps language controls and the close action in the Atelier dialog", () => {
    const onClose = vi.fn();
    render(<SettingsPanel open lang="fr" onClose={onClose} gameDuration={300} />);
    const dialog = screen.getByRole("dialog", { name: "Réglages" });
    expect(dialog.matches(".tvrs-dialog.tvrs-panel")).toBe(true);
    const close = within(dialog).getByRole("button", { name: "Fermer" });
    expect(close.matches(".tvrs-panel-head .ui-icon-btn--panel-close")).toBe(true);
    expect(close.querySelector("svg")).toBeTruthy();
    fireEvent.click(close);
    expect(onClose).toHaveBeenCalledOnce();
    expect(
      dialog.querySelector('.tvrs-options [role="radio"][aria-checked=true]').textContent
    ).toBe("Français");
  });
});
