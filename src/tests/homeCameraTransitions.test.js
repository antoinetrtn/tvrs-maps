import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { getHomeCardPointOfView } from "../globe/hooks/cameraTargetBuilder";
import { CAMERA_MS } from "../globe/hooks/cameraTiming";
import { getHomeDesktopPov } from "../globe/hooks/homePov";
import { useGlobeCamera } from "../globe/hooks/useGlobeCamera";
import { isHomeCardFlyActive } from "../globe/render/homeCardFly";

const createMockGlobe = (initialPov = { lat: 16, lng: 28, altitude: 1.6 }) => {
  let currentPov = { ...initialPov };
  const pointOfView = vi.fn((pov, _ms) => {
    if (pov) {
      currentPov = { ...pov };
      return undefined;
    }
    return currentPov;
  });
  return {
    current: {
      pointOfView,
      controls: () => ({ addEventListener: vi.fn(), removeEventListener: vi.fn() }),
      renderer: () => ({
        getPixelRatio: () => 1,
        setPixelRatio: vi.fn(),
        debug: {},
      }),
    },
  };
};

describe("useGlobeCamera home mode transitions", () => {
  const viewport = { width: 1440, height: 900 };

  it("keeps the home focus in Learn and preserves close zoom on the first pick", () => {
    const globeEl = createMockGlobe();
    const gameDataMap = { France: { lat: 48.86, lng: 2.35 } };
    const { rerender } = renderHook(
      (props) => useGlobeCamera({ globeEl, viewport, gameDataMap, ...props }),
      {
        initialProps: { isHomeScreen: true, mode: "countries" },
      }
    );
    globeEl.current.pointOfView({ lat: 47, lng: 1, altitude: 3 });
    rerender({ isHomeScreen: false, mode: "learn" });
    expect(globeEl.current.pointOfView()).toEqual({ lat: 47, lng: 1, altitude: 1.05 });
    globeEl.current.pointOfView({ lat: 47, lng: 1, altitude: 0.35 });
    rerender({ isHomeScreen: false, mode: "learn", selectedCountry: "France" });
    expect(globeEl.current.pointOfView()).toEqual({ ...gameDataMap.France, altitude: 0.35 });
  });

  it("targets world home desktop POV when idle in world mode on home screen", () => {
    const globeEl = createMockGlobe();
    renderHook(() =>
      useGlobeCamera({
        globeEl,
        selectedCountry: null,
        shouldAutoRotate: false,
        viewport,
        isHomeScreen: true,
        mode: "capitals",
        gameDataMap: {},
      })
    );

    const expectedWorldPov = getHomeDesktopPov(viewport);
    expect(globeEl.current.pointOfView).toHaveBeenCalledWith(
      expect.objectContaining({
        lat: expectedWorldPov.lat,
        lng: expectedWorldPov.lng,
      }),
      expect.any(Number)
    );
  });

  it("targets France customPOV when idle in departments mode on home screen, not world POV", () => {
    const globeEl = createMockGlobe();
    renderHook(() =>
      useGlobeCamera({
        globeEl,
        selectedCountry: null,
        shouldAutoRotate: false,
        viewport,
        isHomeScreen: true,
        mode: "departments",
        gameDataMap: {},
      })
    );

    // Targets France bounds centroid (lat: 46.2, lng: 2.2)
    expect(globeEl.current.pointOfView).toHaveBeenCalledWith(
      expect.objectContaining({
        lat: expect.closeTo(46.2, 1),
        lng: expect.closeTo(2.2, 1),
      }),
      expect.any(Number)
    );

    // Must NEVER send the camera to the zoomed out world desktop view
    const worldPov = getHomeDesktopPov(viewport);
    expect(globeEl.current.pointOfView).not.toHaveBeenCalledWith(
      expect.objectContaining({
        lat: worldPov.lat,
        lng: worldPov.lng,
      }),
      expect.any(Number)
    );
  });

  it("targets USA customPOV when idle in US states mode on home screen, not world POV", () => {
    const globeEl = createMockGlobe();
    renderHook(() =>
      useGlobeCamera({
        globeEl,
        selectedCountry: null,
        shouldAutoRotate: false,
        viewport,
        isHomeScreen: true,
        mode: "us_states",
        gameDataMap: {},
      })
    );

    // Targets USA bounds centroid (lat: 36.95, lng: -95.85)
    expect(globeEl.current.pointOfView).toHaveBeenCalledWith(
      expect.objectContaining({
        lat: expect.closeTo(36.95, 1),
        lng: expect.closeTo(-95.85, 1),
      }),
      expect.any(Number)
    );
  });

  it("targets regional customPOV directly when switching modes with an old unmapped selectedCountry", () => {
    const globeEl = createMockGlobe();
    let mode = "capitals";
    const selectedCountry = "Japan";
    let gameDataMap = {
      Japan: { lat: 36.2, lng: 138.25 },
    };

    const { rerender } = renderHook(() =>
      useGlobeCamera({
        globeEl,
        selectedCountry,
        shouldAutoRotate: false,
        viewport,
        isHomeScreen: true,
        mode,
        gameDataMap,
      })
    );

    // Switch to departments before selectedCountry state updates to a department.
    // gameDataMap is now departmentsDataMap where "Japan" does not exist.
    mode = "departments";
    gameDataMap = {
      "01": { lat: 46.2, lng: 5.2 },
    };
    rerender();

    // Must target France directly instead of falling back to zoomed-out world POV
    expect(globalThis.__TVRS_CAMERA_TEST__).toMatchObject({
      target: { lat: expect.closeTo(46.2, 1), lng: expect.closeTo(2.2, 1) },
      durationMs: CAMERA_MS.home,
    });
  });
});

describe("getHomeCardPointOfView", () => {
  it("returns France / USA / world framing for each home mode", () => {
    const desktop = { width: 1440, height: 900 };
    const mobile = { width: 390, height: 844 };
    const frDesktop = getHomeCardPointOfView({
      mode: "departments",
      learnSubMode: "departments",
      viewport: desktop,
      isPanelOpen: false,
    });
    expect(frDesktop.lat).toBeCloseTo(46.2, 1);
    expect(frDesktop.lng).toBeCloseTo(2.2, 1);

    const frMobile = getHomeCardPointOfView({
      mode: "departments",
      learnSubMode: "departments",
      viewport: mobile,
      isPanelOpen: false,
    });
    expect(frMobile.lat).toBeCloseTo(frDesktop.lat, 1);
    expect(frMobile.lng).toBeCloseTo(2.2, 1);

    const us = getHomeCardPointOfView({
      mode: "us_states",
      learnSubMode: "us_states",
      viewport: desktop,
      isPanelOpen: false,
    });
    expect(us.lat).toBeCloseTo(36.95, 1);
    expect(us.lng).toBeCloseTo(-95.85, 1);

    const worldDesktop = getHomeCardPointOfView({
      mode: "countries",
      learnSubMode: "countries",
      viewport: desktop,
      isPanelOpen: false,
    });
    expect(worldDesktop).toEqual(getHomeDesktopPov(desktop));

    const worldMobile = getHomeCardPointOfView({
      mode: "capitals",
      learnSubMode: "countries",
      viewport: mobile,
      isPanelOpen: false,
    });
    expect(worldMobile).toEqual({ lat: 18, lng: 20, altitude: 4 });
  });
});

describe("home card camera fly duration and interruption", () => {
  const viewport = { width: 1440, height: 900 };

  const createTweenGlobe = (initialPov = { lat: 16, lng: 28, altitude: 1.6 }) => {
    let currentPov = { ...initialPov };
    const pointOfView = vi.fn((pov, ms) => {
      if (!pov) return { ...currentPov };
      if (!ms) {
        currentPov = { ...pov };
        return undefined;
      }
      // In-flight tween: do not snap current to the target.
      return undefined;
    });
    return { current: { pointOfView }, _setCurrent: (p) => (currentPov = { ...p }) };
  };

  it("keeps a single flight when the delayed layer and its showcase target arrive", () => {
    const globeEl = createMockGlobe();
    const props = {
      globeEl,
      viewport,
      isHomeScreen: true,
      mode: "countries",
      cameraMode: "countries",
      learnSubMode: "countries",
      gameDataMap: {},
    };
    const { rerender } = renderHook(() => useGlobeCamera(props));
    globeEl.current.pointOfView.mockClear();
    props.cameraMode = "capitals";
    rerender();
    expect(globeEl.current.pointOfView.mock.calls.filter(([p]) => p)).toHaveLength(0);
    const before = globalThis.__TVRS_CAMERA_TEST__.flights.length;
    props.cameraMode = "departments";
    rerender();
    props.mode = props.learnSubMode = "departments";
    props.selectedCountry = "75";
    props.gameDataMap = { 75: { lat: 48.86, lng: 2.35 } };
    rerender();
    const flights = globalThis.__TVRS_CAMERA_TEST__.flights.slice(before);
    expect(flights).toHaveLength(1);
    expect(flights[0].target.lat).toBeCloseTo(46.2, 1);
  });

  it("allows a game to take over an unfinished home flight even for the same selection", () => {
    const globeEl = createMockGlobe();
    const props = {
      globeEl,
      viewport,
      mode: "departments",
      isHomeScreen: true,
      gameDataMap: { Japan: { lat: 36.2, lng: 138.25 } },
      selectedCountry: "Japan",
    };
    const { rerender } = renderHook(() => useGlobeCamera(props));
    props.mode = "countries";
    rerender();
    props.isHomeScreen = false;
    rerender();
    expect(globalThis.__TVRS_CAMERA_TEST__).toMatchObject({
      target: { lat: 36.2, lng: 138.25, altitude: 1.8 },
      durationMs: CAMERA_MS.gameStart,
    });
    expect(globeEl.current.pointOfView().lat).toBeCloseTo(46.2, 1);
  });

  it("uses the shorter desktop move only when leaving the country just found", () => {
    const props = {
      globeEl: createMockGlobe(),
      viewport,
      isHomeScreen: false,
      selectedCountry: "France",
      gameDataMap: { France: { lat: 46, lng: 2 }, Belgium: { lat: 51, lng: 4 } },
    };
    const { rerender } = renderHook(() => useGlobeCamera(props));
    props.justFound = "France";
    props.selectedCountry = "Belgium";
    rerender();
    expect(globalThis.__TVRS_CAMERA_TEST__).toMatchObject({
      target: { lng: 4 },
      durationMs: CAMERA_MS.afterAnswerDesktop,
    });
    props.selectedCountry = "France";
    rerender();
    expect(globalThis.__TVRS_CAMERA_TEST__.durationMs).toBe(CAMERA_MS.select);
  });

  it("lets a new answer interrupt the approach and replays even with the same target", () => {
    const globeEl = createMockGlobe();
    const props = {
      globeEl,
      viewport,
      mode: "countries",
      isHomeScreen: true,
      isEndScreen: false,
      selectedCountry: null,
      gameDataMap: { Japan: { lat: 36, lng: 138 }, France: { lat: 46, lng: 2 } },
    };
    const { rerender } = renderHook(() => useGlobeCamera(props));
    props.isHomeScreen = false;
    props.selectedCountry = "Japan";
    rerender();
    expect(isHomeCardFlyActive()).toBe(true);
    props.selectedCountry = "France";
    rerender();
    expect(isHomeCardFlyActive()).toBe(false);
    expect(globalThis.__TVRS_CAMERA_TEST__).toMatchObject({
      target: { lng: 2 },
      durationMs: CAMERA_MS.select,
    });
    props.printing = props.isEndScreen = true;
    rerender();
    props.printing = props.isEndScreen = false;
    rerender();
    expect(globalThis.__TVRS_CAMERA_TEST__).toMatchObject({
      target: { lng: 2 },
      durationMs: CAMERA_MS.gameStart,
    });
  });

  it("flies to France with a non-zero home duration when switching from world", () => {
    const globeEl = createMockGlobe({ lat: 16, lng: 28, altitude: 1.6 });
    let mode = "countries";
    const { rerender } = renderHook(() =>
      useGlobeCamera({
        globeEl,
        selectedCountry: null,
        shouldAutoRotate: false,
        viewport,
        isHomeScreen: true,
        mode,
        gameDataMap: {},
      })
    );
    globeEl.current.pointOfView.mockClear();
    mode = "departments";
    rerender();
    expect(globalThis.__TVRS_CAMERA_TEST__).toMatchObject({
      target: { lat: expect.closeTo(46.2, 1), lng: expect.closeTo(2.2, 1) },
      durationMs: CAMERA_MS.home,
    });
  });

  it("retargets from the current pose when a second card change interrupts the fly", () => {
    const globeEl = createTweenGlobe({ lat: 16, lng: 28, altitude: 1.6 });
    let mode = "countries";
    const { rerender } = renderHook(() =>
      useGlobeCamera({
        globeEl,
        selectedCountry: null,
        shouldAutoRotate: false,
        viewport,
        isHomeScreen: true,
        mode,
        gameDataMap: {},
      })
    );
    mode = "departments";
    rerender();
    // Mid-fly pose (still over the Atlantic, not yet France).
    const mid = { lat: 30, lng: -20, altitude: 1.2 };
    globeEl._setCurrent(mid);
    globeEl.current.pointOfView.mockClear();
    mode = "us_states";
    rerender();
    expect(globalThis.__TVRS_CAMERA_TEST__).toMatchObject({
      target: { lat: expect.closeTo(36.95, 1), lng: expect.closeTo(-95.85, 1) },
      durationMs: CAMERA_MS.home,
    });
    expect(globeEl.current.pointOfView()).toEqual(mid);
  });
});

describe("mobile keyboard during a regional game", () => {
  it("keeps the first department's altitude on open and close, even during the approach", () => {
    const globeEl = createMockGlobe();
    const props = {
      globeEl,
      mode: "departments",
      selectedCountry: "75",
      gameDataMap: { 75: { lat: 48.86, lng: 2.35 } },
      isHomeScreen: false,
      perfProfile: { isMobile: true },
    };
    const { result, rerender } = renderHook(
      (open) =>
        useGlobeCamera({
          ...props,
          viewport: { width: 390, height: open ? 480 : 844, sceneHeight: 844 },
          isKeyboardMode: open,
        }),
      { initialProps: false }
    );
    const first = globeEl.current.pointOfView();
    rerender(true);
    expect(globeEl.current.pointOfView().altitude).toBeCloseTo(first.altitude);
    expect(result.current.globePanelShift).toMatchObject({ y: -182, zoom: 1.1 });
    rerender(false);
    expect(globeEl.current.pointOfView()).toEqual(first);
    expect(result.current.globePanelShift).toMatchObject({ y: 0, zoom: 1 });
  });
});

describe("opening camera on a phone", () => {
  const base = {
    mode: "countries",
    viewport: { width: 390, height: 844 },
    perfProfile: { isMobile: true },
    gameDataMap: { Japan: { lat: 36.2, lng: 138.25 } },
  };

  it("goes straight to the selected country with reduced motion", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    try {
      const globeEl = createMockGlobe();
      const { rerender } = renderHook(
        (home) =>
          useGlobeCamera({
            ...base,
            globeEl,
            isHomeScreen: home,
            selectedCountry: home ? null : "Japan",
          }),
        { initialProps: true }
      );
      rerender(false);
      expect(isHomeCardFlyActive()).toBe(false);
      expect(globeEl.current.pointOfView()).toMatchObject({ lng: 138.25, altitude: 2.35 });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("keeps the first altitude when the keyboard appears and lands on the visible centre", () => {
    vi.useFakeTimers();
    try {
      const globeEl = createMockGlobe();
      const props = { ...base, globeEl, isHomeScreen: true, selectedCountry: null };
      const { rerender } = renderHook(() => useGlobeCamera(props));
      props.isHomeScreen = false;
      props.selectedCountry = "Japan";
      rerender();
      act(() => vi.advanceTimersByTime(180));
      props.isKeyboardMode = true;
      props.viewport = { width: 390, height: 480, sceneHeight: 844 };
      const mid = globeEl.current.pointOfView();
      rerender();
      expect(globeEl.current.pointOfView()).toEqual(mid);
      act(() => vi.advanceTimersByTime(1000));
      expect(globeEl.current.pointOfView()).toEqual({ lat: 36.2, lng: 138.25, altitude: 2.35 });
    } finally {
      vi.useRealTimers();
    }
  });
});
