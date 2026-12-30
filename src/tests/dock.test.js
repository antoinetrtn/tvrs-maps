import { fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const media = new EventTarget();
const mouse = { matches: true };
const reduced = { matches: false };
let nav, first, next, unbind;

function box(node, top, height) {
  const rect = { top, bottom: top + height, right: 84, height };
  node.getClientRects = () => [rect];
  node.getBoundingClientRect = () => rect;
}

beforeEach(async () => {
  media.matches = true;
  reduced.matches = false;
  vi.stubGlobal("matchMedia", (query) => {
    if (query.includes("hover:")) return mouse;
    if (query.includes("reduced-motion")) return reduced;
    return media;
  });
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    }
  );
  const { bindDock } = await import("../components/ui/dock");
  nav = document.createElement("nav");
  first = document.createElement("button");
  first.className = "tvrs-dock-item";
  first.dataset.tip = "Solo";
  first.setAttribute("aria-current", "true");
  next = document.createElement("button");
  next.className = "tvrs-dock-item";
  next.setAttribute("aria-label", "Vol");
  box(nav, 0, 180);
  box(first, 60, 44);
  box(next, 108, 44);
  nav.append(first, next);
  document.body.append(nav);
  unbind = bindDock(nav);
});
afterEach(() => {
  unbind();
  nav.remove();
  vi.unstubAllGlobals();
});

it("labels the hovered mode, ignores touch and removes the bubble on resize", () => {
  const tip = document.querySelector(".tvrs-dock-tip");
  fireEvent.pointerOver(first, { pointerType: "touch" });
  expect(tip.hasAttribute("data-show")).toBe(false);
  fireEvent.pointerOver(first, { pointerType: "mouse" });
  expect(tip.textContent).toBe("Solo");
  expect(tip.style.left).toBe("94px");
  expect(tip.style.top).toBe("82px");
  fireEvent.pointerOut(first);
  expect(tip.hasAttribute("data-show")).toBe(false);
  next.focus();
  expect(tip.textContent).toBe("Vol");
  media.matches = false;
  media.dispatchEvent(new Event("change"));
  expect(tip.isConnected).toBe(false);
  expect(nav.querySelector(".tvrs-switch")).toBeNull();
  expect(document.querySelector(".tvrs-apps")).toBeNull();
});

it("keeps arrow keys inside the app switcher and restores focus on Escape", () => {
  const toggle = nav.querySelector(".tvrs-switch");
  const menu = document.querySelector(".tvrs-apps");
  toggle.click();
  fireEvent.keyDown(toggle, { key: "ArrowUp" });
  expect(document.activeElement).toBe(menu.lastElementChild);
  fireEvent.keyDown(document.activeElement, { key: "ArrowDown" });
  expect(document.activeElement).toBe(menu.firstElementChild);
  fireEvent.keyDown(document.activeElement, { key: "Escape" });
  expect(document.activeElement).toBe(toggle);
  expect(menu.showPopover ? !menu.matches(":popover-open") : menu.hidden).toBe(true);
});

it("moves the active marker, honors reduced motion and reveals offscreen modes", async () => {
  first.animate = vi.fn();
  next.animate = vi.fn();
  next.scrollIntoView = vi.fn();
  next.setAttribute("aria-current", "true");
  first.removeAttribute("aria-current");
  await Promise.resolve();
  expect(next.animate).toHaveBeenCalledOnce();
  reduced.matches = true;
  first.setAttribute("aria-current", "true");
  next.removeAttribute("aria-current");
  await Promise.resolve();
  expect(first.animate).not.toHaveBeenCalled();
  box(next, 170, 44);
  next.setAttribute("aria-current", "true");
  first.removeAttribute("aria-current");
  await Promise.resolve();
  expect(next.scrollIntoView).toHaveBeenCalledWith({ block: "nearest", inline: "nearest" });
});
