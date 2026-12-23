import { useGlobeIdlePrewarm } from "./useGlobeIdlePrewarm";
import { useGlobeRenderData } from "./useGlobeRenderData";

export function useGlobeRenderPipeline({
  isDepartmentMode,
  isUsStatesMode,
  isHomeScreen,
  globeLightingEnabled,
  isEndScreen,
  countriesData,
  departmentsData,
  usStatesData,
  gameDataMap,
  selectedCountry,
  lastCameraPOVRef: _lastCameraPOVRef,
  lastZoomRef: _lastZoomRef,
  perfProfile,
  canonicalRef,
}) {
  const residentLayers = useGlobeIdlePrewarm({
    countriesData,
    departmentsData,
    usStatesData,
    resolution: perfProfile?.polygonCapCurvatureResolution ?? 1.5,
  });

  const renderDataResult = useGlobeRenderData({
    isDepartmentMode,
    isUsStatesMode,
    isHomeScreen,
    globeLightingEnabled,
    isEndScreen,
    countriesData,
    departmentsData,
    usStatesData,
    gameDataMap,
    selectedCountry,
    perfProfile,
    residentLayers,
  });

  const {
    selectableFeatureIndex,
    countrySizes,
    renderCountriesData,
    countriesWithGeometry,
    canonicalPositions = {},
    modeTransitionRef,
    transitionStep,
    transitionLive,
    effectiveDepartmentMode = isDepartmentMode,
    effectiveUsStatesMode = isUsStatesMode,
  } = renderDataResult;

  canonicalRef.current = canonicalPositions;

  // Keep polygonsData reference stable across screen transitions to prevent 3D mesh destruction/flashing
  const polygonsData = renderCountriesData;

  return {
    selectableFeatureIndex,
    countrySizes,
    renderCountriesData,
    countriesWithGeometry,
    canonicalPositions,
    polygonsData,
    modeTransitionRef,
    transitionStep,
    transitionLive,
    effectiveDepartmentMode,
    effectiveUsStatesMode,
    residentLayers,
  };
}
