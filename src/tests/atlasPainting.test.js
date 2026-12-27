import { afterEach, expect, it, vi } from "vitest";

import { fly, paint, phase, viewFor } from "../components/atlas/projection";
import { PRINT_INKS } from "../config/designSystem";

class Path {
  moveTo = vi.fn();
  lineTo = vi.fn();
  closePath = vi.fn();
}

function drawing() {
  vi.stubGlobal("Path2D", Path);
  const gradient = { addColorStop: vi.fn() };
  const fills = [];
  const ctx = {
    canvas: { clientWidth: 720, clientHeight: 360 },
    save: vi.fn(),
    restore: vi.fn(),
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    beginPath: vi.fn(),
    clip: vi.fn(),
    rect: vi.fn(),
    setLineDash: vi.fn(),
    stroke: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arc: vi.fn(),
    createRadialGradient: vi.fn(() => gradient),
    fill(path, rule) {
      fills.push({ path, rule, ink: this.fillStyle, alpha: this.globalAlpha });
    },
  };
  return { ctx, fills, gradient };
}

const canvas = { getBoundingClientRect: () => ({ left: 20, top: 30 }) };
const slot = { getBoundingClientRect: () => ({ left: 40, top: 60, width: 360, height: 180 }) };
const world = viewFor(canvas, slot);
function item(key, x, y) {
  const box = { x, y, w: 2, h: 2 };
  return {
    key,
    box,
    parts: [
      {
        box,
        rings: [
          [
            [x, y],
            [x + 1, y],
            [x, y + 1],
          ],
        ],
      },
    ],
  };
}
afterEach(() => vi.unstubAllGlobals());

it("frames the map relative to the canvas and eases between regions", () => {
  expect(world).toEqual({ left: 20, top: 30, w: 360, h: 180, lon: 0, lat: 0, scale: 1 });
  const focus = viewFor(canvas, slot, [90, 0, 60, 30]);
  expect(focus.scale).toBeCloseTo(5.64);
  expect(fly(world, focus, 0)).toEqual(world);
  expect(fly(world, focus, 1).scale).toBeCloseTo(focus.scale);
  expect(fly(world, focus, 0.5).lon).toBe(45);
  expect(fly(world, focus, 0.5).scale).toBeLessThan(fly(world, { ...focus, lon: 0 }, 0.5).scale);
  expect([-1, 0.25, 0.5, 2].map((t) => phase(t, 0, 1))).toEqual([0, 0.15625, 0.5, 1]);
});

it("clips offscreen features and returns the projected outlines used for hit testing", () => {
  const { ctx, fills } = drawing();
  const island = item("island", 12, 4);
  const river = { ...item("river", -32, 7), line: true };
  const items = [island, item("east", 190, 0), item("north", 0, 99), river];
  const hits = paint(ctx, world, {
    atlas: { land: island.parts, items },
    target: island,
    reveal: 1,
    dots: "pattern",
  });
  expect(ctx.rect).toHaveBeenCalledWith(20, 30, 360, 180);
  expect(ctx.clip).toHaveBeenCalledOnce();
  expect(hits.map((hit) => hit.item.key)).toEqual(["island", "river"]);
  const [area, line] = hits;
  expect(area.path.moveTo).toHaveBeenCalledWith(212, 116);
  expect(area.path.lineTo).toHaveBeenCalledWith(213, 116);
  expect(area.path.closePath).toHaveBeenCalledOnce();
  expect(line.path.closePath).not.toHaveBeenCalled();
  expect(fills.some((f) => f.path === line.path)).toBe(false);
  expect(fills.filter((f) => f.path === area.path).map((f) => f.ink)).toEqual([
    PRINT_INKS.coral,
    "pattern",
  ]);
  expect(ctx.arc).toHaveBeenCalledWith(212, 116, 4, 0, 2 * Math.PI);
  expect(ctx.restore.mock.calls).toHaveLength(ctx.save.mock.calls.length);
});

it("distinguishes a partial reveal, a solved island and a faded region in poster mode", () => {
  const { ctx, fills } = drawing();
  const first = { ...item("one", 0, 0), region: "A", missed: true };
  const second = { ...item("two", 20, 0), region: "B", missed: true };
  const hits = paint(ctx, world, {
    atlas: { land: [], items: [first, second] },
    group: { key: "A" },
    poster: true,
    solved: new Set(["two"]),
    reveal: 0.5,
    dots: "pattern",
  });
  expect(ctx.clip).not.toHaveBeenCalled();
  expect(fills.filter((f) => f.path === hits[0].path).map((f) => [f.ink, f.alpha])).toEqual([
    [PRINT_INKS.paper, 1],
    [PRINT_INKS.coral, 0.5],
    ["pattern", 0.5],
  ]);
  expect(fills.at(-1)).toMatchObject({ ink: PRINT_INKS.paper, alpha: 0.23, rule: "evenodd" });
  expect(ctx.arc).toHaveBeenCalledOnce();
});

it.each([0, 0.5, 1])(
  "disables hit testing until the unfolding animation ends at fold %s",
  (fold) => {
    const { ctx, gradient, fills } = drawing();
    const items = [item("front", 0, 0), item("rear", 178, 0)];
    const wave = {
      cx: 140,
      cy: 90,
      distance: 3,
      radius: 60,
      fold,
      coverage: fold === 1 ? 1.6 : 1 + fold,
    };
    expect(paint(ctx, world, { atlas: { land: [], items } }, wave)).toEqual([]);
    expect(fills).toHaveLength(fold === 1 ? 2 : 1);
    expect(fills[0].path.moveTo).toHaveBeenCalledWith(140 + 60 * fold, 90 + 30 * fold);
    if (fold === 1) {
      expect(ctx.createRadialGradient).not.toHaveBeenCalled();
    } else {
      expect(gradient.addColorStop).toHaveBeenCalledWith(1, "transparent");
      expect(ctx.arc).toHaveBeenCalledWith(140, 90, 60 * wave.coverage, 0, 2 * Math.PI);
    }
    expect(ctx.save.mock.calls).toHaveLength(ctx.restore.mock.calls.length);
  }
);
