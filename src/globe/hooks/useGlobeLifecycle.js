import { useCallback, useEffect, useRef } from "react";

import { syncDial } from "../render/globeDial";
import { cullPolygonsBeyondHorizon, getPolygonCullRevision } from "../render/horizonCulling";
import { swapLineMaterialsForWebGPU } from "../render/webgpu/lineMaterialSwap";

/**
 * Native touch listeners. React registers touch handlers as passive, so the
 * preventDefault() calls used by the double-tap zoom gesture were ignored.
 */
export function useGlobeNativeTouch(containerRef, handlers) {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;
    const onStart = (e) => handlersRef.current.handleTouchStart?.(e);
    const onMove = (e) => handlersRef.current.handleTouchMove?.(e);
    const onEnd = (e) => handlersRef.current.handleTouchEnd?.(e);
    el.addEventListener("touchstart", onStart, { passive: false });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd, { passive: true });
    el.addEventListener("touchcancel", onEnd, { passive: true });
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", onEnd);
    };
  }, [containerRef]);
}

// Re-cull at least this often even if the camera did not move (new polygons
// after a mode switch, altitude tweens).
const CULL_REFRESH_MS = 250;

/**
 * Hide countries entirely beyond the horizon before each render (see
 * render/horizonCulling.js). Hooked on scene.onBeforeRender so it runs for
 * every frame the globe actually draws, whatever triggered it.
 */
function useGlobeHorizonCulling(globeEl, dialRef, polygons, strokeWidth) {
  // A reused polygon group retains its initial (possibly dormant) datum.
  // Read widths from the current features instead, once per layer/selection.
  const widths = useRef(null);
  useEffect(() => {
    widths.current = new Map((polygons ?? []).map((d) => [d.__id, strokeWidth(d)]));
  }, [polygons, strokeWidth]);

  useEffect(() => {
    let scene = null;
    let previous = null;
    let waitId = null;
    const last = { x: Number.NaN, y: Number.NaN, z: Number.NaN, at: 0, rev: -1, aspect: 0, fov: 0 };
    const install = () => {
      waitId = null;
      const globe = globeEl.current;
      scene = globe?.scene?.();
      const radius = globe?.getGlobeRadius?.() || 100;
      if (!scene) {
        waitId = setTimeout(install, 100);
        return;
      }
      previous = scene.onBeforeRender;
      scene.onBeforeRender = function cullBeforeRender(renderer, sc, camera, ...rest) {
        // WebGPU flag: polygon stroke LineBasicMaterial → LineBasicNodeMaterial,
        // every frame so a new stroke never reaches the GPU with the GLSL material.
        if (renderer?.isWebGPURenderer) swapLineMaterialsForWebGPU(sc);
        syncDial(dialRef?.current, camera, radius);
        const p = camera.position;
        const now = performance.now();
        const rev = getPolygonCullRevision();
        const moved =
          Math.abs(p.x - last.x) + Math.abs(p.y - last.y) + Math.abs(p.z - last.z) > 0.01;
        if (
          last.widths !== widths.current ||
          moved ||
          camera.aspect !== last.aspect ||
          camera.fov !== last.fov ||
          rev !== last.rev ||
          sc.__tvrsForceNextCull ||
          now - last.at > CULL_REFRESH_MS
        ) {
          cullPolygonsBeyondHorizon(sc, camera, radius, widths.current);
          last.widths = widths.current;
          last.aspect = camera.aspect;
          last.fov = camera.fov;
          last.x = p.x;
          last.y = p.y;
          last.z = p.z;
          last.at = now;
          last.rev = rev;
        }
        return previous?.call(this, renderer, sc, camera, ...rest);
      };
    };
    install();
    return () => {
      if (waitId != null) clearTimeout(waitId);
      if (scene) scene.onBeforeRender = previous || (() => {});
    };
  }, [globeEl, dialRef]);
}

// Keep the last rendered frame for the palette's parallax instead of drawing
// the whole globe beneath each frame of the gesture.
const globeCovered = () =>
  document.hidden ||
  Boolean(document.querySelector("dialog.tvrs-palette:is([data-preview], [open])"));

export function useGlobeVisibilityPause(globeEl, dialRef, polygons, strokeWidth) {
  useGlobeHorizonCulling(globeEl, dialRef, polygons, strokeWidth);
  useEffect(() => {
    let paused = false;
    const handleVisibility = () => {
      const globe = globeEl.current;
      if (!globe) return;
      const covered = globeCovered();
      if (covered === paused) return;
      try {
        if (covered) globe.pauseAnimation?.();
        else globe.resumeAnimation?.();
        paused = covered;
      } catch {}
    };
    // The shared palette mounts directly under body. Ignore changes inside
    // React and inside the result list.
    const observer = new MutationObserver(handleVisibility);
    observer.observe(document.body, { childList: true });
    document.addEventListener("visibilitychange", handleVisibility);
    handleVisibility();
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      observer.disconnect();
    };
  }, [globeEl]);
}

/**
 * WebGL context loss (common on iOS Safari under memory pressure): prevent the
 * default so the browser may restore it, pause meanwhile, resume on restore.
 * Returns an idempotent attach function to call once the globe is ready.
 */
export function useGlobeContextLoss(globeEl) {
  const cleanupRef = useRef(null);
  useEffect(() => () => cleanupRef.current?.(), []);

  return useCallback(() => {
    const canvas = globeEl.current?.renderer?.()?.domElement;
    if (!canvas || cleanupRef.current) return;
    const onLost = (e) => {
      e.preventDefault();
      try {
        globeEl.current?.pauseAnimation?.();
      } catch {}
    };
    const onRestored = () => {
      try {
        if (!globeCovered()) globeEl.current?.resumeAnimation?.();
      } catch {}
    };
    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onRestored);
    cleanupRef.current = () => {
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
    };
  }, [globeEl]);
}
