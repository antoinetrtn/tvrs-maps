import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import FlightScreen from "../flight/FlightScreen";

vi.mock("../flight/blueGlobe", () => ({
  createBlueGlobe: () => ({ resize: vi.fn(), draw: vi.fn() }),
}));

describe("Flight screen", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        disconnect() {}
      }
    );
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });
  it("reveals a shared flight as soon as its own globe is drawn", () => {
    const cover = document.createElement("div");
    cover.className = "globe-start";
    cover.dataset.ready = "false";
    document.body.append(cover);
    try {
      render(<FlightScreen initial={{ seed: 2, rival: 1 }} lang="fr" onExit={vi.fn()} />);
      expect(cover.dataset.ready).toBe("true");
    } finally {
      cover.remove();
    }
  });

  it.each([
    ["fr", "Démarrer", "Lisbonne", "Passer", "La Havane"],
    ["en", "Start", "Lisbon", "Skip", "Havana"],
  ])("shows just the city with no positioning aids in %s", (lang, start, city, skip, next) => {
    const exit = vi.fn();
    const { container } = render(
      <FlightScreen initial={{ seed: 2, rival: 1 }} lang={lang} onExit={exit} />
    );
    fireEvent.click(screen.getByText(new RegExp(start)));
    expect(screen.getByRole("heading").textContent).toBe(city);
    expect(container.textContent).not.toMatch(/Portugal|Indice|Hint|km|distance/i);
    fireEvent.click(screen.getByRole("button", { name: skip }));
    expect(screen.getByRole("heading").textContent).toBe(next);
    expect(container.textContent).not.toMatch(/Cuba|Indice|Hint|km|distance/i);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(exit).toHaveBeenCalledOnce();
  });
});
