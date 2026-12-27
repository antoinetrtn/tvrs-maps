import { afterEach, expect, it, vi } from "vitest";

import { bindGlobeGesture } from "./useGlobeGesture";

const stage = document.createElement("div");
const root = document.createElement("div");
const graduated = () => stage.hasAttribute("data-dial-active");
const moving = () => root.hasAttribute("data-globe-moving");
function send(type, id, x = 0) {
  const event = new MouseEvent(type, { bubbles: true, clientX: x });
  Object.defineProperty(event, "pointerId", { value: id });
  (type === "pointerdown" ? stage : window).dispatchEvent(event);
}
let cleanup;
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("hides the scale on a tap release and ignores a different pointer", () => {
  cleanup = bindGlobeGesture(stage, root);
  send("pointerdown", 1);
  send("pointerup", 2);
  expect(graduated()).toBe(true);
  expect(moving()).toBe(false);
  send("pointerup", 1);
  expect(graduated()).toBe(false);
  expect(moving()).toBe(false);
});

it("keeps taps visible and restores the controls after the last pointer", () => {
  cleanup = bindGlobeGesture(stage, root);
  send("pointerdown", 1);
  expect(graduated()).toBe(true);
  send("pointermove", 1, 3);
  expect(moving()).toBe(false);
  send("pointermove", 1, 20);
  expect(moving()).toBe(true);
  send("pointerup", 1);
  expect(moving()).toBe(false);
  send("pointerdown", 1);
  send("pointerdown", 2);
  send("pointerup", 1);
  expect(moving()).toBe(true);
  expect(graduated()).toBe(true);
  send("pointercancel", 2);
  expect(graduated()).toBe(false);
  expect(moving()).toBe(false);
});
it("restores after a wheel sequence, loss of focus or unmount", () => {
  vi.useFakeTimers();
  cleanup = bindGlobeGesture(stage, root);
  stage.dispatchEvent(new Event("wheel"));
  expect(moving()).toBe(true);
  expect(graduated()).toBe(true);
  vi.advanceTimersByTime(180);
  expect(graduated()).toBe(false);
  expect(moving()).toBe(false);
  send("pointerdown", 1);
  send("pointermove", 1, 9);
  window.dispatchEvent(new Event("blur"));
  expect(graduated()).toBe(false);
  expect(moving()).toBe(false);
  stage.dispatchEvent(new Event("wheel"));
  cleanup();
  expect(graduated()).toBe(false);
  expect(moving()).toBe(false);
});
