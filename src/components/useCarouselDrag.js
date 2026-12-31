import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { triggerReelTension } from "../utils/haptics";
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
      cleanup.current?.();
      const stage = stageRef.current;
      clearTimeout(release.current);
      block.current = false;
      setIsDragging(true);
      cleanup.current = trackReel(stage, e, {
        reduced: reducedMotion,
        tension: triggerReelTension,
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
          const index = (current.activeIndex + step + current.totalModes) % current.totalModes;
          // Commit each crossed mode before handling the next one in this event.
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
