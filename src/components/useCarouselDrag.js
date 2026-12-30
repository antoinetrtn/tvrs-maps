import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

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
      const start = e.clientX;
      const startY = e.clientY;
      const id = e.pointerId;
      clearTimeout(release.current);
      block.current = false;
      setIsDragging(true);
      function move(event) {
        if (event.pointerId !== id) return;
        const dx = event.clientX - start;
        if (Math.abs(event.clientY - startY) > Math.abs(dx)) return;
        if (Math.abs(dx) < 12 && !block.current) return;
        block.current = true;
        if (!reducedMotion) {
          stage.dataset.moving = "";
          stage.style.setProperty("--drag-x", `${dx}px`);
        }
      }
      function finish(event) {
        if (event.pointerId !== id) return;
        cleanup.current();
        setIsDragging(false);
        release.current = setTimeout(() => {
          block.current = false;
        }, 100);
        const dx = event.clientX - start;
        if (
          event.type !== "pointerup" ||
          Math.abs(dx) < 24 ||
          Math.abs(event.clientY - startY) > Math.abs(dx) / 2
        )
          return;
        block.current = true;
        const current = latest.current;
        if (current.exiting || !current.totalModes) return;
        current.onSelectIndex(
          (current.activeIndex + (dx < 0 ? 1 : -1) + current.totalModes) % current.totalModes
        );
      }
      cleanup.current = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", finish);
        window.removeEventListener("pointercancel", finish);
        delete stage.dataset.moving;
        stage.style.removeProperty("--drag-x");
        cleanup.current = null;
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", finish);
      window.addEventListener("pointercancel", finish);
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
