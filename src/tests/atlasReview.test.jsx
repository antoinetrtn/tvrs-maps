import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import ResultAtlas from "../components/atlas/ResultAtlas";
import { cancelGlobePovTween } from "../globe/render/globeAltitude";

const data = {
  France: { region: "Europe", capital: "Paris", lng: 2, lat: 46 },
  Italie: { region: "Europe", capital: "Rome", lng: 12, lat: 42 },
  Japon: { region: "Asia", capital: "Tokyo", lng: 139, lat: 36 },
};
const countriesData = Object.entries(data).map(([ADMIN, { lng: x, lat: y }]) => ({
  properties: { ADMIN },
  geometry: {
    type: "Polygon",
    coordinates: [
      [
        [x, y],
        [x + 2, y],
        [x + 2, y + 2],
        [x, y + 2],
        [x, y],
      ],
    ],
  },
}));
function openAtlas(options = {}) {
  const props = {
    lang: "fr",
    foundList: ["Italie"],
    totalCountries: 3,
    gameDuration: 90,
    timeLeft: 0,
    globe: { mode: "countries", countriesData },
    activeDataMap: data,
    sceneRef: { current: { pointOfView: vi.fn() } },
    seen: { current: true },
    setExploring: vi.fn(),
    onReplay: vi.fn(),
    onViewTable: vi.fn(),
    ...options,
  };
  return { ...render(<ResultAtlas {...props} />), props };
}
const button = (name) => screen.getByRole("button", { name });
const click = (name) => fireEvent.click(button(name));
const key = (key, extra = {}) => fireEvent.keyDown(document, { key, ...extra });
const waitMs = (ms) => act(() => vi.advanceTimersByTime(ms));
beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  cancelGlobePovTween();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("regroupe les commandes du bilan dans le dock et garde l'action de révision visible", () => {
  installPaper();
  const { props } = openAtlas({ dock: true, onRestart: vi.fn() });
  const nav = screen.getByRole("navigation", { name: "Maps" });
  expect(nav.contains(button(/Rejouer/))).toBe(true);
  expect(nav.contains(button(/2 à revoir/))).toBe(false);
  expect(button(/Rejouer/).querySelector('[data-badge="hologramme"] em').textContent).toBe(
    "Rejouer"
  );
  click(/Rejouer/);
  expect(props.onReplay).toHaveBeenCalledOnce();
  click(/Explorer le globe/);
  expect(props.setExploring).toHaveBeenCalledWith(true);
  click(/^Accueil$/);
  expect(props.onRestart).toHaveBeenCalledOnce();
});
it("ne repropose que les erreurs et accepte la touche correspondant au bon choix", () => {
  const { props } = openAtlas();
  click(/2 à revoir/);
  click(/Passer/);
  expect(screen.getByText("Paris")).toBeTruthy();
  click(/Suivant/);
  click(/Japon/);
  expect(screen.getByText("Bien vu !")).toBeTruthy();
  expect(document.activeElement).toBe(button(/Résultats/));
  click(/Résultats/);
  expect(screen.getByText("Révision terminée")).toBeTruthy();
  click(/Revoir les erreurs/);
  expect(screen.getByText(/1 \/ 1/)).toBeTruthy();
  const option = button(/France/);
  const shortcut = option.querySelector("small").textContent;
  key(shortcut, { ctrlKey: true });
  key(shortcut, { repeat: true });
  expect(option.disabled).toBe(false);
  key(shortcut.toLowerCase());
  expect(option.disabled).toBe(true);
  expect(screen.getByText("Bien vu !")).toBeTruthy();
  click(/Résultats/);
  expect(button(/Rejouer/).querySelector('[data-badge="hologramme"] em').textContent).toBe(
    "Rejouer"
  );
  click(/Rejouer/);
  expect(props.onReplay).toHaveBeenCalledOnce();
});
it("conserve le continent et le focus lors du retour depuis une révision", () => {
  const { props } = openAtlas({
    lastScores: [3, 2],
    xpResult: { oldXp: 50, gainedXp: 15 },
    isNewPB: true,
    globe: { mode: "capitals", countriesData },
  });
  click(/Continents/);
  expect(screen.getByText(/Derniers scores · 3 · 2/)).toBeTruthy();
  expect(screen.getByText(/\+15 XP/)).toBeTruthy();
  click(/Voir le tableau/);
  expect(props.onViewTable).toHaveBeenCalledOnce();
  click(/Europe/);
  click(/Revoir · 1/);
  expect(screen.getByText("Quelle capitale ?")).toBeTruthy();
  click(/Rome/);
  expect(screen.getByText("Réponse")).toBeTruthy();
  expect(button(/Paris/).textContent).toContain("✓");
  key("Escape");
  expect(button(/Europe/).getAttribute("aria-pressed")).toBe("true");
  expect(document.activeElement).toBe(screen.getByRole("heading"));
  click(/Europe/);
  expect(button(/Revoir · 2/)).toBeTruthy();
  key("Escape");
  key("Escape");
  expect(props.setExploring).toHaveBeenCalledWith(true);
});
it("rétablit les résultats depuis le globe et masque la récompense à temps", () => {
  const dismissAward = vi.fn();
  const { props, rerender } = openAtlas({
    exploring: true,
    award: { id: 5, title: "Voyage" },
    dismissAward,
  });
  waitMs(4000);
  expect(dismissAward).not.toHaveBeenCalled();
  click(/Résultats/);
  expect(props.setExploring).toHaveBeenCalledWith(false);
  rerender(<ResultAtlas {...props} exploring={false} />);
  expect(screen.getByRole("status").textContent).toContain("Voyage");
  waitMs(3500);
  expect(dismissAward).toHaveBeenCalledWith(5);
});

function installPaper() {
  let width = 800,
    resize;
  const noop = () => {};
  const disconnect = vi.fn();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(cb) {
        resize = cb;
      }
      observe() {}
      disconnect = disconnect;
    }
  );
  vi.stubGlobal(
    "DOMMatrix",
    class {
      scale() {
        return this;
      }
    }
  );
  vi.stubGlobal(
    "Path2D",
    class {
      moveTo() {}
      lineTo() {}
      closePath() {}
    }
  );
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(() => width);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(500);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(() => ({
    width,
    height: 500,
    left: 0,
    top: 0,
  }));
  const hit = vi.fn(() => true);
  const clear = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function () {
    return {
      canvas: this,
      setTransform: noop,
      fillRect: noop,
      createPattern: () => ({ setTransform: noop }),
      clearRect: clear,
      save: noop,
      restore: noop,
      beginPath: noop,
      rect: noop,
      clip: noop,
      fill: noop,
      stroke: noop,
      arc: noop,
      moveTo: noop,
      lineTo: noop,
      setLineDash: noop,
      createRadialGradient: () => ({ addColorStop: noop }),
      isPointInPath: hit,
    };
  });
  return {
    disconnect,
    clear,
    hit,
    resizeTo: (w) => {
      width = w;
      resize();
    },
  };
}
it("déplie la carte, projette le pointage à la bonne échelle et annule le vol au démontage", () => {
  const { disconnect, clear, hit, resizeTo } = installPaper();
  vi.stubGlobal("devicePixelRatio", 2);
  const { props, container, unmount } = openAtlas({ seen: { current: false } });
  expect(screen.getByRole("status").textContent).toContain("Temps écoulé");
  expect(props.sceneRef.current.pointOfView).toHaveBeenCalledWith(
    expect.objectContaining({ lat: 0, lng: 0 }),
    720
  );
  waitMs(2000);
  expect(screen.queryByRole("status")).toBeNull();
  expect(clear).toHaveBeenCalled();
  fireEvent.pointerUp(container.querySelector(".print-slot"), { clientX: 25, clientY: 45 });
  expect(hit).toHaveBeenCalledWith(expect.anything(), 50, 90, "evenodd");
  expect(screen.getByText(/· (Rome|Tokyo|Paris)/)).toBeTruthy();
  waitMs(2300);
  expect(screen.queryByText(/· (Rome|Tokyo|Paris)/)).toBeNull();
  resizeTo(520);
  expect(container.querySelector("canvas").width).toBe(1040);
  click(/Continents/);
  click(/Europe/);
  waitMs(600);
  click(/Revoir · 1/);
  waitMs(100);
  disconnect.mockClear();
  unmount();
  expect(disconnect).toHaveBeenCalled();
  clear.mockClear();
  waitMs(1000);
  expect(clear).not.toHaveBeenCalled();
});
