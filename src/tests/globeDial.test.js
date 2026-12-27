import { PerspectiveCamera } from "three";
import { describe, expect, it } from "vitest";

import { fitHomeDial } from "../globe/hooks/useHomeDialFrame";
import { DIAL_MARKS, DIAL_TICKS, dialHeight, syncDial } from "../globe/render/globeDial";

describe("Globe gradué", () => {
  it("garde quatre repères fixes et intercale huit crans par quadrant", () => {
    expect(DIAL_MARKS.match(/M/g)).toHaveLength(4);
    expect(DIAL_TICKS.match(/M/g)).toHaveLength(32);
    expect(new Set((DIAL_MARKS + DIAL_TICKS).match(/M[^L]+/g)).size).toBe(36);
  });

  it("laisse les graduations entières entre les commandes, même en paysage", () => {
    for (const [w, h, top, bottom, alt] of [
      [390, 830, 65, 550, 4],
      [844, 390, 50, 231, 2.4],
      [1280, 790, 63, 625, 2.54],
    ]) {
      const { zoom, y } = fitHomeDial(w, h, top, bottom, alt);
      const camera = new PerspectiveCamera(50, w / h);
      camera.position.z = 100 * (1 + alt);
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
      const node = document.createElement("div");
      node.dataset.fit = String(Math.min(w, bottom - top) / h);
      syncDial(node, camera, 100);
      expect(node.style.opacity).toBe("1");
      const diameter = (parseFloat(node.style.height) * h) / 100;
      expect(diameter).toBeGreaterThan(0);
      expect(diameter).toBeLessThanOrEqual(Math.min(w, bottom - top) - 15);
      expect(Math.abs(h / 2 + y - (top + bottom) / 2)).toBeLessThanOrEqual(0.5);
    }
  });

  it("efface les repères pendant le zoom et les rétablit au dézoom", () => {
    const camera = new PerspectiveCamera(50, 1);
    camera.position.z = 400;
    const node = document.createElement("div");
    node.dataset.fit = String(dialHeight(400, 100, camera.projectionMatrix.elements[5]));
    for (const [zoom, alpha] of [
      [1, "1"],
      [1.06, "0.5"],
      [1.2, "0"],
      [1, "1"],
    ]) {
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
      syncDial(node, camera, 100);
      expect(node.style.opacity).toBe(alpha);
    }
  });

  it("retire la couronne hors champ en gros plan", () => {
    const camera = new PerspectiveCamera(50, 1);
    camera.position.z = 125;
    const node = document.createElement("div");
    syncDial(node, camera, 100);
    expect(node.style.height).toBe("0%");
    expect(dialHeight(100, 100, 2)).toBe(0);
  });
});
