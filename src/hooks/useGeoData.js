import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { DEFAULT_LEARN_SUB_MODE } from "../config/gameConfig";
import { DATA_URLS } from "../config/gameConstants";
import { departmentsDataMap } from "../data/departmentsData";
import { countryDataMap } from "../data/gameData";
import { riversMountainsDataMap } from "../data/riversMountainsData";
import { usStatesDataMap } from "../data/usStatesData";
import { transformCountries, transformDepartments, transformUsStates } from "./geoDataTransforms";
import { useGeoResource } from "./useGeoResource";

// Stable `__id` stamps: three-globe keys its polygon meshes by `polygon.__id`
// (and stamps a random one otherwise). Every render-data wrapper spreads the
// source feature, so the id survives mode switches and the existing meshes,
// triangulated geometries and strokes are reused instead of rebuilt.

/** Delay after countries are ready before regional prefetch may start. */
export const REGIONAL_PREFETCH_DELAY_MS = 200;
/** Cap on requestIdleCallback so a busy globe render loop cannot defer prefetch for seconds. */
const REGIONAL_PREFETCH_IDLE_TIMEOUT_MS = 800;

/**
 * True once countries have been ready for `delayMs`, then at most
 * `idleTimeoutMs` of requestIdleCallback (or immediately if rIC is missing).
 * Used to prefetch département / US GeoJSON without waiting up to several
 * seconds for a true idle (the globe RAF loop rarely goes idle).
 */
function useRegionalPrefetch(countriesReady) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!countriesReady) return undefined;
    let idleId = null;
    const timer = setTimeout(() => {
      if (typeof window.requestIdleCallback === "function") {
        idleId = window.requestIdleCallback(() => setReady(true), {
          timeout: REGIONAL_PREFETCH_IDLE_TIMEOUT_MS,
        });
      } else {
        setReady(true);
      }
    }, REGIONAL_PREFETCH_DELAY_MS);
    return () => {
      clearTimeout(timer);
      if (idleId != null) window.cancelIdleCallback?.(idleId);
    };
  }, [countriesReady]);
  return ready;
}

// Fetch the clicked card immediately, but keep the labels and coordinates
// paired with the polygons on screen until the carousel has settled.
export function useGeoData({ mode, learnSubMode = DEFAULT_LEARN_SUB_MODE }, displayMode) {
  const isLearn = mode === "learn";
  const isDepartmentsMode = mode === "departments" || (isLearn && learnSubMode === "departments");
  const isUsStatesMode = mode === "us_states" || (isLearn && learnSubMode === "us_states");

  const countriesResource = useGeoResource({
    url: DATA_URLS.countriesGeoJson,
    enabled: true,
    transform: transformCountries,
  });

  // Regional maps (≈1 MB of GeoJSON, parsed and triangulated on the main
  // thread) are no longer loaded at startup: they load when their mode opens,
  // or shortly after countries are ready, whichever comes first.
  const idleRegional = useRegionalPrefetch(countriesResource.status === "ready");
  const wantDepartments = isDepartmentsMode || idleRegional;
  const wantUsStates = isUsStatesMode || idleRegional;

  const departmentsResource = useGeoResource({
    url: DATA_URLS.departmentsGeoJson,
    enabled: wantDepartments,
    transform: transformDepartments,
  });

  const usStatesResource = useGeoResource({
    url: "/data/us-states.json",
    enabled: wantUsStates,
    transform: transformUsStates,
  });

  const required = useMemo(() => {
    const list = [{ id: "countries", res: countriesResource }];
    if (isDepartmentsMode) {
      list.push({ id: "departments", res: departmentsResource });
    }
    if (isUsStatesMode) {
      list.push({ id: "usStates", res: usStatesResource });
    }
    return list;
  }, [countriesResource, departmentsResource, usStatesResource, isDepartmentsMode, isUsStatesMode]);

  const failed = useMemo(
    () => required.filter(({ res }) => res.status === "error").map(({ id }) => id),
    [required]
  );

  const status = useMemo(() => {
    if (failed.length > 0) return "error";
    if (required.some(({ res }) => res.status === "loading" || res.status === "idle")) {
      return "loading";
    }
    return "ready";
  }, [failed, required]);

  const requiredRef = useRef(required);
  requiredRef.current = required;

  const retry = useCallback(() => {
    requiredRef.current.forEach(({ res }) => {
      if (res.status === "error") {
        res.retry();
      }
    });
  }, []);

  const geoStatus = useMemo(
    () => ({
      status,
      failed,
      retry,
    }),
    [status, failed, retry]
  );

  const visibleMode = displayMode ?? (isLearn ? learnSubMode : mode);
  const activeDataMap = useMemo(() => {
    if (visibleMode === "rivers_mountains") return riversMountainsDataMap;
    if (visibleMode === "departments") return departmentsDataMap;
    if (visibleMode === "us_states") return usStatesDataMap;
    return countryDataMap;
  }, [visibleMode]);

  const allCountryKeys = useMemo(() => Object.keys(activeDataMap), [activeDataMap]);
  const totalPossible = allCountryKeys.length;

  return {
    countriesData: countriesResource.data,
    departmentsData: departmentsResource.data,
    usStatesData: usStatesResource.data,
    activeDataMap,
    allCountryKeys,
    totalPossible,
    geoStatus,
  };
}
