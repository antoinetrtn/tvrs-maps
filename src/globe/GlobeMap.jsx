import "./GlobeMap.css";

import React, { useCallback, useEffect, useRef } from "react";
import Globe from "react-globe.gl";

import SpaceBackground from "../components/SpaceBackground";
import {
  getOpaqueThreeColor,
  GLOBE_STYLE,
  GLOBE_TRANSPARENT_BACKGROUND,
} from "../config/designSystem";
import { DEFAULT_LEARN_SUB_MODE, GLITCH_SELECTION_TRANSITION_MS } from "../config/gameConfig";
import { useTranslation } from "../config/i18n";
import { noteGlobeMapRender } from "../dev/switchTrace";
import { resolveEffectiveMode } from "./effectiveMode";
import GlobeDial from "./GlobeDial";
import { useFirstGlobe } from "./hooks/useFirstGlobe";
import { useFoundProgramWarmup, useSelectionProgramWarmup } from "./hooks/useFoundProgramWarmup";
import { useGlobeBoats } from "./hooks/useGlobeBoats";
import { useGlobeCamera } from "./hooks/useGlobeCamera";
import { useGlobeEnvironment } from "./hooks/useGlobeEnvironment";
import { useGlobeGesture } from "./hooks/useGlobeGesture";
import { useGlobeInteractions } from "./hooks/useGlobeInteractions";
import { useGlobeLabels } from "./hooks/useGlobeLabels";
import {
  useGlobeContextLoss,
  useGlobeNativeTouch,
  useGlobeVisibilityPause,
} from "./hooks/useGlobeLifecycle";
import { useGlobeLighting } from "./hooks/useGlobeLighting";
import { useGlobeMapData } from "./hooks/useGlobeMapData";
import { useGlobeMarkers } from "./hooks/useGlobeMarkers";
import { useGlobeMaterial } from "./hooks/useGlobeMaterial";
import { useGlobePanelShift } from "./hooks/useGlobePanelShift";
import { useGlobePolygons } from "./hooks/useGlobePolygons";
import { useGlobeRenderPipeline } from "./hooks/useGlobeRenderPipeline";
import { useGlobeRings } from "./hooks/useGlobeRings";
import { useGlobeSceneAnimation } from "./hooks/useGlobeSceneAnimation";
import { useGlobeSelectionTransition } from "./hooks/useGlobeSelectionTransition";
import { useGlobeShaderWarmup } from "./hooks/useGlobeShaderWarmup";
import { useMicroBeacons } from "./hooks/useMicroBeacons";
import { usePolygonMaterialEviction } from "./hooks/usePolygonMaterialEviction";
import { clearFeatureMask, setFeatureMask } from "./render/featureMask";
import { isGlobeHoverRaycastNeeded } from "./render/pointerRaycast";
import { polygonGlitchUniforms } from "./render/polygonGlitchShader";

// Module-level for a stable identity (an inline arrow rebuilt the lighting rig each render).
const safeOpaqueColor = (c) => getOpaqueThreeColor(c);

const GlobeMap = (props) => {
  noteGlobeMapRender();
  const {
    mode,
    lang,
    countriesData,
    departmentsData = [],
    usStatesData = [],
    foundList,
    onCountrySelect,
    shouldAutoRotate,
    selectedCountry,
    viewport,
    isError,
    isSuccess,
    perfProfile,
    isHomeScreen,
    isKeyboardMode,
    isEndScreen,
    isPerfectScore,
    onPreserveInputFocus,
    globeLightingEnabled = true,
    activeDataMap,
    learnSubMode = DEFAULT_LEARN_SUB_MODE,
    isPanelOpen = false,
    cameraMode,
  } = props;
  const t = useTranslation(lang);

  const localGlobe = useRef();
  const globeEl = props.sceneRef ?? localGlobe;
  const globeContainerRef = useRef(null);
  useGlobeGesture(globeContainerRef, !props.printing);
  const dialRef = useRef(null);
  const globeContentWrapperRef = useRef(null);
  const lastCameraPOVRef = useRef({ lat: 0, lng: 0 });
  const lastZoomRef = useRef(2.5);
  const canonicalRef = useRef({});

  const {
    isDepartmentMode,
    isUsStatesMode,
    isRiversMountainsMode,
    gameDataMap,
    foundSet,
    globeRendererConfig,
  } = useGlobeMapData({
    mode,
    isHomeScreen,
    learnSubMode,
    activeDataMap,
    foundList,
    perfProfile,
  });

  const selectionTransition = useGlobeSelectionTransition(
    selectedCountry,
    mode,
    gameDataMap,
    isHomeScreen
  );

  const {
    selectableFeatureIndex,
    countrySizes,
    countriesWithGeometry,
    canonicalPositions,
    polygonsData,
    modeTransitionRef,
    transitionStep,
    transitionLive,
    effectiveDepartmentMode = isDepartmentMode,
    effectiveUsStatesMode = isUsStatesMode,
  } = useGlobeRenderPipeline({
    globeEl,
    globeLightingEnabled,
    isDepartmentMode,
    isUsStatesMode,
    isHomeScreen,
    isEndScreen,
    countriesData,
    departmentsData,
    usStatesData,
    gameDataMap,
    selectedCountry,
    lastCameraPOVRef,
    lastZoomRef,
    perfProfile,
    canonicalRef,
  });
  const { effectiveMode, effectiveGameDataMap } = resolveEffectiveMode({
    mode,
    gameDataMap,
    effectiveDepartmentMode,
    effectiveUsStatesMode,
  });
  const {
    getPolygonCapMaterial,
    getPolygonSideMaterial,
    getPolygonAltitude,
    getPolygonStrokeWidth,
    getPolygonCurvatureResolution,
    getStablePolygonCurvatureResolution,
    getPolygonCapColorWrapped,
    getPolygonStrokeColorWrapped,
    polygonMaterialCacheRef,
    sharedMaterialsRef,
    REGION_COLORS,
    REGION_COLORS_LABELS,
    UI_COLORS,
    getBaseColorForCountryAndKind,
    lerpColor,
  } = useGlobePolygons({
    mode: effectiveMode,
    globeLightingEnabled,
    perfProfile,
    selectedCountry,
    foundSet,
    foundList,
    conquestOverlay: props.conquestOverlay,
    isHomeScreen,
    isEndScreen,
    isDepartmentMode: effectiveDepartmentMode,
    isUsStatesMode: effectiveUsStatesMode,
    isRiversMountainsMode,
    isPerfectScore,
    isError,
    isSuccess,
    selectionTransition,
    gameDataMap: effectiveGameDataMap,
    modeTransitionRef: isHomeScreen && globeLightingEnabled ? null : modeTransitionRef,
    transitionStep,
  });

  const environment = useGlobeEnvironment(UI_COLORS);
  const {
    updateGlobeLighting,
    styleGlobeGraticules,
    globeLightingRef,
    targetGlowColorRef,
    targetGlowPowerRef,
    targetGlowCoefRef,
  } = useGlobeLighting({
    globeEl,
    globeLightingEnabled,
    UI_COLORS: environment,
    perfProfile,
    safeColor: safeOpaqueColor,
  });

  const {
    zoomLevel,
    cameraPOV,
    globeRenderWidth,
    globeWidth,
    globeHeight,
    homeGlobeOffset,
    globePanelShift,
  } = useGlobeCamera({
    globeEl,
    selectedCountry,
    shouldAutoRotate,
    viewport,
    isHomeScreen,
    printing: props.printing,
    matchOpening: props.matchOpening,
    justFound: props.justFound,
    isKeyboardMode: props.printing ? false : isKeyboardMode,
    isEndScreen,
    learnSubMode,
    gameDataMap,
    perfProfile,
    isPanelOpen,
    mode,
    cameraMode,
    selectionTransition,
    canonicalPositions: canonicalRef.current,
  });

  useGlobePanelShift(globePanelShift, globeContentWrapperRef, globeEl);

  // Stash fresh POV/zoom for next render's renderData call.
  lastCameraPOVRef.current = cameraPOV;
  lastZoomRef.current = zoomLevel;

  const isRegionalMode = isDepartmentMode || isUsStatesMode;

  const {
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
    handlePointerDown,
    handlePointerMove,
    handlePointerLeave,
    handlePointerUp,
    handleBackgroundClick,
  } = useGlobeInteractions({
    globeEl,
    globeContentWrapperRef,
    isHomeScreen,
    isKeyboardMode,
    viewport,
    perfProfile,
    onCountrySelect,
    onPreserveInputFocus,
    mode,
    gameDataMap,
    selectableFeatureIndex,
    isDepartmentMode: isRegionalMode,
    isRiversMountainsMode,
  });

  useGlobeNativeTouch(globeContainerRef, { handleTouchStart, handleTouchMove, handleTouchEnd });
  useGlobeVisibilityPause(globeEl, dialRef);
  // Pixel beacons on every micro-territory (lazy layer, world modes only).
  useMicroBeacons(globeEl, {
    foundList,
    enabled: !isHomeScreen && !isDepartmentMode && !isUsStatesMode && !isRiversMountainsMode,
  });
  useGlobeShaderWarmup(
    globeEl,
    `${mode}|${learnSubMode}|${isHomeScreen}|${isEndScreen}|${selectedCountry}|${isError}|${isSuccess}`,
    // Keep drawing during the automatic move to the next answer.
    { holdFrames: !isHomeScreen && !props.justFound }
  );

  // Life: pixel boats between found coastal countries (lazy, world modes only).
  useGlobeBoats(globeEl, {
    foundList,
    enabled: !isHomeScreen && !isDepartmentMode && !isUsStatesMode && mode !== "learn",
  });

  useSelectionProgramWarmup(globeEl, Boolean(countriesData?.length));

  // First correct answer: link the opaque "success" programs ahead of time.
  useFoundProgramWarmup(globeEl, {
    active: !isHomeScreen && !isEndScreen && Boolean(selectedCountry) && foundList.length === 0,
  });

  // Release per-country ignite/selection materials once no mesh uses them.
  usePolygonMaterialEviction(
    globeEl,
    sharedMaterialsRef,
    polygonMaterialCacheRef,
    `${foundList.length}|${selectedCountry}`
  );

  useEffect(() => {
    polygonGlitchUniforms.uFeatureMode.value = isRiversMountainsMode ? 1.0 : 0.0;
  }, [isRiversMountainsMode]);

  useEffect(() => {
    if (isRiversMountainsMode) {
      setFeatureMask({
        selectedKey: selectedCountry,
        foundKeys: foundSet,
        dataMap: gameDataMap,
      });
    } else {
      clearFeatureMask();
    }
  }, [isRiversMountainsMode, selectedCountry, foundSet, gameDataMap]);

  useEffect(() => {
    return () => {
      clearFeatureMask();
    };
  }, []);

  const { markersData, getPointColorWrapped, getPointRadius, getPointAltitude } = useGlobeMarkers({
    mode,
    isDepartmentMode: isRegionalMode,
    isRiversMountainsMode,
    isHomeScreen,
    isEndScreen,
    selectedCountry,
    foundSet,
    countriesWithGeometry,
    cameraPOV,
    zoomLevel,
    perfProfile,
    UI_COLORS,
    isPerfectScore,
    isError,
    canonicalPositions,
    gameDataMap,
  });

  const { labelsData, createLabelElement, getHtmlAltitude } = useGlobeLabels({
    viewport,
    selectableFeatureIndex,
    mode,
    isHomeScreen,
    isEndScreen,
    isDepartmentMode: isRegionalMode,
    isRiversMountainsMode,
    selectedCountry,
    foundSet,
    foundList,
    cameraPOV,
    zoomLevel,
    perfProfile,
    gameDataMap,
    learnSubMode,
    countrySizes,
    lang,
    isError,
    REGION_COLORS_LABELS,
    UI_COLORS,
    t,
    globeEl,
    isPanelOpen,
    canonicalPositions,
  });

  const {
    ringsData,
    getRingColorWrapped,
    getRingMaxRadiusWrapped,
    getRingSpeedWrapped,
    getRingRepeatWrapped,
    getSelectionEffectAltitude,
  } = useGlobeRings({
    extraRings: props.conquestOverlay?.rings,
    mode,
    isDepartmentMode: isRegionalMode,
    isRiversMountainsMode,
    selectedCountry,
    isError,
    UI_COLORS,
    foundSet,
    isHomeScreen,
    REGION_COLORS_LABELS,
    REGION_COLORS,
    countriesWithGeometry,
  });

  const globeMaterial = useGlobeMaterial({ UI_COLORS: environment });

  const lightingGlowConfig = {
    globeLightingRef,
    targetGlowColorRef,
    targetGlowPowerRef,
    targetGlowCoefRef,
  };
  const stylesAndHelpersConfig = {
    GLOBE_STYLE,
    UI_COLORS,
    lerpColor,
    getBaseColorForCountryAndKind,
  };
  useGlobeSceneAnimation({
    ...props,
    ...lightingGlowConfig,
    ...stylesAndHelpersConfig,
    globeEl,
    polygonMaterialCacheRef,
    sharedMaterialsRef,
    selectionTransition,
    foundSet,
    globeMaterial,
    modeTransitionRef,
    gameDataMap,
    styleGlobeGraticules,
    updateGlobeLighting,
  });

  const getLatWrapped = useCallback((d) => d.lat, []);
  const getLngWrapped = useCallback((d) => d.lng, []);

  const attachContextLossHandlers = useGlobeContextLoss(globeEl);

  useFirstGlobe(globeEl, isHomeScreen, Boolean(polygonsData?.length));

  const handleGlobeReady = useCallback(() => {
    attachContextLossHandlers();
    styleGlobeGraticules();
    updateGlobeLighting();
    if (typeof window !== "undefined") {
      window.__TVRS_GLOBE_EL__ = globeEl.current;
      window.__TVRS_SHARED_MATERIALS__ = sharedMaterialsRef.current;
    }
  }, [attachContextLossHandlers, styleGlobeGraticules, updateGlobeLighting, sharedMaterialsRef]);

  if (typeof window !== "undefined") {
    window.__TVRS_SHARED_MATERIALS__ = sharedMaterialsRef.current;
    if (globeEl.current) {
      window.__TVRS_GLOBE_EL__ = globeEl.current;
    }
  }

  // Hover raycast only where a click handler needs it (see pointerRaycast.js).
  const hoverRaycastEnabled = isGlobeHoverRaycastNeeded({
    isHomeScreen,
    isRiversMountainsMode,
    profileEnabled: perfProfile?.enablePointerInteraction,
  });
  useEffect(() => {
    if (hoverRaycastEnabled) return;
    // globe.gl keeps its "clickable" pointer cursor until the next hover event,
    // which never comes once the raycast is off.
    globeEl.current?.renderer?.()?.domElement?.classList.remove("clickable");
  }, [hoverRaycastEnabled]);

  return (
    <div
      className={`globe-map-shell ${isHomeScreen ? "home-layout" : "game-layout"} ${isPanelOpen ? "panel-open" : ""}`}
    >
      <div
        className="globe-container globe-stage"
        ref={globeContainerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onPointerUp={handlePointerUp}
      >
        <SpaceBackground isHomeScreen={isHomeScreen} width={globeWidth} height={globeHeight} />
        <div
          ref={globeContentWrapperRef}
          className="globe-content-wrapper"
          style={{
            background: "transparent",
            width: globeRenderWidth,
            height: globeHeight,
            left: -homeGlobeOffset,
            "--globe-panel-shift": `${globePanelShift.x}px`,
          }}
        >
          <Globe
            ref={globeEl}
            width={globeRenderWidth}
            height={globeHeight}
            globeImageUrl={null}
            globeMaterial={globeMaterial}
            backgroundImageUrl={null}
            showAtmosphere={false}
            atmosphereAltitude={0}
            onGlobeReady={handleGlobeReady}
            backgroundColor={GLOBE_TRANSPARENT_BACKGROUND}
            lineHoverPrecision={0}
            showGraticules={true}
            rendererConfig={globeRendererConfig}
            animateIn={false}
            enablePointerInteraction={hoverRaycastEnabled}
            polygonsData={polygonsData}
            polygonGeoJsonGeometry="renderGeometry"
            polygonCapCurvatureResolution={
              getStablePolygonCurvatureResolution ?? getPolygonCurvatureResolution
            }
            polygonAltitude={getPolygonAltitude}
            polygonCapColor={globeLightingEnabled ? null : getPolygonCapColorWrapped}
            polygonCapMaterial={globeLightingEnabled ? getPolygonCapMaterial : undefined}
            polygonSideColor={null}
            polygonSideMaterial={getPolygonSideMaterial}
            polygonStrokeColor={getPolygonStrokeColorWrapped}
            polygonStrokeWidth={getPolygonStrokeWidth}
            polygonAltitudeUpdateMs={isHomeScreen ? 0 : 50}
            // Homepage switches must not tween polygon geometry (main-thread hitch + pop).
            polygonsTransitionDuration={
              isHomeScreen ? 0 : transitionLive ? 0 : GLITCH_SELECTION_TRANSITION_MS
            }
            pointsData={markersData}
            pointLat="lat"
            pointLng="lng"
            pointColor={getPointColorWrapped}
            pointRadius={getPointRadius}
            pointAltitude={getPointAltitude}
            pointsTransitionDuration={isHomeScreen ? 0 : GLITCH_SELECTION_TRANSITION_MS}
            htmlElementsData={props.printing ? [] : labelsData}
            htmlElement={createLabelElement}
            htmlLat={getLatWrapped}
            htmlLng={getLngWrapped}
            htmlAltitude={getHtmlAltitude}
            ringsData={ringsData}
            ringColor={getRingColorWrapped}
            ringMaxRadius={getRingMaxRadiusWrapped}
            ringPropagationSpeed={getRingSpeedWrapped}
            ringRepeatPeriod={getRingRepeatWrapped}
            ringAltitude={getSelectionEffectAltitude}
            onBackgroundClick={handleBackgroundClick}
          />
          <GlobeDial
            dialRef={dialRef}
            fit={(globePanelShift.diameter ?? Math.min(globeWidth, globeHeight)) / globeHeight}
          />
        </div>
      </div>
    </div>
  );
};
export default React.memo(GlobeMap);
