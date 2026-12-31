// One physical node per destination. Move the far edge around the back of
// the reel instead of animating it across the selected item.
export function alignReel(rail, active) {
  const count = rail.children.length;
  const half = Math.floor(count / 2);
  const moving = rail.hasAttribute("data-moving");
  const focused = rail.contains(rail.ownerDocument.activeElement);
  Array.from(rail.children).forEach((item, index) => {
    const slot = ((index - active + half + count) % count) - half;
    const old = item.style.getPropertyValue("--slot");
    const jump = old !== "" && Math.abs(Number(old) - slot) > half;
    item.toggleAttribute("data-wrap", jump && !moving);
    item.style.setProperty("--slot", String(slot));
    item.toggleAttribute("data-away", Math.abs(slot) > 1);
    item.tabIndex = slot ? -1 : 0;
  });
  if (focused) rail.children[active].focus({ preventScroll: true });
}

// Keep the unconsumed distance under the pointer. The selected tile moves
// back to slot zero at each crossing, including coalesced pointer events.
export function trackReel(rail, start, options) {
  const { vertical, reduced, turn, tension, preview, onDrag, onEnd } = options;
  const tile = rail.querySelector('[aria-current="true"]');
  const rolling = tile && rail.children.length > 2;
  const span = rolling ? tile.getBoundingClientRect()[vertical ? "height" : "width"] : 0;
  const axis = vertical ? "clientY" : "clientX";
  const cross = vertical ? "clientX" : "clientY";
  let origin = start[axis];
  let since = start.timeStamp;
  let dragging = false;
  let crossed = false;
  let level = 0;
  let frame;

  function paint(offset) {
    if (reduced) return;
    if (tile) {
      rail.dataset.moving = offset < 0 ? "next" : "previous";
      rail.style.setProperty("--drag-x", `${offset}px`);
    }
    preview?.(offset);
  }

  function advance(position, time) {
    let offset = position - origin;
    if (span > 1) {
      // Allow for subpixel rounding of touch coordinates and CSS thirds.
      while (Math.abs(offset) >= span - 0.5) {
        const direction = Math.sign(offset);
        origin += direction * span;
        offset = position - origin;
        crossed = true;
        since = time;
        level = 0;
        turn(-direction);
      }
      const progress = Math.abs(offset) / span;
      const next = progress >= 0.88 ? 2 : progress >= 0.72 ? 1 : 0;
      if (next > level && time - since >= 320) tension?.(next);
      level = Math.max(level, next);
      if (Math.abs(offset) < 1) offset = 0;
    }
    paint(offset);
    return offset;
  }

  function move(event) {
    if (event.pointerId !== start.pointerId || dragging) return;
    const distance = Math.abs(event[axis] - start[axis]);
    const sideways = Math.abs(event[cross] - start[cross]);
    if (Math.max(distance, sideways) < 8) return;
    if (sideways > distance) {
      cleanup();
      onEnd?.();
      return;
    }
    dragging = true;
    if (!reduced && tile) rail.dataset.moving = "";
    onDrag();
  }

  function follow(event) {
    if (event.pointerId !== start.pointerId) return;
    move(event);
    if (dragging) advance(event[axis], event.timeStamp);
  }

  function detach() {
    window.removeEventListener("pointermove", follow);
    window.removeEventListener("pointerup", finish);
    window.removeEventListener("pointercancel", finish);
    window.removeEventListener("blur", cancel);
  }

  function cleanup() {
    detach();
    if (frame) cancelAnimationFrame(frame);
    delete rail.dataset.moving;
    rail.style.removeProperty("--drag-x");
  }

  function cancel() {
    cleanup();
    if (dragging) preview?.(0);
    onEnd?.();
  }

  function snap(offset) {
    const target = Math.sign(offset) * span;
    const started = performance.now();
    const duration = reduced ? 0 : 65 + 90 * (1 - Math.abs(offset) / span);
    function settle(now) {
      if (now - started >= duration) {
        turn(-Math.sign(target));
        cleanup();
        return;
      }
      const remaining = (1 - (now - started) / duration) ** 2;
      paint(target + (offset - target) * remaining);
      frame = requestAnimationFrame(settle);
    }
    settle(started);
  }

  function finish(event) {
    if (event.pointerId !== start.pointerId) return;
    if (event.type === "pointercancel" || !dragging) return cancel();
    detach();
    onEnd?.();
    const dx = event[axis] - origin;
    // The pair of fixed buttons and the 3D scene have no rotating slots.
    if (!span) {
      cleanup();
      if (Math.abs(dx) >= 24) turn(-Math.sign(dx));
      else preview?.(0);
      return;
    }
    const offset = advance(event[axis], event.timeStamp);
    const flick = !crossed && event.timeStamp - since < 180 && Math.abs(offset) >= 24;
    if (Math.abs(offset) >= span / 2 || flick) snap(offset);
    else cleanup();
  }

  window.addEventListener("pointermove", follow);
  window.addEventListener("pointerup", finish);
  window.addEventListener("pointercancel", finish);
  window.addEventListener("blur", cancel);
  return cleanup;
}
