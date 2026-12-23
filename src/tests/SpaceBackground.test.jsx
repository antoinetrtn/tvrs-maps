import { render } from "@testing-library/react";
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import SpaceBackground from "../components/SpaceBackground";
import { SKY } from "../config/worldPaletteTokens";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("space backdrop", () => {
  it.each([false, true])("uses a single fixed night in game (reduced motion %s)", (reduced) => {
    vi.stubGlobal("matchMedia", () => ({ matches: reduced }));
    const backgrounds = new Map();
    const context = vi
      .spyOn(HTMLCanvasElement.prototype, "getContext")
      .mockImplementation(function () {
        const canvas = this;
        return {
          fillRect(x, y, w, h) {
            if (w === canvas.width && h === canvas.height) backgrounds.set(canvas, this.fillStyle);
          },
          beginPath() {},
          moveTo() {},
          arc() {},
          fill() {},
        };
      });
    const scene = (home) => <SpaceBackground width={90} height={180} isHomeScreen={home} />;
    const { container, rerender } = render(scene(true));
    expect(container.querySelectorAll("canvas")).toHaveLength(reduced ? 1 : 3);
    rerender(scene(false));
    const night = container.querySelector("canvas");
    expect(container.querySelectorAll("canvas")).toHaveLength(1);
    expect(backgrounds.get(night)).toBe(SKY.night.ground);
    expect(night.className).toBe("");
    context.mockClear();
    window.dispatchEvent(new Event("resize"));
    rerender(scene(false));
    expect(context).not.toHaveBeenCalled();
    rerender(scene(true));
    expect(container.querySelectorAll("canvas")).toHaveLength(reduced ? 1 : 3);
  });
});
