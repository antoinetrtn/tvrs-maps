import { getActiveModeConfig } from "../../config/gameConfig";
import {
  BREAKPOINTS,
  GAME_START_VIEW_JITTER_DEG,
  GAME_START_VIEWPOINTS,
} from "../../config/gameConstants";
import { countryDataMap } from "../../data/gameData";
import { riversMountainsDataMap } from "../../data/riversMountainsData";
import { prefersReducedMotion } from "../../hooks/usePrefersReducedMotion";
import { getCanonicalPosition } from "../../utils/utils";
import {
  animateGlobePov,
  CAMERA_FOV_DEG,
  cancelGlobePovTween,
  clampGlobeAltitude,
  computeEffectiveCameraFov,
  frameBoundsAltitude,
  isGlobePovTweenActive,
} from "../render/globeAltitude";
import { beginHomeCardFly, isHomeCardFlyActive, startCameraFlight } from "../render/homeCardFly";
import { CAMERA_MS, cameraDuration, selectCameraDuration } from "./cameraTiming";
import { getHomeDesktopPov } from "./homePov";

const REGIONAL_PICK_ZOOM = 0.6;

const getRandomGameStartView = () => {
  const base = GAME_START_VIEWPOINTS[Math.floor(Math.random() * GAME_START_VIEWPOINTS.length)];
  const jitter = () => (Math.random() * 2 - 1) * GAME_START_VIEW_JITTER_DEG;
  return { lat: base.lat + jitter(), lng: base.lng + jitter() };
};

// The lens narrows at close range. Use the same projection for the
// regional overview and the first target so the map stays legible.
function fitRegionalLens(base) {
  let altitude = base;
  for (let i = 0; i < 5; i++) {
    const fov = computeEffectiveCameraFov(altitude);
    const fit =
      (base * Math.tan((CAMERA_FOV_DEG * Math.PI) / 360)) / Math.tan((fov * Math.PI) / 360);
    altitude = (altitude + fit) / 2;
  }
  return clampGlobeAltitude(altitude);
}

export const getCustomModePointOfView = (mode, learnSubMode, viewport, isPanelOpen) => {
  const config = getActiveModeConfig(mode, learnSubMode);
  if (!config?.viewPoint) return null;
  const isMobile = viewport.width < BREAKPOINTS.mobile;
  if (config.bounds && viewport.width > 0 && viewport.height > 0) {
    const panelFactor = isPanelOpen && viewport.width >= BREAKPOINTS.desktop ? 0.7 : 1;
    const aspect = (viewport.width * panelFactor) / viewport.height;
    const visibleHeight = isMobile ? 0.8 : 1;
    const { latMin, latMax, lngMin, lngMax } = config.bounds;
    return {
      lat: (latMin + latMax) / 2 - (isMobile ? (latMax - latMin) * 0.12 : 0),
      lng: (lngMin + lngMax) / 2,
      altitude: frameBoundsAltitude(config.bounds, aspect, visibleHeight),
    };
  }
  return {
    lat: config.viewPoint.lat,
    lng: config.viewPoint.lng,
    altitude: isMobile ? config.viewPoint.altitude.mobile : config.viewPoint.altitude.desktop,
  };
};

/** Homepage card framing: regional bounds (France / USA) or the default world home POV. */
export const getHomeCardPointOfView = ({ mode, learnSubMode, viewport, isPanelOpen }) => {
  const customPOV = getCustomModePointOfView(mode, learnSubMode, viewport, isPanelOpen);
  if (customPOV) {
    // The deck obscures the bottom of the canvas. Fit the region inside the
    // remaining stage, accounting for the narrower lens at close range.
    const bounds = getActiveModeConfig(mode, learnSubMode).bounds;
    const compact = viewport.width <= BREAKPOINTS.mobile || viewport.height <= 500;
    const base = frameBoundsAltitude(
      bounds,
      viewport.width / viewport.height,
      compact ? 0.51 : 0.68
    );
    // The title and footer now frame a centred stage, even in landscape.
    return {
      ...customPOV,
      lat: (bounds.latMin + bounds.latMax) / 2,
      altitude: fitRegionalLens(base),
    };
  }
  if (viewport.width >= BREAKPOINTS.mobile) return getHomeDesktopPov(viewport);
  const aspect = viewport.width / viewport.height;
  const altitude = clampGlobeAltitude(Math.hypot(1, 2.35 / aspect) - 1);
  return { lat: 18, lng: 20, altitude: Math.max(3.35, altitude) };
};

/** Interruptible fly: stop on the current pose (no snap), then tween to target. */
export const flyGlobeCamera = (globe, target, durationMs, onComplete) => {
  if (!globe || !target) return;
  if (isGlobePovTweenActive()) cancelGlobePovTween(globe);
  if (durationMs > 0) return startCameraFlight(globe, target, durationMs, onComplete);
  beginHomeCardFly(0);
  animateGlobePov(globe, target, 0);
  onComplete?.();
};

export const getKeyboardShift = ({ viewport, isKeyboardMode, isHomeScreen, canvasHeight }) => {
  if (isHomeScreen || !isKeyboardMode || viewport.width >= BREAKPOINTS.desktop) return 0;
  const visibleCenter = (viewport.top || 0) + viewport.height / 2;
  return Math.round(visibleCenter - canvasHeight / 2);
};

function resolveTargetCoordinates({
  data,
  canonical,
  currentPOV,
  preservedAltitude,
  isMobile,
  isKeyboardMode,
  isHomeScreen,
}) {
  const useLat = canonical ? canonical.lat : data?.lat;
  const useLng = canonical ? canonical.lng : data?.lng;
  const isKeyboardOpen = isMobile && isKeyboardMode;
  const occlusionRatio = !isKeyboardOpen && isMobile ? 0.15 : 0;
  const latOffset = isHomeScreen ? 0 : -36 * preservedAltitude * (occlusionRatio * 0.7);

  const isAntarctica =
    data?.iso2 === "AQ" || data?.admin === "Antarctica" || (useLat && useLat <= -80);
  const targetLat = isAntarctica ? -85 : (useLat ?? 0) + latOffset;
  const targetLng =
    isAntarctica && currentPOV && Number.isFinite(currentPOV.lng) ? currentPOV.lng : (useLng ?? 0);

  return { targetLat, targetLng, isAntarctica };
}

function resolveTargetAltitude({
  isAntarctica,
  customPOV,
  isHomeScreen,
  isMobile,
  preservedAltitude,
  fallbackAltitude,
  hasPreviousSelection,
}) {
  let antarcticaAltitude = 1.35;
  if (isHomeScreen) {
    antarcticaAltitude = isMobile ? 2.0 : 1.5;
  } else if (isMobile) {
    antarcticaAltitude = 1.7;
  }

  if (customPOV && !isAntarctica) {
    if (isHomeScreen) {
      return customPOV.altitude;
    }
    if (!hasPreviousSelection) return fallbackAltitude;
    return clampGlobeAltitude(Math.min(preservedAltitude, customPOV.altitude * REGIONAL_PICK_ZOOM));
  }

  if (isAntarctica) {
    return antarcticaAltitude;
  }
  if (!hasPreviousSelection) {
    return Math.min(preservedAltitude, fallbackAltitude);
  }
  return isHomeScreen ? fallbackAltitude : preservedAltitude;
}

function resolveDefaultTargetAltitude(isHomeScreen, isMobile) {
  if (isHomeScreen) {
    return isMobile ? 2.0 : 1.25;
  }
  // Leave a strip of sky between the polar halo and the controls on phones.
  return isMobile ? 2.35 : 1.8;
}

const buildSelectedCountryCameraTarget = (opts) => {
  const { data, viewport, isHomeScreen, isKeyboardMode, customPOV } = opts;
  const { hasPreviousSelection, currentPOV, canonicalPositions = {} } = opts;
  const canonical = canonicalPositions[data?.admin] || getCanonicalPosition(data || {});

  const isMobile = viewport.width < BREAKPOINTS.mobile;
  const customModeAltitude = customPOV ? fitRegionalLens(customPOV.altitude) : null;
  const defaultAltitude = resolveDefaultTargetAltitude(isHomeScreen, isMobile);
  const fallbackAltitude = customModeAltitude ?? defaultAltitude;
  const preservedAltitude =
    hasPreviousSelection && Number.isFinite(currentPOV?.altitude)
      ? currentPOV.altitude
      : fallbackAltitude;

  const { targetLat, targetLng, isAntarctica } = resolveTargetCoordinates({
    data,
    canonical,
    currentPOV,
    preservedAltitude,
    isMobile,
    isKeyboardMode,
    isHomeScreen,
  });

  const altitude = opts.selectionChanged
    ? resolveTargetAltitude({
        isAntarctica,
        customPOV,
        isHomeScreen,
        isMobile,
        preservedAltitude,
        fallbackAltitude,
        hasPreviousSelection,
      })
    : preservedAltitude;

  return {
    lat: targetLat,
    lng: targetLng,
    altitude,
  };
};

export const applyIdleCameraPointOfView = ({
  learn,
  globeEl,
  viewport,
  isEndScreen,
  isHomeScreen,
  customPOV,
  wasHomeScreen,
}) => {
  const reduced = prefersReducedMotion();
  if (isEndScreen) {
    animateGlobePov(
      globeEl.current,
      customPOV || { lat: 20, lng: 0, altitude: viewport.width < BREAKPOINTS.mobile ? 2.2 : 1.8 },
      cameraDuration(CAMERA_MS.endScreen, reduced)
    );
    return;
  }
  if (customPOV) {
    const ms = wasHomeScreen && !isHomeScreen ? CAMERA_MS.gameStart : CAMERA_MS.customPov;
    animateGlobePov(globeEl.current, customPOV, cameraDuration(ms, reduced));
    return;
  }
  if (isHomeScreen) {
    const isMobile = viewport.width < BREAKPOINTS.mobile;
    const targetPov = isMobile ? { lat: 18, lng: 20, altitude: 2.2 } : getHomeDesktopPov(viewport);
    animateGlobePov(globeEl.current, targetPov, cameraDuration(CAMERA_MS.home, reduced));
    return;
  }
  if (wasHomeScreen) {
    if (learn) {
      const { lat, lng, altitude } = globeEl.current.pointOfView();
      animateGlobePov(
        globeEl.current,
        { lat, lng, altitude: Math.min(altitude, 1.05) },
        cameraDuration(CAMERA_MS.gameStart, reduced)
      );
      return;
    }
    const startView = getRandomGameStartView();
    const alt =
      viewport.width < BREAKPOINTS.mobile ? resolveDefaultTargetAltitude(false, true) : 1.35;
    animateGlobePov(
      globeEl.current,
      { ...startView, altitude: alt },
      cameraDuration(CAMERA_MS.gameStart, reduced)
    );
  }
};

export function handleSelectedCountryCamera({
  globeEl,
  selectedCountry,
  previousSelectedCountry,
  gameDataMap,
  customPOV,
  selectionChanged,
  props,
  lastTargetRef,
  isInteractingRef,
  isHomeScreen,
  perfProfile,
  camMs,
  opening,
  syncPose,
}) {
  const data =
    gameDataMap[selectedCountry] ||
    (customPOV ? null : countryDataMap[selectedCountry] || riversMountainsDataMap[selectedCountry]);

  if (data?.lat !== undefined) {
    const hasPreviousSelection = Boolean(previousSelectedCountry);
    // When the keyboard opens mid-flight, keep the destination altitude.
    // A resize is not a second regional pick, even on the first question.
    const pt = lastTargetRef.current;
    const currentPOV =
      !selectionChanged && pt && (isGlobePovTweenActive() || isHomeCardFlyActive())
        ? pt
        : globeEl.current.pointOfView();
    const target =
      props.mode === "learn"
        ? {
            lat: data.lat,
            lng: data.lng,
            altitude: Math.min(currentPOV.altitude, customPOV?.altitude ?? 1.05),
          }
        : buildSelectedCountryCameraTarget({
            ...props,
            data,
            customPOV,
            hasPreviousSelection,
            selectionChanged,
            currentPOV,
          });
    const targetChanged =
      !pt ||
      Math.abs(pt.lat - target.lat) >= 0.001 ||
      Math.abs(pt.lng - target.lng) >= 0.001 ||
      Math.abs(pt.altitude - target.altitude) >= 0.001;
    const onlyViewportNudge =
      !selectionChanged && pt && previousSelectedCountry === selectedCountry && targetChanged;

    if (selectionChanged || (onlyViewportNudge && !isInteractingRef.current)) {
      if (opening || (onlyViewportNudge && isHomeCardFlyActive())) {
        // The soft keyboard can change the visible centre during take-off.
        // Retarget from the current pose without launching a competing tween.
        const ms = opening ? CAMERA_MS.gameStart : CAMERA_MS.nudgeMobile;
        lastTargetRef.current = target;
        flyGlobeCamera(globeEl.current, target, camMs(ms), syncPose);
        return;
      }
      const duration = selectCameraDuration({
        isHomeScreen,
        onlyViewportNudge,
        afterAnswer: hasPreviousSelection && previousSelectedCountry === props.justFound,
        isMobile: Boolean(perfProfile?.isMobile),
      });
      animateGlobePov(globeEl.current, target, camMs(duration));
      lastTargetRef.current = target;
    }
  } else if (customPOV) {
    animateGlobePov(globeEl.current, customPOV, camMs(CAMERA_MS.customPov));
    lastTargetRef.current = customPOV;
  }
}
