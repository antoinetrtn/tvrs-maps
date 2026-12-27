import { useEffect } from "react";

// Observe the manual gesture only. Camera flights, a simple selection tap and
// the keyboard must leave the answer controls in place.
export function bindGlobeGesture(stage, root) {
  const pointers = new Map();
  const events = new AbortController();
  const options = { capture: true, passive: true, signal: events.signal };
  let timer;
  function hide() {
    clearTimeout(timer);
    root.setAttribute("data-globe-moving", "");
  }
  function show() {
    if (pointers.size) return;
    stage.removeAttribute("data-dial-active");
    root.removeAttribute("data-globe-moving");
  }
  function reset() {
    clearTimeout(timer);
    pointers.clear();
    show();
  }
  function finish(event) {
    if (pointers.delete(event.pointerId)) show();
  }
  stage.addEventListener(
    "pointerdown",
    (event) => {
      // Contact reveals the scale. Only a drag or pinch hides the HUD.
      stage.setAttribute("data-dial-active", "");
      pointers.set(event.pointerId, [event.clientX, event.clientY]);
      if (pointers.size > 1) hide();
    },
    options
  );
  window.addEventListener(
    "pointermove",
    (event) => {
      const start = pointers.get(event.pointerId);
      if (!start || root.hasAttribute("data-globe-moving")) return;
      if (Math.hypot(event.clientX - start[0], event.clientY - start[1]) > 5) hide();
    },
    options
  );
  for (const type of ["pointerup", "pointercancel"]) window.addEventListener(type, finish, options);
  stage.addEventListener(
    "wheel",
    () => {
      stage.setAttribute("data-dial-active", "");
      hide();
      timer = setTimeout(show, 170);
    },
    options
  );
  window.addEventListener("blur", reset, options);
  window.addEventListener("keydown", reset, options);
  document.addEventListener("visibilitychange", reset, options);
  return () => {
    events.abort();
    reset();
  };
}

export function useGlobeGesture(ref, enabled) {
  useEffect(() => {
    const stage = ref.current;
    const root = stage?.closest(".app-container");
    if (enabled && root) return bindGlobeGesture(stage, root);
  }, [ref, enabled]);
}
