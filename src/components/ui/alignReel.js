// One physical node per destination. Move the far edge around the back of
// the reel instead of animating it across the selected item.
export function alignReel(rail, active) {
  const count = rail.children.length;
  const finite = rail.hasAttribute("data-finite");
  const half = Math.floor(count / 2);
  const moving = rail.hasAttribute("data-moving");
  const focused = rail.contains(rail.ownerDocument.activeElement);
  Array.from(rail.children).forEach((item, index) => {
    const slot = finite ? index - active : ((index - active + half + count) % count) - half;
    const old = item.style.getPropertyValue("--slot");
    const jump = !finite && old !== "" && Math.abs(Number(old) - slot) > half;
    item.toggleAttribute("data-wrap", jump && !moving);
    if (old !== String(slot)) item.style.setProperty("--slot", String(slot));
    if (finite || Math.abs(slot) <= 1) item.removeAttribute("data-away");
    else {
      const away = Math.abs(slot) === 2 ? "edge" : "far";
      if (item.dataset.away !== away) item.dataset.away = away;
    }
    const tab = slot ? -1 : 0;
    if (item.tabIndex !== tab) item.tabIndex = tab;
  });
  if (focused) rail.children[active].focus({ preventScroll: true });
}

// Estimate release speed from the last part of the stroke. A pause or
// reversal clears the previous impulse, even after a long, slow start.
function releaseSpeed(start, axis) {
  let last = start;
  let speed = 0;
  return (point) => {
    const dt = point.timeStamp - last.timeStamp;
    const dx = point[axis] - last[axis];
    if (dt > 64) speed = 0;
    else if (dx) {
      const sample = dx / Math.max(dt, 8);
      const weight = speed * dx <= 0 ? 1 : Math.min(1, dt / 24);
      speed += (sample - speed) * weight;
    } else speed *= Math.max(0, 1 - dt / 48);
    last = point;
    return speed;
  };
}

// A short flick can finish the current interval. Never queue inertia
// beyond the next tile or continue in the opposite direction on release.
function landing(offset, span, speed, crossed) {
  const distance = Math.abs(offset);
  const towards = speed * Math.sign(offset);
  const threshold = crossed ? span * 0.36 : Math.min(22, span * 0.27);
  const flick = towards >= 0.45 && distance >= threshold;
  const projected = distance + Math.max(-0.3 * span, Math.min(0.35 * span, towards * 42));
  const commit = flick || (distance >= span / 2 && projected >= span / 2);
  return commit ? Math.sign(offset) * span : 0;
}

export function trackReel(rail, start, options) {
  const { vertical, reduced, turn, preview, onDrag, onEnd, onActivate } = options;
  const tile = rail.querySelector('[aria-current="true"]');
  const count = rail.children.length;
  const finite = rail.hasAttribute("data-finite");
  const rolling = tile && count > (finite ? 1 : 2);
  const span = rolling ? tile.getBoundingClientRect()[vertical ? "height" : "width"] : 0;
  const axis = vertical ? "clientY" : "clientX";
  const cross = vertical ? "clientX" : "clientY";
  // Mesurer avant d'enlever le décalage précédent. Une lecture entre son
  // retrait et sa reprise lancerait une transition CSS vers le centre.
  const residual = options.resume?.() ?? 0;
  const carry = reduced ? 0 : residual;
  let origin = start[axis] - carry;
  let index = finite ? Array.from(rail.children).indexOf(tile) : 0;
  let dragging = false;
  let crossed = false;
  let awaitingActivation = false;
  let position = carry;
  const velocity = releaseSpeed(start, axis);
  // WebKit vérifie que le clic du commutateur appartient encore au geste.
  // Un callback d'animation n'a plus ce contexte, même une image plus tard.
  const nativeSwitch =
    start.pointerType === "touch" &&
    typeof navigator.vibrate !== "function" &&
    "switch" in HTMLInputElement.prototype;
  let frame;
  let pending;

  // Absorber la course au-delà des deux butées, y compris si plusieurs
  // crans arrivent en une image. Le retour suit le doigt dès le premier pixel.
  function constrain(point) {
    if (!finite || !span) return;
    const min = (index + 1 - count) * span;
    const max = index * span;
    origin = point - Math.max(min, Math.min(max, point - origin));
  }

  function paint(offset) {
    position = offset;
    if (reduced) return;
    if (tile) {
      const side = offset < 0 ? "next" : "previous";
      if (rail.dataset.moving !== side) rail.dataset.moving = side;
      rail.style.setProperty("--drag-x", `${offset}px`);
    }
    preview?.(offset);
  }

  function stepsAt(offset) {
    return span > 1 ? Math.sign(offset) * Math.floor((Math.abs(offset) + 0.5) / span) : 0;
  }

  // Un point reçu peut couvrir plusieurs cases. Ne pas produire de
  // sélections intermédiaires invisibles ou de vibrations superposées.
  function advance(point, steps = stepsAt(point - origin)) {
    index -= steps;
    origin += steps * span;
    paint(point - origin);
    if (!steps) return;
    crossed = true;
    turn(-steps);
    // Au premier contact tactile, Chrome peut attendre pointerup avant
    // d'autoriser le moteur. Ne retenir que le dernier choix visible.
    awaitingActivation =
      !reduced &&
      start.pointerType === "touch" &&
      typeof navigator.vibrate === "function" &&
      navigator.userActivation?.hasBeenActive === false;
  }

  function move(event) {
    if (event.pointerId !== start.pointerId || dragging) return;
    const distance = Math.abs(event[axis] - start[axis]);
    const sideways = Math.abs(event[cross] - start[cross]);
    if (Math.max(distance, sideways) < (rolling ? 4 : 8)) return;
    if (sideways > distance) return;
    dragging = true;
    if (!reduced && tile) {
      for (const item of rail.querySelectorAll("[data-wrap]")) item.removeAttribute("data-wrap");
      if (!rail.hasAttribute("data-moving")) rail.dataset.moving = "";
    }
    onDrag();
  }

  function follow(event) {
    if (event.pointerId !== start.pointerId) return;
    move(event);
    if (!dragging) {
      const sideways = Math.abs(event[cross] - start[cross]);
      if (sideways >= 8) cancel();
      return;
    }
    if (!rolling) return advance(event[axis]);
    for (const point of event.getCoalescedEvents?.() ?? []) {
      if (point.timeStamp < event.timeStamp) velocity(point);
    }
    velocity(event);
    constrain(event[axis]);
    if (reduced || nativeSwitch) return advance(event[axis]);
    // Translate immediately within a slot. Only commit the latest crossing
    // of the frame, so the motor never reports a logo that was not painted.
    pending = event[axis];
    if (frame) return;
    if (Math.abs(pending - origin) < span - 0.5) return paint(pending - origin);
    frame = requestAnimationFrame(() => {
      frame = undefined;
      advance(pending);
    });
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
    position = 0;
    delete rail.dataset.moving;
    rail.style.removeProperty("--drag-x");
  }

  function cancel() {
    cleanup();
    if (dragging) preview?.(0);
    onEnd?.();
  }

  function snap(target, speed) {
    const from = position;
    const distance = Math.abs(target - from);
    const towards = Math.max(0, speed * Math.sign(target - from));
    if (reduced || distance < 0.5) return land();
    const duration = Math.min(
      60 + (85 * distance) / span,
      (2 * distance) / Math.max(0.01, towards)
    );
    const started = performance.now();
    function land() {
      paint(0);
      if (target) turn(-Math.sign(target));
      // Keep transitions off through the landing paint, especially if
      // pointerup supplied the final coordinates before the next frame.
      if (reduced) cleanup();
      else if (distance < 0.5) {
        frame = requestAnimationFrame(() => {
          frame = requestAnimationFrame(cleanup);
        });
      } else frame = requestAnimationFrame(cleanup);
    }
    function settle(now) {
      const t = Math.max(0, (now - started) / duration);
      const remaining = distance * Math.max(0, 1 - t) ** 2;
      if (remaining < 0.5) return land();
      paint(target + Math.sign(from - target) * remaining);
      frame = requestAnimationFrame(settle);
    }
    settle(started);
  }

  function finish(event) {
    if (event.pointerId !== start.pointerId) return;
    if (event.type === "pointercancel") return cancel();
    // A very short swipe may arrive as down/up without a pointermove.
    if (!dragging) move(event);
    if (!dragging) return cancel();
    detach();
    onEnd?.();
    constrain(event[axis]);
    const dx = event[axis] - origin;
    // The pair of fixed buttons and the 3D scene have no rotating slots.
    if (!span) {
      cleanup();
      if (Math.abs(dx) >= 24) turn(-Math.sign(dx));
      else preview?.(0);
      return;
    }
    if (frame) cancelAnimationFrame(frame);
    const speed = velocity(event);
    // Valider le dernier point avant qu'une nouvelle prise puisse annuler
    // son image. Seul le recentrage peut encore être interrompu.
    const steps = stepsAt(dx);
    const target = landing(dx - steps * span, span, speed, crossed || steps !== 0);
    if (nativeSwitch && target && !reduced) {
      // Valider le lancer dans pointerup et changer de repère sans déplacer
      // les logos. Seule la distance restante est animée après le lâcher.
      advance(event[axis], steps + Math.sign(target));
      return snap(0, speed);
    }
    advance(event[axis], steps);
    if (
      awaitingActivation &&
      !target &&
      navigator.userActivation.hasBeenActive &&
      rail.querySelector('[aria-current="true"]') !== tile
    ) {
      onActivate?.();
    }
    snap(target, speed);
  }

  window.addEventListener("pointermove", follow);
  window.addEventListener("pointerup", finish);
  window.addEventListener("pointercancel", finish);
  window.addEventListener("blur", cancel);
  if (carry) paint(carry);
  return () => {
    const residual = position;
    cleanup();
    return residual;
  };
}
