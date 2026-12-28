import React, { useEffect, useLayoutEffect, useRef } from "react";

import InvaderAvatar from "./InvaderAvatar.jsx";
import { Toast } from "./ui/Toast.jsx";

const TOAST_MS = 4000;
const STAGGER_MS = 240;

const AchievementItem = ({ achievement, index, onDismiss, compact }) => {
  const { id, title, message, invaderId, color } = achievement;
  // Each card lives TOAST_MS after its own (staggered) appearance.
  const delayRef = useRef(index * STAGGER_MS);
  useEffect(() => {
    const timer = setTimeout(() => onDismiss(id), TOAST_MS + delayRef.current);
    return () => clearTimeout(timer);
  }, [id, onDismiss]);

  return (
    <li
      className="achievement-stack-item"
      title={compact ? message : undefined}
      style={{ "--i": index }}
    >
      <Toast
        tone="success"
        title={title}
        message={compact && title && message ? <span className="sr-only">{message}</span> : message}
        icon={<InvaderAvatar invaderId={invaderId} color={color} size={compact ? 20 : 36} />}
        onClose={() => onDismiss(id)}
      />
    </li>
  );
};

/**
 * Ordered stack of achievement toasts. Its height is published as --achievement-stack-h on
 * <html> so the end screen can reserve the space on mobile (no overlap with title or buttons).
 */
const AchievementStack = ({ achievements, onDismiss, roundViewport = null }) => {
  // Leave the active target clear. Only mounted cards start their dismissal timer.
  const visible = roundViewport ? achievements.slice(0, 1) : achievements;
  const offset = roundViewport ? (roundViewport.top ?? 0) : null;
  const ref = useRef(null);

  useLayoutEffect(() => {
    const root = document.documentElement;
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const update = () => {
      // Bottom edge of the stack (top offset included) so the reserved room clears it.
      const h = el.childElementCount ? Math.ceil(el.getBoundingClientRect().bottom) : 0;
      root.style.setProperty("--achievement-stack-h", `${h}px`);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.style.removeProperty("--achievement-stack-h");
    };
  }, [offset]);

  return (
    <ol
      ref={ref}
      className="achievement-stack"
      role="status"
      aria-live="polite"
      data-count={visible.length}
      data-in-round={Boolean(roundViewport)}
      style={roundViewport ? { "--round-offset": `${offset}px` } : undefined}
    >
      {visible.map((a, i) => (
        <AchievementItem
          key={a.id}
          achievement={a}
          compact={Boolean(roundViewport)}
          index={i}
          onDismiss={onDismiss}
        />
      ))}
    </ol>
  );
};

export default React.memo(AchievementStack);
