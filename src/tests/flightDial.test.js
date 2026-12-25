import { expect, it } from "vitest";

import { createBlueGlobe } from "../flight/blueGlobe";

it.each(["#101010", "#f8f7ef"])(
  "keeps all 180 ticks bright on the night sky with a %s clock",
  (clock) => {
    const canvas = document.createElement("canvas");
    Object.defineProperty(canvas, "clientWidth", { value: 390 });
    canvas.style.color = "#0803de";
    canvas.style.setProperty("--tvrs-stock", "#f8f7ef");
    canvas.style.setProperty("--maps-clock", clock);
    const strokes = [];
    let segments = 0;
    canvas.getContext = () => ({
      setTransform() {},
      clearRect() {},
      beginPath() {
        segments = 0;
      },
      moveTo() {},
      lineTo() {
        segments++;
      },
      arc() {},
      fill() {},
      stroke() {
        strokes.push({ segments, ink: this.strokeStyle });
      },
    });
    const globe = createBlueGlobe(canvas);
    globe.resize();
    for (const lat of [0, 40]) {
      globe.draw({ lat, lng: 15 });
      expect(strokes.at(-1)).toEqual({ segments: 180, ink: "#f8f7ef" });
    }
  }
);
