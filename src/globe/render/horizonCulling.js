/**
 * Horizon culling for the polygon layer.
 *
 * three-globe builds every country as a conic mesh that reaches down to the
 * globe centre, so its bounding sphere always contains the origin and three's
 * frustum culling never rejects a country on the far side of the planet:
 * ~half the polygon draw calls were spent on hidden faces. We hide polygon
 * objects whose whole footprint lies beyond the horizon, using a cached
 * spherical cap (centre direction + angular radius) per feature.
 */

import { Frustum, Matrix4, Sphere } from "three";

import { publishLayerTestVisible } from "../../dev/layerTestHook";
import { stylePolygonBorderLine } from "./globePolygonMaterial";
import { syncPolygonStroke } from "./polygonStroke";

const DEG = Math.PI / 180;
// Extra angle so extruded caps / borders near the limb never pop.
const HORIZON_MARGIN = 4 * DEG;

const capCache = new WeakMap();

let polygonCullRevision = 0;

export function bumpPolygonCullRevision() {
  polygonCullRevision += 1;
}

export function getPolygonCullRevision() {
  return polygonCullRevision;
}

// three-globe's ThreeDigest writes obj.__data only when a mesh is *created*.
// Resident layers reuse the same __id, so after a dormant→active switch
// `__data.data.isDormantLayerFeature` stays true even though the digest
// already applied the active material. Visibility must follow this live set
// of feature __ids, not the stale flag on __data.
let dormantLayerIds = new Set();
export function setDormantLayerIds(ids) {
  const next = ids instanceof Set ? ids : new Set(ids || []);
  let same = next.size === dormantLayerIds.size;
  if (same) {
    for (const id of next) {
      if (!dormantLayerIds.has(id)) {
        same = false;
        break;
      }
    }
  }
  dormantLayerIds = next;
  if (!same) bumpPolygonCullRevision();
}

/** Feature __id on a three-globe polygon group, even when __data is stale. */
function getPolygonFeatureId(obj) {
  return obj?.__data?.data?.__id || null;
}

/**
 * Whether this mesh should stay hidden as a dormant resident layer.
 * Uses the live id registry. Falls back to the flag only when the feature
 * has no __id (tests / non-stamped objects).
 */
export function isDormantForCull(obj) {
  const id = getPolygonFeatureId(obj);
  if (id) return dormantLayerIds.has(id);
  return Boolean(obj?.__data?.data?.isDormantLayerFeature);
}

// A hidden material skips buffer creation on WebGPU. Submit small batches
// through the real scene with zero vertices instead. Both the cap and the
// stroke then have their buffers and pipelines before the first close-up.
const MAX_VBO_WARM_PER_FRAME = 12;

function warmDormantPolygon(obj, scene, batch) {
  obj.visible = false;
  if (obj.__vboWarm) return;
  const [cap, stroke] = obj.children;
  if (!cap?.geometry?.drawRange || !stroke?.geometry?.drawRange) return;
  scene.__tvrsForceNextCull = true;
  if (batch.length >= MAX_VBO_WARM_PER_FRAME) return;

  stylePolygonBorderLine(stroke);
  syncPolygonStroke(stroke, 1);
  featureCap(obj.__data);
  obj.__vboWarm = true;
  obj.visible = true;
  const ranges = obj.children.map(({ geometry }) => geometry.drawRange);
  const counts = ranges.map((range) => range.count);
  for (const range of ranges) range.count = 0;
  batch.push(() => {
    obj.visible = false;
    ranges.forEach((range, i) => {
      range.count = counts[i];
    });
  });
}

function forEachCoordinate(geometry, fn) {
  if (!geometry) return;
  const { type, coordinates } = geometry;
  if (type === "Polygon") coordinates.forEach((ring) => ring.forEach(fn));
  else if (type === "MultiPolygon")
    coordinates.forEach((poly) => poly.forEach((ring) => ring.forEach(fn)));
}

function toUnit(lng, lat) {
  const phi = lat * DEG;
  const theta = lng * DEG;
  return [Math.cos(phi) * Math.sin(theta), Math.sin(phi), Math.cos(phi) * Math.cos(theta)];
}

/**
 * Spherical cap {x,y,z (unit), radius (rad)} covering a GeoJSON feature, or a
 * three-globe polygon datum ({ coords: rings } — one part of a MultiPolygon,
 * so islands are culled on their own).
 */
export function featureCap(feature) {
  if (!feature || typeof feature !== "object") return null;
  const key = feature.coords || feature;
  const cached = capCache.get(key);
  if (cached !== undefined) return cached;
  const geometry = feature.coords
    ? { type: "Polygon", coordinates: feature.coords }
    : feature.renderGeometry || feature.geometry;
  let sx = 0;
  let sy = 0;
  let sz = 0;
  const points = [];
  forEachCoordinate(geometry, ([lng, lat]) => {
    const p = toUnit(lng, lat);
    points.push(p);
    sx += p[0];
    sy += p[1];
    sz += p[2];
  });
  const len = Math.hypot(sx, sy, sz);
  let cap = null;
  if (points.length && len > 1e-6) {
    const c = [sx / len, sy / len, sz / len];
    let minDot = 1;
    for (const p of points) minDot = Math.min(minDot, p[0] * c[0] + p[1] * c[1] + p[2] * c[2]);
    cap = { x: c[0], y: c[1], z: c[2], radius: Math.acos(Math.max(-1, Math.min(1, minDot))) };
  }
  capCache.set(key, cap);
  return cap;
}

/**
 * True when a cap is (at least partly) on the visible hemisphere for a camera
 * at `camPos` (globe centred at the origin, radius `globeRadius`).
 */
export function isCapVisible(cap, camPos, globeRadius) {
  if (!cap) return true;
  const dist = Math.hypot(camPos.x, camPos.y, camPos.z);
  if (dist <= globeRadius) return true;
  const cosToCap = (cap.x * camPos.x + cap.y * camPos.y + cap.z * camPos.z) / dist;
  const angle = Math.acos(Math.max(-1, Math.min(1, cosToCap)));
  const horizon = Math.acos(globeRadius / dist);
  return angle - cap.radius < horizon + HORIZON_MARGIN;
}

// Only the surface patch is drawn (the radial walls have invisible material).
// The longest chord of a cap plus a margin for the raised border encloses it.
const projection = new Matrix4();
const frustum = new Frustum();
const footprint = new Sphere();

function inView(cap, radius) {
  if (!cap || cap.radius >= Math.PI / 2) return true;
  footprint.center.set(cap.x, cap.y, cap.z).multiplyScalar(radius);
  footprint.radius = radius * (2 * Math.sin(cap.radius / 2) + 0.005);
  return frustum.intersectsSphere(footprint);
}

function classifyVisibleMesh(obj, counts) {
  const id = getPolygonFeatureId(obj) || "";
  if (id.startsWith("d")) counts.departments += 1;
  else if (id.startsWith("u")) counts.us += 1;
  else counts.world += 1;
}

/**
 * Hide/show polygon objects of `scene` for `camera`. Returns the number of
 * polygons hidden. Objects are matched by three-globe's `__globeObjType`.
 */
export function cullPolygonsBeyondHorizon(scene, camera, globeRadius = 100, widths) {
  let hidden = 0;
  const batch = [];
  let departments = 0;
  let pendingDepartments = 0;
  const counts = { departments: 0, us: 0, world: 0, dormant: 0 };
  const camPos = camera.position;
  const hasProjection = camera.projectionMatrix && camera.matrixWorldInverse;
  if (hasProjection) {
    projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projection, camera.coordinateSystem);
  }
  if (scene) scene.__tvrsForceNextCull = false;
  const visit = (obj) => {
    if (obj.__globeObjType === "polygon") {
      if (isDormantForCull(obj)) {
        warmDormantPolygon(obj, scene, batch);
        if (getPolygonFeatureId(obj)?.startsWith("d")) {
          departments += 1;
          if (!obj.__vboWarm) pendingDepartments += 1;
        }
        hidden += 1;
        counts.dormant += 1;
        return;
      }
      const cap = featureCap(obj.__data);
      const visible =
        isCapVisible(cap, camPos, globeRadius) && (!hasProjection || inView(cap, globeRadius));
      if (obj.visible !== visible) obj.visible = visible;
      if (!visible) {
        hidden += 1;
      } else {
        classifyVisibleMesh(obj, counts);
        const stroke = obj.children?.[1];
        if (stroke) {
          stylePolygonBorderLine(stroke);
          syncPolygonStroke(stroke, widths?.get(getPolygonFeatureId(obj)) ?? 1);
        }
      }
      return;
    }
    for (const child of obj.children) visit(child);
  };
  visit(scene);
  if (departments) scene.__tvrsDepartmentsWarm = pendingDepartments === 0;
  // Three consumes draw ranges synchronously after scene.onBeforeRender.
  if (batch.length) queueMicrotask(() => batch.forEach((restore) => restore()));
  publishLayerTestVisible(counts);
  return hidden;
}
