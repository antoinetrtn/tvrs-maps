import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useGlobeInteractions } from "../globe/hooks/useGlobeInteractions";
import { getProjector, pickNearestByPixels } from "../globe/microSnap";
import { getGlobeMinAltitude } from "../globe/render/globeAltitude";

vi.mock("../globe/microSnap", () => ({
  getProjector: vi.fn(),
  loadMicroAdmins: vi.fn(),
  pickNearestByPixels: vi.fn(),
  snapMicroAtScreen: vi.fn(),
  toCanvasPx: (_, x, y) => ({ x, y }),
}));
vi.mock("../globe/hooks/useMicroMagnetHover", () => ({ useMicroMagnetHover: () => vi.fn() }));
vi.mock("../globe/hooks/useFeatureHover", () => ({
  useFeatureHover: () => ({ clear: vi.fn(), update: vi.fn() }),
}));

function setup(options = {}) {
  vi.useFakeTimers();
  const controls = { enableRotate: true };
  const globe = {
    controls: () => controls,
    pointOfView: vi.fn(() => ({ altitude: 1 })),
    toGlobeCoords: vi.fn(() => ({ lat: 46, lng: 2 })),
  };
  const wrapper = document.createElement("div");
  const select = vi.fn();
  const focus = vi.fn();
  const { result } = renderHook(() =>
    useGlobeInteractions({
      globeEl: { current: globe },
      globeContentWrapperRef: { current: wrapper },
      viewport: { width: 360 },
      mode: "countries",
      gameDataMap: { France: { lat: 46, lng: 2 } },
      selectableFeatureIndex: [],
      onCountrySelect: select,
      onPreserveInputFocus: focus,
      ...options,
    })
  );
  return { input: result.current, globe, controls, wrapper, select, focus };
}
const touch = (...ys) => ({
  touches: ys.map((clientY) => ({ clientY, clientX: 40 })),
  preventDefault: vi.fn(),
});
const pointer = (pointerType, clientX = 40, clientY = 30) => ({
  pointerType,
  clientX,
  clientY,
  pointerId: 1,
  preventDefault: vi.fn(),
});
function startZoom(input) {
  input.handleTouchStart(touch(30));
  input.handleTouchEnd(touch());
  vi.advanceTimersByTime(100);
  input.handleTouchStart(touch(31));
}
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
describe("gestes du globe", () => {
  it("Learn sélectionne le nom touché sans intercepter les glissements", () => {
    const { input, wrapper, select, globe } = setup({ mode: "learn" });
    wrapper.innerHTML = '<div class="learn-pin" data-admin="France"><span>France</span></div>';
    wrapper.querySelector("span").getBoundingClientRect = () => ({
      left: 10,
      right: 90,
      top: 25,
      bottom: 45,
    });
    input.handlePointerDown(pointer("touch"));
    input.handlePointerUp(pointer("touch", 80));
    expect(select).not.toHaveBeenCalled();
    input.handlePointerDown(pointer("touch"));
    input.handlePointerUp(pointer("touch"));
    expect(select).toHaveBeenCalledWith("France");
    expect(globe.toGlobeCoords).not.toHaveBeenCalled();
  });
  it("limite le zoom après un double appui et rétablit la rotation au relâchement", () => {
    const { input, controls, globe } = setup({
      mode: "us_states",
      perfProfile: { isMobile: true },
    });
    startZoom(input);
    expect(controls.enableRotate).toBe(false);
    const drag = touch(700);
    input.handleTouchMove(drag);
    expect(drag.preventDefault).toHaveBeenCalledOnce();
    expect(globe.pointOfView).toHaveBeenLastCalledWith({ altitude: getGlobeMinAltitude() }, 0);
    expect(controls.zoomToCursor).toBe(true);
    input.handleTouchEnd(touch());
    expect(controls.enableRotate).toBe(true);
    input.handleTouchStart(touch(30));
    expect(controls.enableRotate).toBe(true);
  });
  it("rend la main au pincement et ne réutilise pas son dernier doigt pour zoomer", () => {
    const { input, globe, controls } = setup();
    startZoom(input);
    input.handleTouchMove(touch(30, 60));
    expect(controls.enableRotate).toBe(true);
    input.handleTouchEnd(touch(30));
    input.handleTouchEnd(touch());
    const next = touch(32);
    input.handleTouchStart(next);
    input.handleTouchMove(touch(55));
    expect(next.preventDefault).not.toHaveBeenCalled();
    expect(globe.pointOfView).not.toHaveBeenCalled();
  });
  it("conserve un verrouillage préalable de rotation si un deuxième doigt arrive", () => {
    const { input, controls } = setup();
    controls.enableRotate = false;
    startZoom(input);
    input.handleTouchStart(touch(30, 75));
    input.handleTouchEnd(touch());
    expect(controls.enableRotate).toBe(false);
  });
  it("conserve le clavier sur mobile et corrige le décalage de la fenêtre visible", () => {
    vi.stubGlobal("visualViewport", { offsetLeft: 8, offsetTop: 10 });
    const { input, focus, globe, select } = setup({ isKeyboardMode: true });
    const tap = pointer("touch");
    input.handlePointerDown(tap);
    input.handlePointerUp(tap);
    expect(tap.preventDefault).toHaveBeenCalled();
    expect(focus).toHaveBeenCalled();
    expect(globe.toGlobeCoords).toHaveBeenCalledWith(48, 40);
    expect(select).toHaveBeenCalledWith("France");
  });
  it("ignore un appui long et un déplacement tactile sans décaler le globe", () => {
    const { input, wrapper, select, globe } = setup();
    input.handlePointerDown(pointer("touch"));
    vi.advanceTimersByTime(650);
    input.handlePointerUp(pointer("touch"));
    input.handlePointerDown(pointer("touch"));
    input.handlePointerMove(pointer("touch", 150));
    vi.advanceTimersByTime(20);
    expect(wrapper.style.getPropertyValue("--globe-nudge-x")).toBe("0px");
    input.handlePointerUp(pointer("touch", 150));
    expect(globe.toGlobeCoords).not.toHaveBeenCalled();
    expect(select).not.toHaveBeenCalled();
  });
  it("borne le déplacement à la souris puis annule la dernière image au relâchement", () => {
    const { input, wrapper, select, focus } = setup();
    input.handlePointerDown(pointer("mouse"));
    input.handlePointerMove(pointer("mouse", 100));
    input.handlePointerMove(pointer("mouse", 700, -500));
    vi.advanceTimersByTime(20);
    expect(wrapper.style.getPropertyValue("--globe-nudge-x")).toBe("16.00px");
    expect(wrapper.style.getPropertyValue("--globe-nudge-y")).toBe("-16.00px");
    input.handlePointerMove(pointer("mouse", 120));
    input.handlePointerUp(pointer("mouse", 120));
    vi.advanceTimersByTime(20);
    expect(wrapper.style.getPropertyValue("--globe-nudge-x")).toBe("0px");
    expect(select).not.toHaveBeenCalled();
    expect(focus).toHaveBeenCalledOnce();
  });
  it("privilégie un micro-État à proximité du stylet puis désélectionne hors du globe", () => {
    const { input, globe, select } = setup({ gameDataMap: { Monaco: { lat: 43.73, lng: 7.42 } } });
    getProjector.mockReturnValueOnce(vi.fn());
    pickNearestByPixels.mockReturnValueOnce({ admin: "Monaco" });
    globe.toGlobeCoords.mockReturnValueOnce({ lat: 43.73, lng: 7.43 }).mockReturnValueOnce(null);
    for (let i = 0; i < 2; i++) {
      input.handlePointerDown(pointer("pen"));
      input.handlePointerUp(pointer("pen"));
    }
    expect(select.mock.calls).toEqual([["Monaco"], [null]]);
  });
  it("sélectionne un cours d'eau sur son tracé puis efface la sélection loin du tracé", () => {
    const { input, select } = setup({
      mode: "rivers_mountains",
      isRiversMountainsMode: true,
      gameDataMap: {
        Seine: {
          path: [
            [49, 0],
            [49, 3],
          ],
        },
      },
    });
    input.selectCountryAtLngLat(1, 49);
    input.selectCountryAtLngLat(20, 20);
    expect(select.mock.calls).toEqual([["Seine"], [null]]);
  });
  it("ignore une entité inconnue et permet de vider la sélection en cliquant sur le fond", () => {
    const { input, select } = setup();
    input.handleGlobeClick({ admin: "Unknown" });
    input.handleGlobeClick({ admin: "France" });
    input.handleBackgroundClick();
    expect(select.mock.calls).toEqual([["France"], [null]]);
  });
});
