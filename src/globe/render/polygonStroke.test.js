import { renderHook } from "@testing-library/react";
import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";

import { useGlobeVisibilityPause } from "../hooks/useGlobeLifecycle";
import { syncPolygonStroke } from "./polygonStroke";
import { OUTLINE_CSS_PX } from "./selectionOutline";

function polygon(scene, id) {
  const group = new THREE.Group();
  group.__globeObjType = "polygon";
  group.__data = { data: { __id: id } };
  const geometry = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-1, 0, 100),
    new THREE.Vector3(0, 1, 100),
    new THREE.Vector3(1, 0, 100),
  ]);
  geometry.setIndex([0, 1, 1, 2, 2, 0]);
  const stroke = new THREE.LineSegments(geometry);
  group.add(new THREE.Mesh(), stroke);
  scene.add(group);
  return stroke;
}

describe("country borders in CSS pixels", () => {
  it.each([false, true])("moves the double outline with the selection, WebGPU %s", (gpu) => {
    const scene = new THREE.Scene();
    const iran = polygon(scene, "w1");
    const iraq = polygon(scene, "w2");
    const globe = { current: { scene: () => scene } };
    const camera = new THREE.PerspectiveCamera();
    camera.position.z = 200;
    camera.updateMatrixWorld();
    const draw = () => scene.onBeforeRender({ isWebGPURenderer: gpu }, scene, camera);
    const features = [{ __id: "w1" }, { __id: "w2" }];
    const { rerender, unmount } = renderHook(
      (active) => useGlobeVisibilityPause(globe, null, features, (d) => (d === active ? 7.5 : 1.5)),
      { initialProps: features[0] }
    );
    draw();
    const [active] = iran.children;
    const [normal] = iraq.children;
    expect(iran.material.visible).toBe(false);
    expect(normal.material.linewidth).toBe(1.5);
    expect(active.material.linewidth).toBe(OUTLINE_CSS_PX);
    expect(active.geometry.attributes.instanceStart.count).toBe(3);
    expect(active.geometry.attributes.instanceEnd.getX(2)).toBe(-1);
    const [casing] = active.children;
    expect(casing.geometry).toBe(active.geometry);
    expect(casing.material.linewidth).toBeGreaterThan(active.material.linewidth);
    expect(casing.renderOrder).toBeGreaterThan(normal.renderOrder);
    expect(active.renderOrder).toBeGreaterThan(casing.renderOrder);
    if (gpu) {
      expect(active.material.isLine2NodeMaterial).toBe(true);
      expect(active.material.outputNode.isNode).toBe(true);
    } else {
      const shader = active.material.clone();
      active.material.onBeforeCompile(shader);
      expect(shader.vertexShader).toContain("instanceStart : instanceEnd");
      expect(shader.fragmentShader).toContain("borderStep");
    }

    // three-globe recolours existing strokes. Neither the camera nor the
    // polygon objects change when selecting the neighbour from the panel.
    iran.material.color.setHex(0x102030);
    rerender(features[1]);
    draw();
    expect(iran.children).toHaveLength(1);
    expect(iran.children[0]).toBe(active);
    expect(active.material.color.getHex()).toBe(0x102030);
    expect(active.material.linewidth).toBe(1.5);
    expect(casing.visible).toBe(false);
    expect(normal.children[0].visible).toBe(true);
    expect(normal.renderOrder).toBeGreaterThan(active.renderOrder);
    unmount();
  });

  it("tracks warm-up draw ranges and replaces both strips when the geometry changes", () => {
    const stroke = polygon(new THREE.Scene(), "w1");
    syncPolygonStroke(stroke, 7.5);
    const [line] = stroke.children;
    const disposed = vi.fn();
    line.geometry.addEventListener("dispose", disposed);
    stroke.geometry.setDrawRange(0, 0);
    expect(line.geometry.drawRange.count).toBe(0);
    stroke.geometry = stroke.geometry.toNonIndexed();
    syncPolygonStroke(stroke, 0);
    expect(disposed).toHaveBeenCalledOnce();
    expect(line.geometry).toBe(line.children[0].geometry);
    expect(line.visible).toBe(false);
  });
});
