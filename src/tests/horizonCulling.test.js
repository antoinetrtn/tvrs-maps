import { PerspectiveCamera } from "three";
import { describe, expect, it } from "vitest";

import {
  cullPolygonsBeyondHorizon,
  featureCap,
  isCapVisible,
  setDormantLayerIds,
} from "../globe/render/horizonCulling";

const square = (lng, lat, half = 2) => ({
  renderGeometry: {
    type: "Polygon",
    coordinates: [
      [
        [lng - half, lat - half],
        [lng + half, lat - half],
        [lng + half, lat + half],
        [lng - half, lat + half],
        [lng - half, lat - half],
      ],
    ],
  },
});

// three-globe convention: lng 0 / lat 0 faces +Z.
const camAbove = (lng, lat, dist = 250) => {
  const phi = (lat * Math.PI) / 180;
  const th = (lng * Math.PI) / 180;
  return {
    x: dist * Math.cos(phi) * Math.sin(th),
    y: dist * Math.sin(phi),
    z: dist * Math.cos(phi) * Math.cos(th),
  };
};

describe("horizon culling", () => {
  it("computes a cap centred on the feature", () => {
    const cap = featureCap(square(0, 0));
    expect(cap.z).toBeCloseTo(1, 2);
    expect(cap.radius).toBeGreaterThan(0.03);
    expect(cap.radius).toBeLessThan(0.06);
  });

  it("keeps the facing side and hides the antipode", () => {
    const cam = camAbove(2.3, 46.5);
    expect(isCapVisible(featureCap(square(2, 46)), cam, 100)).toBe(true);
    expect(isCapVisible(featureCap(square(-178, -46)), cam, 100)).toBe(false);
  });

  it("keeps a huge country visible when part of it is over the horizon", () => {
    const russia = square(100, 60, 40);
    expect(isCapVisible(featureCap(russia), camAbove(0, 20), 100)).toBe(true);
  });

  it("the horizon gets closer when the camera zooms in", () => {
    const f = featureCap(square(60, 0));
    expect(isCapVisible(f, camAbove(0, 0, 400), 100)).toBe(true);
    expect(isCapVisible(f, camAbove(0, 0, 110), 100)).toBe(false);
  });

  it("removes off-screen pieces but retains edges and restores them on zoom out", () => {
    const camera = new PerspectiveCamera(40, 0.5, 1, 1000);
    camera.position.z = 160;
    camera.updateMatrixWorld();
    const [center, edge, outside] = [0, 7, 30].map((lng) => ({
      __globeObjType: "polygon",
      __data: square(lng, 0),
      visible: true,
      children: [],
    }));
    const scene = { children: [center, edge, outside] };
    expect(isCapVisible(featureCap(outside.__data), camera.position, 100)).toBe(true);
    expect(cullPolygonsBeyondHorizon(scene, camera)).toBe(1);
    expect(center.visible).toBe(true);
    expect(edge.visible).toBe(true);
    expect(outside.visible).toBe(false);
    camera.position.z = 500;
    camera.updateMatrixWorld();
    expect(cullPolygonsBeyondHorizon(scene, camera)).toBe(0);
    expect(outside.visible).toBe(true);
  });

  it("uploads dormant caps and strokes in bounded batches without drawing or hiding shared materials", async () => {
    const camera = { position: camAbove(0, 0) };
    const shared = { visible: true };
    const groups = Array.from({ length: 20 }, (_, i) => ({
      __globeObjType: "polygon",
      __data: { ...square(0, 0), data: { __id: `d${i}` } },
      children: [
        { geometry: { drawRange: { count: 36 } }, material: [null, shared] },
        { geometry: { drawRange: { count: 12 } }, material: { userData: {}, visible: true } },
      ],
    }));
    const scene = { children: groups };
    setDormantLayerIds(groups.map((g) => g.__data.data.__id));
    try {
      expect(cullPolygonsBeyondHorizon(scene, camera)).toBe(groups.length);
      const submitted = groups.filter((g) => g.visible);
      expect(submitted.length).toBeGreaterThan(0);
      expect(submitted.length).toBeLessThan(groups.length);
      expect(scene.__tvrsDepartmentsWarm).toBe(false);
      for (const group of submitted) {
        expect(group.children.map((c) => c.geometry.drawRange.count)).toEqual([0, 0]);
        expect(group.children[1].material.visible).toBe(true);
      }
      expect(shared.visible).toBe(true);
      await Promise.resolve();
      expect(groups.every((g) => !g.visible)).toBe(true);
      for (let i = 0; i < groups.length && !scene.__tvrsDepartmentsWarm; i++) {
        cullPolygonsBeyondHorizon(scene, camera);
        await Promise.resolve();
      }
      expect(scene.__tvrsDepartmentsWarm).toBe(true);
    } finally {
      setDormantLayerIds([]);
    }
    expect(cullPolygonsBeyondHorizon(scene, camera)).toBe(0);
    for (const group of groups) {
      expect(group.visible).toBe(true);
      expect(group.children.map((c) => c.geometry.drawRange.count)).toEqual([36, 12]);
    }
  });

  it("toggles polygon objects only", () => {
    const front = { __globeObjType: "polygon", __data: square(0, 0), visible: true, children: [] };
    const back = { __globeObjType: "polygon", __data: square(180, 0), visible: true, children: [] };
    const other = { __globeObjType: "point", visible: true, children: [] };
    const scene = { children: [{ children: [front, back, other] }] };
    const hidden = cullPolygonsBeyondHorizon(scene, { position: camAbove(0, 0) }, 100);
    expect(hidden).toBe(1);
    expect(front.visible).toBe(true);
    expect(back.visible).toBe(false);
    expect(other.visible).toBe(true);
  });
});

describe("three-globe polygon datum", () => {
  it("reads the per-part rings (coords)", () => {
    const cap = featureCap({ coords: square(0, 0).renderGeometry.coordinates });
    expect(cap.z).toBeCloseTo(1, 2);
  });
});
