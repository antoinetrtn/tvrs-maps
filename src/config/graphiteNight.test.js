import { describe, expect, it } from "vitest";

import { graphiteGlsl, graphiteRgb } from "./graphiteNight";

const luminance = (key) => {
  const [r, g, b] = graphiteRgb(key).map((v) =>
    v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrast = (a, b) => {
  const l = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l[0] + 0.05) / (l[1] + 0.05);
};

describe("Ardoise night palette", () => {
  it("pairs cobalt water with slate land and amber contours", () => {
    expect(graphiteRgb("ocean").map((x) => Math.round(x * 255))).toEqual([11, 21, 150]);
    expect(graphiteRgb("land").map((x) => Math.round(x * 255))).toEqual([65, 89, 98]);
    expect(graphiteRgb("border").map((x) => Math.round(x * 255))).toEqual([168, 187, 188]);
    expect(graphiteRgb("selected").map((x) => Math.round(x * 255))).toEqual([48, 80, 90]);
    expect(graphiteRgb("selectedBorder").map((x) => Math.round(x * 255))).toEqual([236, 213, 151]);
    expect(graphiteGlsl("land")).toBe("vec3(0.25490, 0.34902, 0.38431)");
  });

  it("retains a visible border on land and amber selection", () => {
    expect(contrast("border", "land")).toBeGreaterThan(3.5);
    expect(contrast("selectedBorder", "selected")).toBeGreaterThan(6);
    expect(contrast("land", "ocean")).toBeGreaterThan(1.7);
  });
});
