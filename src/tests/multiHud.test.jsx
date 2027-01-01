import { act, fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { PerspectiveCamera, Scene } from "three";
import { afterEach, describe, expect, it, vi } from "vitest";

import { dismissToast, ToastViewport } from "../components/ui/Toast";
import ConquestCursorLayer from "../multiplayer/ConquestCursorLayer";
import { conquestCursorStore, CURSOR_STALE_MS } from "../multiplayer/conquestCursors";
import ConquestScreen from "../multiplayer/ConquestScreen";
import { conquestText } from "../multiplayer/conquestText";
import { markRulesSeen } from "../multiplayer/useConquestRulesAutoOpen";
import { dockViewport } from "./dockViewport";

const time = (ms) => new Date(Date.now() + ms).toISOString();
const players = [
  { user_id: "a", display_name: "Ana", color: "teal", score: 10 },
  { user_id: "b", display_name: "Lou", color: "amber", score: 12 },
];
const own = { country_id: "France", owner_id: "a" };
const rival = { country_id: "Mexico", owner_id: "b" };
const button = (name) => screen.getByRole("button", { name });
const type = (input, value) => fireEvent.change(input, { target: { value } });
const liveMatch = () => ({ status: "live", started_at: time(-10000), ends_at: time(450000) });
function round({ claims = [rival], lang = "fr" } = {}) {
  markRulesSeen();
  const conquest = {
    userId: "a",
    match: liveMatch(),
    players,
    claims,
    events: [],
    bonuses: [{ user_id: "a", bonus: 3 }],
    clockOffset: 0,
    claim: vi.fn().mockResolvedValue({ ok: true, country_id: "France" }),
    requestFortify: vi.fn(),
    fortify: vi.fn().mockResolvedValue({ ok: true, country_id: "France", bonus_seconds: 20 }),
    cancelFortify: vi.fn(),
    requestSteal: vi.fn(),
    steal: vi.fn().mockResolvedValue({ ok: true, country_id: "Mexico" }),
    cancelSteal: vi.fn(),
    countryTimeline: vi.fn(),
  };
  const props = {
    lang,
    hud: { viewport: { width: 384, height: 420 }, isKeyboardMode: true },
    countryClickRef: { current: null },
    onFocusCountry: vi.fn(),
    onSelectCountry: vi.fn(),
    onOverlayChange: vi.fn(),
    onExit: vi.fn(),
  };
  const game = (data) => (
    <>
      <ConquestScreen {...props} conquest={data} />
      <ToastViewport />
    </>
  );
  const view = render(game(conquest));
  return {
    ...props,
    conquest,
    // Apply the server's refreshed snapshot to the same live match.
    refresh: (changes) => view.rerender(game({ ...conquest, ...changes })),
    pick: async (id) =>
      act(async () => {
        props.countryClickRef.current(id);
      }),
  };
}
afterEach(() => {
  localStorage.removeItem("tvrs-conquest-rules-seen");
  dismissToast();
  conquestCursorStore.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("conquest dock", () => {
  dockViewport(true);
  it("keeps live matches uninterrupted and offers rules and exit from the lobby", () => {
    const { refresh, onExit } = round();
    expect(screen.queryByRole("navigation", { name: "Maps" })).toBeNull();
    const leave = vi.fn();
    refresh({ match: null, leave });
    const dock = screen.getByRole("navigation", { name: "Maps" });
    expect(dock.contains(button(/Règles/))).toBe(true);
    fireEvent.click(button("Retour"));
    expect(leave).toHaveBeenCalledOnce();
    expect(onExit).toHaveBeenCalledOnce();
  });
});
it("claims, upgrades from the pill and sends the selected flag ISO without losing bonuses", async () => {
  const { conquest, refresh, onFocusCountry, onOverlayChange } = round();
  conquest.requestFortify.mockResolvedValue({
    ok: true,
    kind: "flag",
    country_id: "France",
    expires_at: time(30000),
    options: ["BR", "IT", "US", "JP", "DE", "FR"],
  });
  const country = screen.getByRole("textbox", { name: "Nom du pays" });
  type(country, "Espagne");
  fireEvent.click(button("Effacer"));
  expect(country.value).toBe("");
  expect(document.activeElement).toBe(country);
  expect(button("Valider").disabled).toBe(true);
  type(country, "  France  ");
  fireEvent.click(button("Valider"));
  await screen.findByRole("button", { name: "Monter France" });
  expect(conquest.claim).toHaveBeenCalledExactlyOnceWith("France");
  expect(onFocusCountry).toHaveBeenCalledWith("France");
  refresh({ claims: [own, rival] });
  expect(onOverlayChange.mock.lastCall[0].colors.France).toBeTruthy();
  type(country, "P");
  expect(screen.queryByText("Monter France")).toBeNull();
  fireEvent.click(button("Effacer"));
  // Let the fortify response commit and the quiz attach its keyboard listener.
  await act(async () => {
    fireEvent.click(button("Monter France"));
  });
  const flag = await screen.findByRole("button", { name: "Drapeau 6" });
  expect(conquest.requestFortify).toHaveBeenCalledExactlyOnceWith("France");
  expect(screen.getByLabelText("13 pts, 1 pays, +3")).toBeTruthy();
  expect(screen.getByText("Lou")).toBeTruthy();
  fireEvent.keyDown(document, { key: "f" });
  expect(flag.getAttribute("aria-pressed")).toBe("true");
  expect(conquest.fortify).not.toHaveBeenCalled();
  fireEvent.click(button("Valider"));
  expect(await screen.findByText(/France.*\+20 s/)).toBeTruthy();
  expect(conquest.fortify).toHaveBeenCalledExactlyOnceWith("FR");
  expect(screen.getByRole("textbox", { name: "Nom du pays" }).value).toBe("");
  expect(screen.queryByText("Monter France")).toBeNull();
});

it("opens capitals from the globe, ignores other clicks and cancels without sending a guess", async () => {
  const { conquest, pick } = round({ claims: [own, rival], lang: "en" });
  conquest.requestFortify.mockResolvedValue({
    ok: true,
    kind: "capital",
    country_id: "France",
    expires_at: time(30000),
  });
  await pick("France");
  await pick("Mexico");
  expect(conquest.requestSteal).not.toHaveBeenCalled();
  fireEvent.click(button("Next country"));
  expect(conquest.cancelFortify).toHaveBeenCalledOnce();
  expect(conquest.fortify).not.toHaveBeenCalled();
  await screen.findByRole("textbox", { name: "Country" });
  await pick("France");
  const field = screen.getByRole("combobox", { name: "Capital" });
  type(field, "  Paris  ");
  fireEvent.keyDown(field, { key: "Enter" });
  expect((await screen.findByRole("textbox", { name: "Country" })).value).toBe("");
  expect(conquest.fortify).toHaveBeenCalledExactlyOnceWith("Paris");
});

it.each(["choice", "text", "number", "order"])(
  "preserves the server's %s answer format when stealing",
  async (typeName) => {
    const { conquest, pick } = round();
    const prompt = "Quelle réponse ?";
    const options = ["Bleu", "Rouge", "Vert"];
    conquest.requestSteal.mockResolvedValue({
      ok: true,
      kind: "knowledge",
      answer_type: typeName,
      country_id: "Mexico",
      expires_at: time(30000),
      prompt,
      options,
      icons: ["tech-a", "tech-b", "tech-c"],
      min: 1900,
      max: 2000,
      step: 1,
      category: "tech",
    });
    await pick("Mexico");
    expect(conquest.requestSteal).toHaveBeenCalledExactlyOnceWith("Mexico");
    const t = conquestText("fr");
    let value = "Rouge";
    if (typeName === "choice") {
      expect(screen.getByText("Vol · Mexique")).toBeTruthy();
      fireEvent.click(button(value));
      fireEvent.click(button("Valider"));
    } else if (typeName === "text") {
      const input = screen.getByRole("textbox", { name: "Culture G" });
      type(input, value);
      fireEvent.submit(input.form);
    } else if (typeName === "number") {
      value = "1947";
      type(await screen.findByRole("slider"), value);
      fireEvent.click(button(t.stealOffer));
    } else {
      value = JSON.stringify(["Rouge", "Bleu", "Vert"]);
      fireEvent.click(await screen.findByRole("button", { name: `${t.orderUp} : Rouge` }));
      fireEvent.click(button(t.stealOffer));
    }
    expect(conquest.steal).toHaveBeenCalledExactlyOnceWith(value);
    expect(await screen.findByRole("textbox", { name: "Nom du pays" })).toBeTruthy();
  }
);

it("returns from the locked country timeline to the compact input", async () => {
  const { conquest, pick } = round({ claims: [{ ...rival, locked: true }] });
  const t = conquestText("fr");
  conquest.countryTimeline.mockResolvedValue({
    locked: true,
    events: ["capture", "fortify"].map((kind, id) => ({
      id,
      kind,
      actor_id: "b",
      country_id: "Mexico",
      created_at: time(-1000),
    })),
  });
  await pick("Mexico");
  expect(await screen.findByText("Lou a capturé Mexique")).toBeTruthy();
  expect(screen.getByText(`Lou ${t.timelineFortified}`)).toBeTruthy();
  fireEvent.click(button(t.stealCancel));
  expect(screen.getByRole("textbox", { name: "Nom du pays" })).toBeTruthy();
  expect(conquest.requestSteal).not.toHaveBeenCalled();
});

it("uses one fading glass pin instead of duplicate labels, then prunes the stale cursor", () => {
  vi.useFakeTimers();
  // jsdom has no 2D context. Keep the actual 3D projection and animation loop.
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => ({
    measureText: (text) => ({ width: text.length * 6 }),
    fillRect() {},
    fillText() {},
    getImageData: () => ({ data: new Uint8ClampedArray(4) }),
    putImageData() {},
  }));
  const scene = new Scene();
  const camera = new PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 1000);
  camera.position.set(0, 0, 300);
  const canvas = {
    getBoundingClientRect: () => ({ left: 0, top: 0, width: innerWidth, height: innerHeight }),
  };
  vi.stubGlobal("__TVRS_GLOBE_EL__", {
    scene: () => scene,
    camera: () => camera,
    renderer: () => ({ domElement: canvas }),
    pointOfView: () => ({ lat: 2, lng: 3 }),
  });
  const feature = {
    properties: { ADMIN: "France" },
    geometry: {
      type: "Polygon",
      coordinates: [
        [
          [1, 45],
          [3, 45],
          [3, 47],
          [1, 47],
          [1, 45],
        ],
      ],
    },
  };
  const conquest = { userId: "a", players, match: liveMatch(), sendCursor: vi.fn() };
  conquestCursorStore.receive(
    { u: "b", lat: 0, lng: 0, c: "France" },
    { selfId: "a", now: Date.now() - CURSOR_STALE_MS + 1000 }
  );
  const view = render(
    <ConquestCursorLayer
      glass
      conquest={conquest}
      countriesData={[feature]}
      selectedCountryId="Mexico"
    />
  );
  vi.advanceTimersByTime(100);
  expect(conquest.sendCursor).toHaveBeenCalledWith({ u: "a", lat: 2, lng: 3, c: "Mexico" });
  const hint = screen.getByText("Lou").closest(".cq-hint");
  expect(hint.dataset.dir).toBe("pin");
  expect(Number(hint.style.getPropertyValue("--cursor-opacity"))).toBeCloseTo(0.6, 1);
  expect(scene.getObjectByName("conquest-opponent-tag")).toBeUndefined();
  const highlight = scene.getObjectByName("conquest-country-highlight");
  expect(highlight.children[0].material.opacity).toBeGreaterThan(0);
  expect(highlight.children[0].material.opacity).toBeLessThan(0.35);
  camera.position.set(0, 0, -300);
  camera.lookAt(0, 0, 0);
  vi.advanceTimersByTime(20);
  expect(hint.dataset.dir).not.toBe("pin");
  expect(hint.style.getPropertyValue("--cursor-opacity")).toBe("1");
  vi.advanceTimersByTime(1000);
  expect(screen.queryByText("Lou")).toBeNull();
  expect(scene.getObjectByName("conquest-country-highlight")).toBeUndefined();
  view.unmount();
  expect(scene.getObjectByName("conquest-cursors")).toBeUndefined();
});

it("opens all ten scores from the live rank and returns to a duel after forfeits", () => {
  const { refresh } = round();
  const group = [
    ...players,
    ...Array.from({ length: 8 }, (_, i) => ({
      user_id: String(i),
      display_name: `Player ${i + 3}`,
      score: 100 + i,
      color: "blue",
    })),
  ];
  refresh({ players: group });
  fireEvent.click(button("Classement · 9/10"));
  expect(
    screen.getByRole("dialog", { name: "Classement" }).querySelectorAll(".conquest-end-row")
  ).toHaveLength(10);
  expect(document.querySelector(".conquest-end-row").textContent).toContain("Player 10");
  fireEvent.click(button("Fermer"));
  expect(screen.queryByRole("dialog")).toBeNull();
  refresh({ players });
  expect(screen.getByText("Lou")).toBeTruthy();
});
