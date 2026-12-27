import { cleanup, render } from "@testing-library/react";
import React from "react";
import { PerspectiveCamera, Scene } from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import ConquestCursorLayer from "../multiplayer/ConquestCursorLayer";
import {
  conquestCursorStore,
  CURSOR_SEND_INTERVAL_MS,
  CURSOR_STALE_MS,
} from "../multiplayer/conquestCursors";

const countriesData = [
  {
    properties: { ADMIN: "Island" },
    geometry: {
      type: "Polygon",
      coordinates: [
        [
          [9, -1],
          [11, -1],
          [11, 1],
          [9, 1],
          [9, -1],
        ],
      ],
    },
  },
];
function setup() {
  const camera = new PerspectiveCamera(50, window.innerWidth / window.innerHeight, 1, 1000);
  camera.position.z = 300;
  const scene = new Scene();
  const canvas = {
    getBoundingClientRect: () => ({
      width: window.innerWidth,
      height: window.innerHeight,
      top: 0,
      left: 0,
    }),
  };
  const globe = {
    scene: () => scene,
    camera: () => camera,
    renderer: () => ({ domElement: canvas }),
    pointOfView: () => ({ lat: 2.34567, lng: 3 }),
  };
  vi.stubGlobal("__TVRS_GLOBE_EL__", globe);
  const sendCursor = vi.fn();
  const opponent = { user_id: "other", display_name: "Léa", color: "amber" };
  const conquest = { userId: "me", match: { status: "live" }, players: [opponent], sendCursor };
  const layer = (props = {}) => (
    <ConquestCursorLayer countriesData={countriesData} conquest={conquest} {...props} />
  );
  const view = render(layer());
  return {
    ...view,
    globe,
    scene,
    conquest,
    opponent,
    sendCursor,
    update: (props) => view.rerender(layer(props)),
  };
}
function receive(lng, c = "Island", age = 0) {
  conquestCursorStore.receive(
    { u: "other", lat: 0, lng, c },
    { selfId: "me", now: Date.now() - age }
  );
  vi.advanceTimersByTime(20);
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => ({
    measureText: (text) => ({ width: text.length * 6 }),
    fillRect: vi.fn(),
    fillText: vi.fn(),
    getImageData: (_x, _y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData: vi.fn(),
  }));
});
afterEach(() => {
  cleanup();
  conquestCursorStore.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("Conquête sur une scène Three.js", () => {
  it("diffuse une position arrondie puis uniquement la nouvelle sélection pendant la partie", () => {
    const { sendCursor, update, conquest } = setup();
    vi.advanceTimersByTime(2 * CURSOR_SEND_INTERVAL_MS);
    expect(sendCursor.mock.calls).toEqual([[{ u: "me", lat: 2.346, lng: 3 }]]);
    update({ selectedCountryId: "Island" });
    vi.advanceTimersByTime(CURSOR_SEND_INTERVAL_MS);
    expect(sendCursor).toHaveBeenLastCalledWith({ u: "me", lat: 2.346, lng: 3, c: "Island" });
    update({ conquest: { ...conquest, match: { status: "finished" } } });
    vi.advanceTimersByTime(3000);
    expect(sendCursor).toHaveBeenCalledTimes(2);
  });
  it("relie le curseur au pays visible et libère la géométrie quand le joueur part", () => {
    const { scene, update, conquest } = setup();
    receive(0);
    const link = scene.getObjectByName("conquest-cursor-link");
    expect(link.visible).toBe(true);
    const line = link.children.find((child) => child.isLineSegments);
    const points = line.geometry.attributes.position;
    expect(points.array.every(Number.isFinite)).toBe(true);
    expect(points.getX(0)).toBeGreaterThan(points.getX(points.count - 1));
    const disposed = vi.spyOn(line.geometry, "dispose");
    const highlight = scene.getObjectByName("conquest-country-highlight");
    update({ selectedCountryId: "Island" });
    vi.advanceTimersByTime(20);
    expect(highlight.parent).toBeNull();
    expect(scene.getObjectByName("conquest-country-highlight")).toBeDefined();
    receive(0, null);
    expect(link.visible).toBe(false);
    expect(scene.getObjectByName("conquest-country-highlight")).toBeUndefined();
    update({ conquest: { ...conquest, players: [] } });
    vi.advanceTimersByTime(20);
    expect(disposed).toHaveBeenCalledOnce();
    expect(scene.getObjectByName("conquest-cursors").children).toHaveLength(0);
  });
  it("remplace le curseur derrière le globe par une indication qui expire", () => {
    const { scene, container } = setup();
    receive(170, "Island", CURSOR_STALE_MS - 100);
    expect(scene.getObjectByName("conquest-cursor").visible).toBe(false);
    expect(container.querySelector(".is-on").textContent).toBe("Léa");
    vi.advanceTimersByTime(120);
    expect(container.querySelector(".cq-hints").childElementCount).toBe(0);
    expect(scene.getObjectByName("conquest-cursor")).toBeUndefined();
  });
  it("transfère une seule couche au nouveau moteur et la détache au démontage", () => {
    const { scene, globe, unmount, update, opponent, conquest } = setup();
    receive(10);
    expect(scene.getObjectByName("conquest-cursor-link").visible).toBe(false);
    const initial = scene.getObjectByName("conquest-cursor");
    update({ conquest: { ...conquest, players: [{ ...opponent, color: "red" }] } });
    vi.advanceTimersByTime(20);
    expect(initial.parent).toBeNull();
    const next = new Scene();
    globe.scene = () => next;
    vi.advanceTimersByTime(20);
    expect(scene.children).toHaveLength(0);
    expect(next.children).toHaveLength(1);
    expect(next.getObjectByName("conquest-cursor").visible).toBe(true);
    unmount();
    vi.advanceTimersByTime(20);
    expect(next.children).toHaveLength(0);
  });
});
