import { useEffect, useRef } from "react";

import { prefersReducedMotion } from "../../hooks/usePrefersReducedMotion";

const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

const VARS = { x: "--globe-panel-shift", y: "--globe-keyboard-shift" };

/**
 * Smoothly animates the globe wrapper's screen-space shift without React
 * re-renders: x = desktop data panel, y = mobile keyboard (keeps the selected
 * country centred in the part of the screen that is actually visible).
 * Only the camera lens zooms. The sky and the size of the canvas stay fixed.
 */
export function useGlobePanelShift(
  { x: toX, y: toY, zoom: toZoom },
  elementRef,
  globeEl,
  durationMs = 420
) {
  const shiftRef = useRef({ x: toX, y: toY, zoom: 1 });
  const rafRef = useRef(null);

  useEffect(() => {
    const el = elementRef?.current;
    const from = { ...shiftRef.current };

    const apply = (x, y, zoom) => {
      shiftRef.current = { x, y, zoom };
      const camera = globeEl.current?.camera?.();
      if (camera && camera.zoom !== zoom) {
        camera.zoom = zoom;
        camera.updateProjectionMatrix();
      }
      if (el) {
        el.style.setProperty(VARS.x, `${x}px`);
        el.style.setProperty(VARS.y, `${y}px`);
      }
    };

    if (
      prefersReducedMotion() ||
      (Math.abs(toX - from.x) < 0.5 && Math.abs(toY - from.y) < 0.5 && from.zoom === toZoom)
    ) {
      apply(toX, toY, toZoom);
      return undefined;
    }

    let last = performance.now();
    let elapsed = 0;
    const tick = (now) => {
      elapsed += Math.max(0, Math.min(now - last, durationMs / 8));
      last = now;
      const t = Math.min(1, elapsed / durationMs);
      const k = easeOutCubic(t);
      apply(
        from.x + (toX - from.x) * k,
        from.y + (toY - from.y) * k,
        from.zoom + (toZoom - from.zoom) * k
      );
      if (t < 1) rafRef.current = requestAnimationFrame(tick);
    };

    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [toX, toY, toZoom, durationMs, elementRef, globeEl]);
}
