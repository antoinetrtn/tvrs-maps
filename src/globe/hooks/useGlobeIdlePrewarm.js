import { useEffect, useState } from "react";

import { getPolygonCapResolution } from "../../config/gameConfig";
import ConicPolygonGeometry from "../render/cachedConicPolygonGeometry";
import GeoJsonGeometry from "../render/cachedGeoJsonGeometry";

// Must match three-globe's polygon layer call:
// new ConicPolygonGeometry(coords, 0, GLOBE_RADIUS, false, hasCap, hasSide, res)
const GLOBE_RADIUS = 100;
const IDLE_SLICE_MS = 6;
// The upload budget is per frame. A slow first frame must not exhaust the
// fallback before the renderer has even seen the newly mounted meshes.
const MAX_UPLOAD_FRAMES = 30;

const nowMs = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

// 40ms timeout: a busy globe RAF (or software GPU) rarely enters an idle period,
// and when requestIdleCallback fires via timeout its deadline.timeRemaining() is 0.
// We bound each slice explicitly with performance.now() to IDLE_SLICE_MS.
const scheduleIdle = (cb) =>
  typeof window.requestIdleCallback === "function"
    ? window.requestIdleCallback(cb, { timeout: 40 })
    : window.setTimeout(cb, 16);

const cancelIdle = (id) =>
  typeof window.cancelIdleCallback === "function"
    ? window.cancelIdleCallback(id)
    : window.clearTimeout(id);

const ringsOf = (feature) => {
  const geo = feature?.renderGeometry || feature?.geometry;
  if (!geo) return [];
  if (geo.type === "Polygon") return [geo.coordinates];
  if (geo.type === "MultiPolygon") return geo.coordinates;
  return [];
};

function runPrewarmJob(coords, res) {
  try {
    new ConicPolygonGeometry(coords, 0, GLOBE_RADIUS, false, true, true, res).dispose();
    new GeoJsonGeometry({ type: "Polygon", coordinates: coords }, GLOBE_RADIUS, res).dispose();
  } catch {
    // A failed optimization must never prevent a normal layer mount.
  }
}

// Keep each queue independent. Arrival of the US file must not restart
// triangulation of France, and the world is already mounted at this point.
function useRegionalGeometry(features, resolution) {
  const [prepared, setPrepared] = useState(null);
  useEffect(() => {
    if (!features?.length) return undefined;
    const res = getPolygonCapResolution({
      baseResolution: resolution,
      isGhost: false,
      isRegional: true,
    });
    const rings = features.flatMap(ringsOf);
    let index = 0;
    let handle;
    const work = () => {
      const start = nowMs();
      while (index < rings.length && nowMs() - start < IDLE_SLICE_MS) {
        runPrewarmJob(rings[index++], res);
      }
      if (index < rings.length) handle = scheduleIdle(work);
      else setPrepared({ features, resolution });
    };
    handle = scheduleIdle(work);
    return () => cancelIdle(handle);
  }, [features, resolution]);
  return prepared?.features === features && prepared?.resolution === resolution;
}

export function useGlobeIdlePrewarm({ globeEl, departmentsData, usStatesData, resolution }) {
  const departmentsReady = useRegionalGeometry(departmentsData, resolution);
  const usStatesReady = useRegionalGeometry(usStatesData, resolution);
  const [uploaded, setUploaded] = useState(null);

  // The camera can fly immediately. Only replace France with its departments
  // once the dormant batches have rendered. Bound the wait for paused renderers.
  useEffect(() => {
    if (!departmentsReady) return undefined;
    let frames = 0;
    let frame;
    const check = () => {
      frames += 1;
      if (globeEl.current?.scene?.()?.__tvrsDepartmentsWarm || frames >= MAX_UPLOAD_FRAMES) {
        setUploaded(departmentsData);
      } else {
        frame = requestAnimationFrame(check);
      }
    };
    frame = requestAnimationFrame(check);
    return () => cancelAnimationFrame(frame);
  }, [departmentsReady, departmentsData, globeEl]);

  return {
    departmentsReady,
    usStatesReady,
    departmentsUploaded: departmentsReady && uploaded === departmentsData,
  };
}
