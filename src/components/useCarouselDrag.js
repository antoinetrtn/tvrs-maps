import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { triggerSelectionHaptic } from "../utils/haptics";
import { trackReel } from "./ui/alignReel";

export default function useCarouselDrag({
  activeIndex,
  totalModes,
  onSelectIndex,
  reducedMotion = false,
  exiting = false,
}) {
  const [isDragging, setIsDragging] = useState(false);
  const stageRef = useRef(null);
  const block = useRef(false);
  const latest = useRef(null);
  const release = useRef(null);
  useLayoutEffect(() => {
    latest.current = { activeIndex, totalModes, onSelectIndex, exiting };
  }, [activeIndex, totalModes, onSelectIndex, exiting]);
  const cleanup = useRef(null);
  const guardClick = useCallback((e) => {
    if (block.current && e.detail) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, []);
  const handlePointerDown = useCallback(
    (e) => {
      if (exiting || e.isPrimary === false || e.button > 0) return;
      const stage = stageRef.current;
      clearTimeout(release.current);
      block.current = false;
      setIsDragging(true);
      cleanup.current = trackReel(stage, e, {
        reduced: reducedMotion,
        resume: cleanup.current,
        onActivate: triggerSelectionHaptic,
        onDrag() {
          block.current = true;
        },
        onEnd() {
          setIsDragging(false);
          release.current = setTimeout(() => {
            block.current = false;
          }, 100);
        },
        turn(step) {
          const current = latest.current;
          if (current.exiting || !current.totalModes) return;
          const index =
            (current.activeIndex + (step % current.totalModes) + current.totalModes) %
            current.totalModes;
          // Align the new mode and its haptic in the same paint as the offset.
          flushSync(() => current.onSelectIndex(index));
        },
      });
    },
    [exiting, reducedMotion]
  );
  useEffect(
    () => () => {
      cleanup.current?.();
      clearTimeout(release.current);
    },
    []
  );
  return { stageRef, isDragging, wasDraggingRef: block, handlePointerDown, guardClick };
}
