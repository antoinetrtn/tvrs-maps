import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { GLITCH_EFFECT_SETTINGS } from "../../config/designSystem";
import { getActiveModeConfig } from "../../config/gameConfig";
import { BREAKPOINTS, getDataPanelLayoutWidth } from "../../config/gameConstants";
import { bindCameraTestGlobe } from "../../dev/cameraTestHook";
import { bindSwitchTraceGlobe } from "../../dev/switchTrace";
import usePrefersReducedMotion from "../../hooks/usePrefersReducedMotion";
import { createZoomHapticTracker, primeHapticsOnUserGesture } from "../../utils/haptics";
import {
  cancelGlobePovTween,
  getGlobeMinAltitude,
  GLOBE_MAX_ALTITUDE,
  GLOBE_MIN_ALTITUDE,
  isGlobePovTweenActive,
  readClampedGlobePov,
  REGIONAL_MIN_ALTITUDE,
  setGlobeMinAltitude,
  syncCameraMapProjection,
  syncGlobeCameraAndZoomLimits,
  syncGlobeControlsForAltitude,
} from "../render/globeAltitude";
import { beginHomeCardFly, isHomeCardFlyActive } from "../render/homeCardFly";
import { polygonGlitchUniforms } from "../render/polygonGlitchShader";
import { setSelectionOutlineDpr } from "../render/selectionOutline";
import {
  applyIdleCameraPointOfView,
  flyGlobeCamera,
  getCustomModePointOfView,
  getHomeCardPointOfView,
  getKeyboardShift,
  handleSelectedCountryCamera,
} from "./cameraTargetBuilder";
import { CAMERA_MS, cameraDuration } from "./cameraTiming";
import { useHomeDialFrame } from "./useHomeDialFrame";

export { getKeyboardShift };

const ORBIT_POLE_GUARD_ANGLE = 0.005;
const MAX_GLOBE_PIXEL_RATIO = 2;

const readGlobeAltitude = (globe) => {
  try {
    return globe?.pointOfView?.()?.altitude;
  } catch {
    return undefined;
  }
};

const createOrbitControlHandlers = (ctx) => {
  const { globeEl, controls, isInteractingRef, isMobileRef, isRegionalMapRef } = ctx;
  const { isHomeScreen, setZoomLevel, setCameraPOV, zoomHapticTracker } = ctx;
  const changeHandler = () => {
    const currentAlt = readGlobeAltitude(globeEl.current);
    syncGlobeControlsForAltitude(controls, currentAlt, {
      isMobile: isMobileRef.current,
      isRegionalMap: isRegionalMapRef.current,
    });
    syncCameraMapProjection(globeEl.current, currentAlt);
    if (zoomHapticTracker && isInteractingRef.current && !isGlobePovTweenActive()) {
      zoomHapticTracker.onAltitudeChange(currentAlt, {
        minAltitude: getGlobeMinAltitude(),
        maxAltitude: GLOBE_MAX_ALTITUDE,
      });
    }
    if (isInteractingRef.current && !ctx.learn) return;
    if (isHomeCardFlyActive()) return;
    const pov = readClampedGlobePov(globeEl.current);
    if (!pov) return;
    setZoomLevel((prev) =>
      Math.abs(prev - pov.altitude) > (ctx.learn ? 0.015 : 0.08) ? pov.altitude : prev
    );
    setCameraPOV((prev) => {
      const threshold = ctx.learn ? Math.min(1, pov.altitude * 0.75) : isHomeScreen ? 15 : 10;
      return Math.abs(prev.lat - pov.lat) > threshold || Math.abs(prev.lng - pov.lng) > threshold
        ? { lat: pov.lat, lng: pov.lng }
        : prev;
    });
  };

  const startHandler = () => {
    isInteractingRef.current = true;
    beginHomeCardFly(0);
    cancelGlobePovTween(globeEl.current);
  };

  const endHandler = () => {
    isInteractingRef.current = false;
    zoomHapticTracker?.clearZoomGesture();
    const pov = readClampedGlobePov(globeEl.current);
    if (!pov) return;
    setZoomLevel(pov.altitude);
    setCameraPOV((prev) =>
      prev.lat === pov.lat && prev.lng === pov.lng ? prev : { lat: pov.lat, lng: pov.lng }
    );
  };

  return { changeHandler, startHandler, endHandler };
};

export function useGlobeCamera(props) {
  const { globeEl, selectedCountry, shouldAutoRotate, viewport, isHomeScreen } = props;
  const { isKeyboardMode, isEndScreen, learnSubMode, gameDataMap, perfProfile } = props;
  const { isPanelOpen = false, mode = "countries", cameraMode } = props;
  const modeForCamera = cameraMode ?? mode;
  const [zoomLevel, setZoomLevel] = useState(2.5);
  const [cameraPOV, setCameraPOV] = useState({ lat: 0, lng: 0 });

  const lastTargetRef = useRef(null),
    wasHomeScreenRef = useRef(isHomeScreen);
  const isInteractingRef = useRef(false),
    isRegionalMapRef = useRef(false);
  const previousSelectedCountryRef = useRef(null),
    previousModeKeyRef = useRef(null);
  const wasEndScreenRef = useRef(false);
  const reducedMotion = usePrefersReducedMotion();
  const isRegionalMap = Boolean(getActiveModeConfig(modeForCamera, learnSubMode)?.bounds);
  isRegionalMapRef.current = isRegionalMap;
  const isMobileRef = useRef(false);
  isMobileRef.current = Boolean(perfProfile?.isMobile);
  const zoomHapticTrackerRef = useRef(null);
  zoomHapticTrackerRef.current ||= createZoomHapticTracker();

  useEffect(() => {
    if (isRegionalMap) {
      setGlobeMinAltitude(REGIONAL_MIN_ALTITUDE);
    } else if (!isGlobePovTweenActive() && !isHomeCardFlyActive()) {
      setGlobeMinAltitude(GLOBE_MIN_ALTITUDE);
    } else {
      const raiseId = setTimeout(() => setGlobeMinAltitude(GLOBE_MIN_ALTITUDE), CAMERA_MS.home);
      const controls = globeEl.current?.controls?.();
      if (controls) {
        syncGlobeCameraAndZoomLimits(globeEl.current, controls);
        syncGlobeControlsForAltitude(controls, readGlobeAltitude(globeEl.current), {
          isMobile: isMobileRef.current,
          isRegionalMap,
        });
      }
      return () => clearTimeout(raiseId);
    }
    const controls = globeEl.current?.controls?.();
    if (!controls) return;
    syncGlobeCameraAndZoomLimits(globeEl.current, controls);
    syncGlobeControlsForAltitude(controls, readGlobeAltitude(globeEl.current), {
      isMobile: isMobileRef.current,
      isRegionalMap,
    });
    if (!isRegionalMap) readClampedGlobePov(globeEl.current);
  }, [isRegionalMap, globeEl]);

  useEffect(() => {
    let controlsRef = null,
      domRef = null;
    let changeHandler = null,
      startHandler = null,
      endHandler = null;
    let wheelHandler = null,
      touchZoomHandler = null;

    let retryTimer = null;
    const attachControlsAndListeners = (attempt = 0) => {
      if (!globeEl.current) return;
      try {
        const renderer = globeEl.current.renderer?.();
        if (renderer) {
          const pixelRatio = Math.min(perfProfile?.pixelRatio || 1, MAX_GLOBE_PIXEL_RATIO);
          if (renderer.getPixelRatio() !== pixelRatio) renderer.setPixelRatio(pixelRatio);
          renderer.sortObjects = true;
          if (import.meta.env.PROD) renderer.debug.checkShaderErrors = false;
          polygonGlitchUniforms.uPixelScale.value =
            GLITCH_EFFECT_SETTINGS.referencePixelRatio / pixelRatio;
          setSelectionOutlineDpr(pixelRatio);
        }
        const controls = globeEl.current.controls?.();
        if (controls) {
          controlsRef = controls;
          controls.autoRotate =
            shouldAutoRotate || (isHomeScreen && !isRegionalMap && !reducedMotion);
          controls.autoRotateSpeed = 0.3;
          controls.enableZoom = true;
          // OrbitControls accumulates auto-rotation in its damping buffer.
          // Letting it coast through the next zoom can push France off screen.
          controls.enableDamping = !controls.autoRotate;
          controls.dampingFactor = perfProfile?.isMobile ? 0.12 : 0.08;
          controls.minPolarAngle = ORBIT_POLE_GUARD_ANGLE;
          controls.maxPolarAngle = Math.PI - ORBIT_POLE_GUARD_ANGLE;
          syncGlobeCameraAndZoomLimits(globeEl.current, controls);
          syncGlobeControlsForAltitude(controls, readGlobeAltitude(globeEl.current), {
            isMobile: Boolean(perfProfile?.isMobile),
            isRegionalMap: isRegionalMapRef.current,
          });
          const zoomHapticTracker = zoomHapticTrackerRef.current;
          ({ changeHandler, startHandler, endHandler } = createOrbitControlHandlers({
            globeEl,
            controls,
            isInteractingRef,
            isMobileRef,
            isRegionalMapRef,
            isHomeScreen,
            learn: mode === "learn",
            setZoomLevel,
            setCameraPOV,
            zoomHapticTracker,
          }));
          controls.addEventListener("change", changeHandler);
          controls.addEventListener("start", startHandler);
          controls.addEventListener("end", endHandler);
          domRef = controls.domElement || globeEl.current.renderer?.()?.domElement;
          if (domRef?.addEventListener) {
            wheelHandler = (e) => zoomHapticTracker?.onWheelDelta(e?.deltaY);
            touchZoomHandler = (e) => {
              if (e?.type === "touchstart") primeHapticsOnUserGesture();
              const t = e?.touches;
              if ((t?.length ?? 0) >= 2) {
                zoomHapticTracker?.onPinchDistance(
                  Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)
                );
              }
            };
            domRef.addEventListener("wheel", wheelHandler, { passive: true });
            domRef.addEventListener("touchstart", touchZoomHandler, { passive: true });
            domRef.addEventListener("touchmove", touchZoomHandler, { passive: true });
          }
          syncGlobeCameraAndZoomLimits(globeEl.current, controlsRef);
        } else if (attempt < 15) {
          retryTimer = setTimeout(() => attachControlsAndListeners(attempt + 1), 60);
        }
      } catch {}
    };
    attachControlsAndListeners(0);

    return () => {
      if (retryTimer != null) clearTimeout(retryTimer);
      try {
        controlsRef?.removeEventListener("change", changeHandler);
        controlsRef?.removeEventListener("start", startHandler);
        controlsRef?.removeEventListener("end", endHandler);
        domRef?.removeEventListener("wheel", wheelHandler);
        domRef?.removeEventListener("touchstart", touchZoomHandler);
        domRef?.removeEventListener("touchmove", touchZoomHandler);
      } catch {}
    };
  }, [
    shouldAutoRotate,
    perfProfile?.pixelRatio,
    perfProfile?.isMobile,
    isHomeScreen,
    mode,
    isRegionalMap,
    reducedMotion,
    globeEl,
  ]);

  useEffect(
    () => () => {
      beginHomeCardFly(0);
    },
    []
  );

  // One stable render surface for both the sky and the globe. A keyboard
  // changes the visible crop, not the aspect ratio used to frame a region.
  const mobile = viewport.width < BREAKPOINTS.desktop;
  const globeHeight = viewport.sceneHeight ?? viewport.height;
  const globeWidth = Math.max(320, Math.round(viewport.width));

  // Layout effect so a home card click starts the camera fly before paint / layer work.
  useLayoutEffect(() => {
    // The result animation owns the camera while the mobile keyboard closes.
    const replay = wasEndScreenRef.current && !isEndScreen;
    wasEndScreenRef.current = isEndScreen;
    if (props.printing) {
      beginHomeCardFly(0);
      return;
    }
    if (globeEl.current) {
      bindCameraTestGlobe(globeEl.current);
      bindSwitchTraceGlobe(globeEl.current);
    }
    const leavingHome = !isHomeScreen && wasHomeScreenRef.current;
    const opening =
      leavingHome || replay || (props.matchOpening && !previousSelectedCountryRef.current);
    const selectionChanged = opening || selectedCountry !== previousSelectedCountryRef.current;
    const frame = { ...viewport, height: globeHeight };
    const customPOV = getCustomModePointOfView(modeForCamera, learnSubMode, frame, isPanelOpen);
    // Only the visible mode owns the home camera, never the delayed mesh commit.
    const modeKey = isHomeScreen
      ? `home|${isRegionalMap ? modeForCamera : "world"}|${viewport.width}|${viewport.height}`
      : `${modeForCamera}|${learnSubMode}`;
    const initial = previousModeKeyRef.current == null;
    const modeChanged = previousModeKeyRef.current !== modeKey;
    previousModeKeyRef.current = modeKey;
    const camMs = (ms) => cameraDuration(ms, reducedMotion);
    if (modeChanged || (!isHomeScreen && selectionChanged)) {
      beginHomeCardFly(0);
      if (leavingHome) cancelGlobePovTween(globeEl.current);
    }
    const syncPose = () => {
      const pov = readClampedGlobePov(globeEl.current);
      if (!pov) return;
      setZoomLevel(pov.altitude);
      setCameraPOV({ lat: pov.lat, lng: pov.lng });
    };
    if (isHomeScreen && modeChanged && globeEl.current) {
      if (isRegionalMap) setGlobeMinAltitude(REGIONAL_MIN_ALTITUDE);
      const target = getHomeCardPointOfView({
        mode: modeForCamera,
        learnSubMode,
        viewport,
        isPanelOpen,
      });
      const ms = initial ? 0 : camMs(CAMERA_MS.home);
      lastTargetRef.current = target;
      flyGlobeCamera(globeEl.current, target, ms, syncPose);
    } else if (!isHomeScreen && selectedCountry && globeEl.current) {
      handleSelectedCountryCamera({
        globeEl,
        selectedCountry,
        opening,
        syncPose,
        previousSelectedCountry: opening ? null : previousSelectedCountryRef.current,
        gameDataMap,
        customPOV,
        selectionChanged,
        props,
        lastTargetRef,
        isInteractingRef,
        isHomeScreen,
        perfProfile,
        camMs,
      });
    } else if (
      (selectionChanged || modeChanged || isHomeScreen !== wasHomeScreenRef.current) &&
      globeEl.current &&
      !isHomeScreen
    ) {
      applyIdleCameraPointOfView({
        learn: mode === "learn",
        globeEl,
        viewport,
        isEndScreen,
        isHomeScreen,
        customPOV,
        wasHomeScreen: wasHomeScreenRef.current,
      });
      lastTargetRef.current = null;
    }

    wasHomeScreenRef.current = isHomeScreen;
    previousSelectedCountryRef.current = selectedCountry;

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    selectedCountry,
    viewport.width,
    viewport.height,
    globeHeight,
    props.printing,
    props.matchOpening,
    isHomeScreen,
    perfProfile,
    isKeyboardMode,
    isEndScreen,
    gameDataMap,
    mode,
    cameraMode,
    learnSubMode,
    isPanelOpen,
    globeEl,
  ]);

  const panelLayoutWidth =
    isPanelOpen && !isHomeScreen && viewport.width >= BREAKPOINTS.desktop
      ? getDataPanelLayoutWidth(viewport.width)
      : 0;
  const worldHome = isHomeScreen && !isRegionalMap;
  const homeFrame = useHomeDialFrame(
    worldHome,
    globeWidth,
    globeHeight,
    worldHome
      ? getHomeCardPointOfView({ mode: modeForCamera, learnSubMode, viewport, isPanelOpen })
          .altitude
      : 0
  );
  const globePanelShift = {
    diameter: homeFrame?.diameter,
    // A small optical zoom keeps the target legible without changing the
    // orbit distance chosen by the player or accumulating zoom on each focus.
    zoom:
      homeFrame?.zoom ?? (isKeyboardMode && !isHomeScreen && selectedCountry && mobile ? 1.1 : 1),
    x: panelLayoutWidth > 0 ? -panelLayoutWidth / 2 : 0,
    y:
      isHomeScreen && (worldHome || viewport.width <= BREAKPOINTS.mobile)
        ? (homeFrame?.y ?? -Math.round(viewport.height * (viewport.height > 500 ? 0.126 : 0.06)))
        : getKeyboardShift({
            viewport,
            isKeyboardMode,
            isHomeScreen,
            canvasHeight: globeHeight,
          }),
  };
  const homeGlobeOffset = globeWidth > BREAKPOINTS.mobile ? Math.round(globeWidth * 0.14) : 0;
  const globeRenderWidth = globeWidth + homeGlobeOffset * 2;

  return {
    zoomLevel,
    cameraPOV,
    globeRenderWidth,
    globeWidth,
    globeHeight,
    homeGlobeOffset,
    globePanelShift,
  };
}
