import { useLayoutEffect, useRef } from "react";

import { PRINT_INKS } from "../../config/designSystem";
import {
  animateGlobePov,
  CAMERA_FOV_DEG,
  cancelGlobePovTween,
  clampGlobeAltitude,
} from "../../globe/render/globeAltitude";
import { fly, paint, phase, viewFor } from "./projection";

function paper(canvas) {
  const scale = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(canvas.clientWidth * scale);
  canvas.height = Math.round(canvas.clientHeight * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  const tile = document.createElement("canvas");
  tile.width = tile.height = Math.round(3 * scale);
  const d = tile.getContext("2d");
  d.fillStyle = PRINT_INKS.dots;
  d.fillRect(0, 0, scale, scale);
  const dots = ctx.createPattern(tile, "repeat");
  dots.setTransform(new DOMMatrix().scale(1 / scale));
  return { ctx, dots };
}

function camera(canvas) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  const focal = h / (2 * Math.tan((CAMERA_FOV_DEG * Math.PI) / 360));
  const fit = Math.min(w * 0.42, h * 0.32);
  const distance = 1 + clampGlobeAltitude(Math.hypot(1, focal / fit) - 1);
  return { cx: w / 2, cy: h / 2, distance, radius: focal / Math.sqrt(distance ** 2 - 1) };
}

function printFrame(state, t) {
  const { ctx, style, world, dest, pose } = state;
  const fold = phase(t, 880, 1620);
  const coverage = phase(t, 455, 1590) * 1.95;
  const wave = { ...pose, fold, coverage };
  const travel = style.atlas.focus ? phase(t, 1390, 1870) : 1;
  const view = travel === 1 ? dest : fly(world, dest, travel);
  const reveal = phase(t, 1500, 1940);
  return paint(ctx, view, { ...style, reveal }, fold < 1 ? wave : null);
}

function enter(state, globe, onReady) {
  const { canvas, slot } = state;
  const pose = camera(canvas);
  const world = viewFor(canvas, slot);
  cancelGlobePovTween(globe);
  animateGlobePov(globe, { lat: 0, lng: 0, altitude: pose.distance - 1 }, 720);
  const start = performance.now();
  const root = canvas.parentElement;
  function step(now) {
    const t = now - start;
    const score = phase(t, 1430, 1840);
    root.style.setProperty("--arrival", score);
    root.style.setProperty("--caption", phase(t, 140, 450) * (1 - phase(t, 905, 1250)));
    root.style.setProperty("--legend", phase(t, 1620, 1940));
    if (t > 455) state.hits = printFrame({ ...state, pose, world }, t);
    if (t < 1940) state.frame = requestAnimationFrame(step);
    else onReady();
  }
  state.frame = requestAnimationFrame(step);
}

function move(state, from, ms) {
  const start = performance.now();
  const { ctx, dest, style } = state;
  function step(now) {
    const t = ms ? phase(now - start, 0, ms) : 1;
    state.view = t === 1 ? dest : fly(from, dest, t);
    state.hits = paint(ctx, state.view, style);
    if (t < 1) state.frame = requestAnimationFrame(step);
  }
  step(start);
}

export function usePrint({
  atlas,
  sceneRef,
  target,
  group,
  solved,
  poster,
  opening,
  onReady,
  reduced,
  exploring,
}) {
  const canvas = useRef(null),
    slot = useRef(null),
    stateRef = useRef({});
  useLayoutEffect(() => {
    if (exploring) return;
    const state = stateRef.current,
      node = canvas.current;
    const fit = target?.box;
    const focus = fit
      ? [fit.x, fit.y, Math.max(3, fit.w * 1.95), Math.max(3, fit.h * 1.95)]
      : group?.focus || atlas.focus;
    const layout = () => {
      if (!node.clientWidth || !node.clientHeight) return;
      if (
        !state.ctx ||
        state.canvas !== node ||
        state.w !== node.clientWidth ||
        state.h !== node.clientHeight
      ) {
        const sheet = paper(node);
        if (!sheet) {
          onReady();
          return;
        }
        Object.assign(state, sheet, { w: node.clientWidth, h: node.clientHeight, canvas: node });
      }
      state.slot = slot.current;
      state.dest = viewFor(node, state.slot, focus);
      state.style = {
        atlas,
        target,
        group,
        solved,
        poster,
        bounds: state.dest,
        dots: state.dots,
        reveal: 1,
      };
    };
    layout();
    if (!state.ctx) return;
    if (opening && !reduced) enter(state, sceneRef.current, onReady);
    else {
      if (opening) onReady();
      move(state, state.view, reduced || !state.view ? 0 : target ? 710 : 530);
    }
    const observer = new ResizeObserver(() => {
      if (!node.isConnected) return;
      const last = state.dest;
      layout();
      if (!opening && Object.keys(last).some((k) => last[k] !== state.dest[k])) {
        cancelAnimationFrame(state.frame);
        move(state, null, 0);
      }
    });
    observer.observe(node);
    observer.observe(slot.current);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(state.frame);
    };
  }, [atlas, sceneRef, target, group, solved, poster, opening, onReady, reduced, exploring]);

  function pick(event) {
    const { ctx, hits = [] } = stateRef.current;
    if (!ctx) return;
    const rect = ctx.canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) * ctx.canvas.width) / rect.width;
    const y = ((event.clientY - rect.top) * ctx.canvas.height) / rect.height;
    return hits.find(({ item, path }) =>
      item.line ? ctx.isPointInStroke(path, x, y) : ctx.isPointInPath(path, x, y, "evenodd")
    )?.item;
  }
  return { canvas, slot, pick };
}
