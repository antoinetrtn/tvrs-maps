import { readFileSync } from "node:fs";

import { expect, it, onTestFinished } from "vitest";

import { createBlueGlobe } from "../flight/blueGlobe";

const css = readFileSync("public/charte/tvrs.css", "utf8");
const token = (key) => css.split(`--tvrs-${key}:`)[1].split(";")[0].trim();
const paper = token("stock");

it.each([token("print-ink"), paper])(
  "keeps all 180 ticks bright on the night sky with a %s clock",
  (clock) => {
    const canvas = document.createElement("canvas");
    document.body.append(canvas);
    onTestFinished(() => canvas.remove());
    Object.defineProperty(canvas, "clientWidth", { value: 390 });
    canvas.style.color = token("brand");
    canvas.style.setProperty("--tvrs-stock", paper);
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
      expect(strokes.at(-1)).toEqual({ segments: 180, ink: paper });
    }
  }
);
