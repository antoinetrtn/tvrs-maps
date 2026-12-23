import { useEffect, useRef, useState } from "react";

import { BREAKPOINTS, KEYBOARD_CLOSE_DELAY_MS } from "../config/gameConstants";

// A software keyboard can shrink both viewports (Android) or only the
// visual viewport (iOS). Keep one full-size scene across all intermediate
// resize events. A width change, including rotation, starts a new frame.
function measureViewport(previous) {
  const vv = window.visualViewport;
  const width = vv?.width ?? window.innerWidth;
  const editing = document.activeElement?.matches("input, textarea, [contenteditable=true]");
  const keepFrame =
    previous &&
    width < BREAKPOINTS.desktop &&
    Math.abs(width - previous.width) <= 2 &&
    (editing || previous.height < previous.sceneHeight * 0.85);
  return {
    width,
    height: vv?.height ?? window.innerHeight,
    top: vv?.offsetTop ?? 0,
    left: vv?.offsetLeft ?? 0,
    sceneHeight: keepFrame
      ? Math.max(previous.sceneHeight, window.innerHeight)
      : window.innerHeight,
  };
}

export function useViewport() {
  const [viewport, setViewport] = useState(measureViewport);
  const viewportFrameRef = useRef(null);

  useEffect(() => {
    const handleResize = () => {
      if (viewportFrameRef.current) {
        cancelAnimationFrame(viewportFrameRef.current);
      }
      viewportFrameRef.current = requestAnimationFrame(() => {
        setViewport((prev) => {
          const nextViewport = measureViewport(prev);
          const changed =
            prev.sceneHeight !== nextViewport.sceneHeight ||
            Math.abs(prev.width - nextViewport.width) > 1 ||
            Math.abs(prev.height - nextViewport.height) > 1 ||
            Math.abs(prev.top - nextViewport.top) > 1 ||
            Math.abs(prev.left - nextViewport.left) > 1;
          return changed ? nextViewport : prev;
        });
      });
    };

    window.addEventListener("resize", handleResize);
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", handleResize);
      window.visualViewport.addEventListener("scroll", handleResize);
    }

    return () => {
      if (viewportFrameRef.current) {
        cancelAnimationFrame(viewportFrameRef.current);
      }
      window.removeEventListener("resize", handleResize);
      if (window.visualViewport) {
        window.visualViewport.removeEventListener("resize", handleResize);
        window.visualViewport.removeEventListener("scroll", handleResize);
      }
    };
  }, []);

  const mobile = viewport.width < BREAKPOINTS.desktop;
  const keyboardModeCandidate =
    mobile && (viewport.height < viewport.sceneHeight * 0.85 || viewport.top > 20);
  const [isKeyboardMode, setIsKeyboardMode] = useState(false);
  const effectiveKeyboardMode = mobile && (keyboardModeCandidate || isKeyboardMode);

  useEffect(() => {
    if (!mobile) {
      setIsKeyboardMode(false);
      return undefined;
    }

    if (keyboardModeCandidate) {
      setIsKeyboardMode(true);
      return undefined;
    }

    const closeTimer = setTimeout(() => setIsKeyboardMode(false), KEYBOARD_CLOSE_DELAY_MS);
    return () => clearTimeout(closeTimer);
  }, [keyboardModeCandidate, mobile]);

  return {
    viewport,
    isKeyboardMode: effectiveKeyboardMode,
  };
}
