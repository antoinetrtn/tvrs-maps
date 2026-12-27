import { cleanup, fireEvent, render } from "@testing-library/react";
import React from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import PixelFireworks from "../components/PixelFireworks";
import XpOrbsAnimation from "../components/XpOrbsAnimation";

function point(left, top) {
  return { current: { getBoundingClientRect: () => ({ left, top, width: 20, height: 20 }) } };
}
const route = { sourceRef: point(10, 300), targetRef: point(500, 20), count: 3 };
let ctx;
beforeEach(() => {
  vi.useFakeTimers();
  ctx = { save: () => {}, restore: () => {}, fillRect: vi.fn(), clearRect: vi.fn() };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(ctx);
  vi.spyOn(Math, "random").mockReturnValue(0.75);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("crédite chaque orbe une fois puis notifie la fin au dernier écouteur", () => {
  const collect = vi.fn(),
    old = vi.fn(),
    done = vi.fn();
  const { rerender } = render(
    <XpOrbsAnimation {...route} onOrbCollect={collect} onComplete={old} />
  );
  vi.advanceTimersByTime(180);
  expect(ctx.fillRect).toHaveBeenCalled();
  expect(collect).not.toHaveBeenCalled();
  rerender(<XpOrbsAnimation {...route} onOrbCollect={collect} onComplete={done} />);
  vi.advanceTimersByTime(2000);
  expect(collect).toHaveBeenCalledTimes(route.count);
  expect(old).not.toHaveBeenCalled();
  expect(done).toHaveBeenCalledOnce();
  expect(collect.mock.invocationCallOrder.at(-1)).toBeLessThan(done.mock.invocationCallOrder[0]);
});
it("interrompt la collecte quand la séquence devient inactive", () => {
  const done = vi.fn();
  const { rerender } = render(<XpOrbsAnimation {...route} onComplete={done} />);
  rerender(<XpOrbsAnimation {...route} onComplete={done} active={false} />);
  ctx.clearRect.mockClear();
  vi.advanceTimersByTime(2000);
  expect(ctx.clearRect).not.toHaveBeenCalled();
  expect(done).not.toHaveBeenCalled();
});
it("termine immédiatement sans effets visuels en mouvement réduit", () => {
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  const done = vi.fn();
  const { container } = render(
    <>
      <PixelFireworks />
      <XpOrbsAnimation {...route} onComplete={done} />
    </>
  );
  expect(container.querySelector("canvas")).toBeNull();
  expect(done).toHaveBeenCalledOnce();
});
it("fait monter les fusées, disperse les pixels puis arrête les tirs", () => {
  const { container, unmount } = render(<PixelFireworks duration={1900} />);
  vi.stubGlobal("innerWidth", 580);
  fireEvent(window, new Event("resize"));
  expect(container.querySelector("canvas").width).toBe(580);
  vi.advanceTimersByTime(50);
  const [first, second] = ctx.fillRect.mock.calls;
  expect(second[1]).toBeLessThan(first[1]);
  vi.advanceTimersByTime(3000);
  expect(ctx.fillRect.mock.calls.some(([, , w, h]) => w === h)).toBe(true);
  ctx.fillRect.mockClear();
  vi.advanceTimersByTime(500);
  expect(ctx.fillRect).not.toHaveBeenCalled();
  unmount();
  ctx.clearRect.mockClear();
  vi.advanceTimersByTime(100);
  expect(ctx.clearRect).not.toHaveBeenCalled();
});
