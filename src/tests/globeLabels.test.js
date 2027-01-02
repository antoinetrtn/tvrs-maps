import { cleanup, renderHook } from "@testing-library/react";
import { PerspectiveCamera } from "three";
import { afterEach, describe, expect, it, vi } from "vitest";

import { getThemeColors } from "../config/designSystem";
import { countryDataMap } from "../data/gameData";
import { useGlobeLabels } from "../globe/hooks/useGlobeLabels";

vi.mock("../data/gameData", () => ({
  countryDataMap: {
    Spain: {
      lat: 40,
      lng: -4,
      name_fr: "Espagne",
      name_en: "Spain",
      capital: "Madrid",
      iso2: "ES",
    },
    France: { lat: 46, lng: 2, capital: "Paris", iso2: "FR" },
    Italy: { lat: 42, lng: 12, capital: "Rome", iso2: "IT" },
  },
}));

function renderLabels(options = {}) {
  const defaults = {
    mode: "countries",
    cameraPOV: { lat: 46, lng: 2 },
    countrySizes: {},
    zoomLevel: 1,
    foundList: [],
    foundSet: new Set(),
    globeEl: { current: {} },
    gameDataMap: countryDataMap,
    lang: "fr",
    isError: false,
    REGION_COLORS_LABELS: {},
    UI_COLORS: getThemeColors(),
    t: (key) => ({ error: "Erreur", unrevealed_placeholder: "???", to_guess: "À deviner" })[key],
    ...options,
  };
  return renderHook((props) => useGlobeLabels({ ...defaults, ...props }), { initialProps: {} });
}
function reveal({ current }) {
  vi.useFakeTimers();
  const el = current.createLabelElement(current.labelsData[0]);
  vi.advanceTimersByTime(500);
  return el;
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("étiquettes du globe", () => {
  it("attend le globe et respecte l'accueil et la désactivation des étiquettes", () => {
    const { result, rerender } = renderLabels({ isEndScreen: true, globeEl: { current: null } });
    expect(result.current.labelsData).toEqual([]);
    const globeEl = { current: {} };
    rerender({ globeEl, isHomeScreen: true });
    expect(result.current.labelsData).toEqual([]);
    rerender({ globeEl, perfProfile: { maxLabels: 0 } });
    expect(result.current.labelsData).toEqual([]);
    rerender({ globeEl });
    expect(result.current.labelsData).toHaveLength(3);
  });
  it("place la sélection devant la dernière réponse et limite la liste de fin de partie", () => {
    const { result, rerender } = renderLabels({
      selectedCountry: "Spain",
      foundList: ["Italy", "France"],
      foundSet: new Set(["Italy", "France"]),
    });
    const { labelsData, getHtmlAltitude } = result.current;
    expect(labelsData.map((d) => d.admin)).toEqual(["Spain", "France"]);
    expect(getHtmlAltitude(labelsData[0])).toBeGreaterThan(getHtmlAltitude(labelsData[1]));
    rerender({ isEndScreen: true, perfProfile: { maxLabels: 1 } });
    expect(result.current.labelsData.map((d) => d.admin)).toEqual(["Spain"]);
  });
  it("actualise la distance en traversant le méridien 180° et renouvelle la traduction", () => {
    const { result, rerender } = renderLabels({
      mode: "learn",
      gameDataMap: { Fiji: { name_fr: "Fidji", name_en: "Fiji" }, Far: { lat: 0, lng: 0 } },
      canonicalPositions: { Fiji: { lat: 0, lng: -179 } },
      cameraPOV: { lat: 0, lng: 179 },
    });
    const first = result.current.labelsData[0];
    expect(result.current.labelsData).toHaveLength(1);
    expect(first).toMatchObject({ country: "Fidji", distToCenter: 2 });
    rerender({ cameraPOV: { lat: 0, lng: 178 } });
    expect(result.current.labelsData[0]).toBe(first);
    expect(first.distToCenter).toBe(3);
    rerender({ lang: "en" });
    expect(result.current.labelsData[0].country).toBe("Fiji");
    expect(first.country).toBe("Fidji");
  });
  it.each(["countries", "capitals"])("masque les indices sur chaque sélection en %s", (mode) => {
    const { result, rerender } = renderLabels({ mode, selectedCountry: "Spain" });
    for (const [selectedCountry, isPanelOpen] of [
      ["Spain", false],
      ["Italy", true],
    ]) {
      rerender({ selectedCountry, isPanelOpen });
      const el = reveal(result);
      expect(el.querySelector(".upgrade-pill").textContent).toBe("???");
      expect(el.querySelector(".globe-cross")).toBeTruthy();
      expect(el.querySelector("img, [data-text]")).toBeNull();
      expect(el.innerHTML).not.toMatch(/flags\/|Espagne|Madrid|Italy|Rome/);
    }
  });
  it("ne réutilise pas les drapeaux du bilan lors de la partie suivante", () => {
    const { result, rerender } = renderLabels({ selectedCountry: "Spain" });
    rerender({ isEndScreen: true });
    const previous = result.current.labelsData[0];
    expect(reveal(result).querySelector("img").getAttribute("src")).toBe("/flags/es.svg");
    rerender({ isEndScreen: false });
    expect(result.current.labelsData[0]).not.toBe(previous);
    expect(reveal(result).querySelector("img")).toBeNull();
  });
  it("révèle uniquement la capitale en révision des capitales", () => {
    const { result } = renderLabels({
      mode: "learn",
      learnSubMode: "capitals",
      selectedCountry: "Spain",
    });
    const el = reveal(result);
    expect(el.textContent).toContain("Madrid");
    expect(el.textContent).not.toContain("Espagne");
    expect(el.querySelector("img").getAttribute("src")).toBe("/flags/es.svg");
  });
  it("remplace l'erreur par la réponse trouvée sans exposer la capitale en jeu", () => {
    const { result, rerender } = renderLabels({ selectedCountry: "Spain", isError: true });
    vi.useFakeTimers();
    const warning = result.current.createLabelElement(result.current.labelsData[0]);
    expect(warning.textContent).toContain("Erreur");
    expect(warning.textContent).not.toContain("Espagne");
    expect(warning.querySelector("img")).toBeNull();
    rerender({ isError: false, foundSet: new Set(["Spain"]), isPanelOpen: true });
    const answer = result.current.createLabelElement(result.current.labelsData[0]);
    vi.advanceTimersByTime(500);
    expect(answer.textContent).toContain("Espagne");
    expect(answer.textContent).not.toContain("Madrid");
    expect(answer.querySelector("img")).toBeNull();
  });
  it("montre les départements proches en nombre limité sur mobile et les masque au dézoom", () => {
    const gameDataMap = Object.fromEntries(
      Array.from({ length: 60 }, (_, i) => [`dept${i}`, { lat: 46, lng: 2 + i / 10 }])
    );
    const { result, rerender } = renderLabels({
      mode: "departments",
      isDepartmentMode: true,
      gameDataMap,
      isEndScreen: true,
    });
    expect(result.current.labelsData).toHaveLength(56);
    rerender({ perfProfile: { isMobile: true } });
    expect(result.current.labelsData).toHaveLength(28);
    rerender({ mode: "learn", perfProfile: { isMobile: true } });
    expect(result.current.labelsData).toHaveLength(6);
    rerender({ zoomLevel: 1.2 });
    expect(result.current.labelsData).toEqual([]);
  });
  it("ancre un État trouvé sur sa capitale et masque ses voisins inconnus", () => {
    const { result } = renderLabels({
      mode: "us_states",
      isDepartmentMode: true,
      cameraPOV: { lat: 38, lng: -121 },
      gameDataMap: {
        California: { lat: 36, lng: -119, code: "CA", capital: "Sacramento" },
        Nevada: { lat: 39, lng: -117, code: "NV" },
      },
      foundSet: new Set(["California"]),
    });
    expect(result.current.labelsData).toHaveLength(1);
    expect(result.current.labelsData[0]).toMatchObject({ lat: 38.58, lng: -121.49 });
    expect(reveal(result).textContent).toContain("Sacramento");
  });
  it("identifie les montagnes et masque les reliefs trop éloignés", () => {
    const { result, rerender } = renderLabels({
      mode: "learn",
      isRiversMountainsMode: true,
      gameDataMap: { Alpes: { type: "mountain_range", lat: 46, lng: 6 } },
    });
    expect(reveal(result).textContent).toContain("🏔️");
    rerender({ zoomLevel: 3 });
    expect(result.current.labelsData).toEqual([]);
  });
});

it("Learn privilégie le pays cadré, écarte les collisions et ignore la face cachée", () => {
  const viewport = { width: 390, height: 844 };
  const camera = new PerspectiveCamera(50, viewport.width / viewport.height, 1, 2000);
  camera.position.z = 200;
  const { result, rerender } = renderLabels({
    mode: "learn",
    globeEl: { current: { camera: () => camera } },
    viewport,
    cameraPOV: { lat: 0, lng: 0 },
    zoomLevel: 2.4,
    gameDataMap: {
      Near: { lat: 0, lng: 0 },
      Wide: { lat: 10, lng: 70 },
      Back: { lat: 0, lng: 180 },
      South: { lat: -10, lng: 0 },
      Edge: { lat: 0, lng: -20 },
    },
    selectableFeatureIndex: [
      {
        admin: "Wide",
        bounds: { minLat: -5, maxLat: 12, minLng: -5, maxLng: 75 },
        polygons: [
          [
            [
              [-5, -5],
              [75, -5],
              [75, 12],
              [-5, 12],
            ],
          ],
        ],
      },
    ],
  });
  const keys = () => result.current.labelsData.map((d) => d.admin);
  expect(keys()).toEqual(["Wide", "South"]);
  expect(result.current.labelsData[0]).toMatchObject({ lat: 0, lng: 0 });
  rerender({ selectedCountry: "Near" });
  expect(keys()).toEqual(["Near", "South"]);
  camera.aspect = 1200 / 844;
  camera.updateProjectionMatrix();
  rerender({ viewport: { width: 1200, height: 844 } });
  expect(keys()).toContain("Edge");
  expect(keys()).not.toContain("Back");
});

it.each(["countries", "capitals", "departments", "us_states", "rivers_mountains"])(
  "uses the shared map pill for Learn (%s), including the selected label",
  (mode) => {
    const { result } = renderLabels({
      mode: "learn",
      learnSubMode: mode,
      isRiversMountainsMode: mode === "rivers_mountains",
      isDepartmentMode: ["departments", "us_states"].includes(mode),
      selectedCountry: "France",
    });
    for (const d of result.current.labelsData) {
      const marker = result.current.createLabelElement(d).querySelector(".learn-pin");
      expect(marker.firstElementChild.matches("span.upgrade-pill")).toBe(true);
      expect(marker.firstElementChild.hasAttribute("data-selected")).toBe(d.isSelected);
    }
    expect(result.current.labelsData[0].isSelected).toBe(true);
  }
);
