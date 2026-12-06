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

describe("Graphite night palette", () => {
  it("uses the five approved prototype swatches", () => {
    expect(graphiteRgb("ocean").map((x) => Math.round(x * 255))).toEqual([16, 17, 20]);
    expect(graphiteRgb("land").map((x) => Math.round(x * 255))).toEqual([59, 62, 67]);
    expect(graphiteRgb("border").map((x) => Math.round(x * 255))).toEqual([146, 150, 155]);
    expect(graphiteRgb("selected").map((x) => Math.round(x * 255))).toEqual([73, 60, 43]);
    expect(graphiteRgb("selectedBorder").map((x) => Math.round(x * 255))).toEqual([242, 202, 131]);
    expect(graphiteGlsl("land")).toBe("vec3(0.23137, 0.24314, 0.26275)");
  });

  it("retains a visible border on land and amber selection", () => {
    expect(contrast("border", "land")).toBeGreaterThan(3.5);
    expect(contrast("selectedBorder", "selected")).toBeGreaterThan(6);
    expect(contrast("land", "ocean")).toBeGreaterThan(1.7);
  });
});
