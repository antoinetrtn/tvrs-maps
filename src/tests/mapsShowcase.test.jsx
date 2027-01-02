import { act, cleanup, fireEvent, render, renderHook } from "@testing-library/react";
import React from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { fitHomeDial, useHomeDialFrame } from "../globe/hooks/useHomeDialFrame";
import { geo, modes } from "../maps/modes";
import { modeList } from "../maps/round";
import { useShowcase } from "../maps/useShowcase";

const eye = { x: 0, y: 0, z: 1000 };
const coords = { x: 150.25, y: 230.625 };
const rendered = vi.fn();
const globeScene = { onAfterRender: rendered };
const place = { lat: 48, lng: 2 };
let scene;
function Home({ mode = "solo", lang = "fr", ready = true }) {
  const globe = {
    isHomeScreen: true,
    mode: mode === "flight" ? "countries" : geo(mode),
    countriesData: ready ? [place] : [],
    activeDataMap: { 29: place, California: place },
    lang,
  };
  const result = useShowcase(globe, mode);
  scene = result.scene;
  return result.demoLabel;
}
const tick = (ms) => act(() => vi.advanceTimersByTime(ms));

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.stubGlobal("__TVRS_GLOBE_EL__", {
    scene: () => globeScene,
    camera: () => ({ position: eye }),
    renderer: () => ({ domElement: { getBoundingClientRect: () => ({ top: 7, left: 10 }) } }),
    getScreenCoords: () => coords,
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("décrit les quatre étapes du Solo puis rend la main sans changer la carte", () => {
  const view = render(<Home ready={false} />);
  tick(800);
  expect(view.container.childElementCount).toBe(0);
  view.rerender(<Home />);
  tick(600);
  const pin = view.container.querySelector(".maps-demo");
  globeScene.onAfterRender();
  expect(rendered).toHaveBeenCalled();
  expect(pin.hidden).toBe(false);
  expect(pin.style.getPropertyValue("--pin-x")).toBe("160.25px");
  expect(pin.style.getPropertyValue("--pin-y")).toBe("237.625px");
  expect(pin.textContent).toBe("France+10");
  const ink = scene.conquestOverlay.colors.France;
  eye.z = -1000;
  tick(35);
  globeScene.onAfterRender();
  expect(pin.hidden).toBe(true);
  eye.z = 1000;
  tick(1415);
  expect(view.container.textContent).toBe("Paris+1");
  expect(scene.conquestOverlay.colors.France).not.toEqual(ink);
  tick(1450);
  expect(view.container.querySelector("img").getAttribute("src")).toBe("/flags/fr.svg");
  tick(1450);
  expect(view.container.textContent).toBe("Monet+3");
  tick(1450);
  expect(globeScene.onAfterRender).toBe(rendered);
  expect(scene.conquestOverlay).toBeUndefined();
  expect(view.container.childElementCount).toBe(0);
});

it.each([
  ["departments", "Finistère", "29"],
  ["us_states", "California", "California"],
  ["conquest", "Lou"],
  ["learn", "France · Paris"],
  ["flight", "Paris"],
  ["rivers_mountains", "Alps"],
])("présente %s dans la langue active et s'efface au premier geste", (mode, label, id) => {
  const view = render(<Home mode={mode} lang="en" />);
  tick(600);
  expect(view.container.querySelector(".maps-demo > .upgrade-pill").textContent).toContain(label);
  if (id) expect(scene.foundList).toEqual([id]);
  if (mode === "conquest") {
    tick(1450);
    expect(scene.conquestOverlay.colors.Germany).toBeTruthy();
    tick(1450);
    expect(view.container.textContent).toContain("Madrid");
  }
  fireEvent.pointerDown(window);
  tick(2000);
  expect(view.container.childElementCount).toBe(0);
  expect(scene.foundList).toBeUndefined();
  expect(globeScene.onAfterRender).toBe(rendered);
  expect(scene.conquestOverlay).toBeUndefined();
});

it("respecte la réduction des animations et adapte le verbe du bouton au mode", () => {
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  const view = render(<Home />);
  tick(620);
  expect(view.container.childElementCount).toBe(0);
  const guest = modeList(modes, "fr", false);
  expect(guest.some((m) => m.key === "conquest")).toBe(false);
  expect(guest.at(-1).playLabel).toBe("Explorer le globe");
  expect(modeList(modes, "en", true)[1].playLabel).toBe("Play multiplayer");
});

it("cadre le globe sur la zone réservée, même après redimensionnement", () => {
  let resize;
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(measure) {
        resize = measure;
      }
      observe() {}
      disconnect() {}
    }
  );
  const view = render(
    <>
      <div className="home-hero" />
      <div className="home-stage-container" />
      <div data-globe-frame="wide" />
    </>
  );
  const stage = view.container.lastChild;
  Object.defineProperties(stage, {
    offsetWidth: { value: 700 },
    offsetHeight: { value: 560 },
    offsetTop: { value: 80 },
  });
  const hook = renderHook((width) => useHomeDialFrame(true, width, 800, 2), { initialProps: 1260 });
  expect(hook.result.current).toEqual(fitHomeDial(700, 800, 80, 640, 2, 1.28));
  hook.rerender(390);
  act(() => resize());
  expect(hook.result.current).toEqual(fitHomeDial(700, 800, 80, 640, 2));
});

it("garde la première étape du Solo pour la fin du chargement", () => {
  const view = render(
    <>
      <div className="globe-start" data-ready="false" />
      <Home />
    </>
  );
  tick(3000);
  expect(view.container.querySelector(".maps-demo")).toBeNull();
  view.container.querySelector(".globe-start").dataset.ready = "true";
  tick(200);
  expect(view.container.textContent).toBe("France+10");
});
