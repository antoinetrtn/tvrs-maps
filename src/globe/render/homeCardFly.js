import { publishCameraFly } from "../../dev/cameraTestHook";
import { prefersReducedMotion } from "../../hooks/usePrefersReducedMotion";
import { polygonGlitchUniforms } from "./polygonGlitchShader";

const nowMs = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

/** Default blend matches CAMERA_MS.home so the look eases with the fly. */
export const REGIONAL_MODE_BLEND_MS = 550;

let flyUntil = 0;
let frame = null;

export function beginHomeCardFly(durationMs = 0) {
  if (frame !== null) cancelAnimationFrame(frame);
  frame = null;
  flyUntil = durationMs > 0 ? nowMs() + durationMs : 0;
}

export function isHomeCardFlyActive() {
  return frame !== null || flyUntil > nowMs();
}

// Change scale at a constant relative speed. Centre the destination early
// on zoom-in and leave the origin slowly on zoom-out, when pixels/degree
// are highest. Always take the short route across the date line.
export function flightPose(from, to, progress) {
  if (progress >= 1) return to;
  const t = progress * progress * (3 - 2 * progress);
  const altitude = from.altitude * (to.altitude / from.altitude) ** t;
  const delta = to.altitude - from.altitude;
  const pan = Math.abs(delta) < 0.001 ? t : (altitude - from.altitude) / delta;
  const longitude = ((to.lng - from.lng + 540) % 360) - 180;
  return { lat: from.lat + (to.lat - from.lat) * pan, lng: from.lng + longitude * pan, altitude };
}

export function startHomeFlight(globe, target, duration, onComplete) {
  const from = globe.pointOfView();
  beginHomeCardFly(duration);
  publishCameraFly(target, duration);
  const start = nowMs();
  let last = start;
  let elapsed = 0;
  const tick = () => {
    const now = nowMs();
    // A long frame during the layer switch must not consume the whole fly.
    // Bound the extension too, e.g. after resuming a suspended tab.
    elapsed = Math.max(elapsed + Math.min(now - last, 50), now - start - 240);
    last = now;
    const t = Math.min(1, elapsed / duration);
    globe.pointOfView(flightPose(from, target, t), 0);
    if (t < 1) frame = requestAnimationFrame(tick);
    else {
      frame = null;
      flyUntil = 0;
      onComplete?.();
    }
  };
  frame = requestAnimationFrame(tick);
}

let blendFrom = 0;
let blendTo = 0;
let blendStart = 0;
let blendDur = 0;

export function setRegionalModeTarget(
  on,
  { instant = false, durationMs = REGIONAL_MODE_BLEND_MS } = {}
) {
  const target = on ? 1 : 0;
  const snap = instant || durationMs <= 0 || prefersReducedMotion();
  if (snap) {
    blendFrom = target;
    blendTo = target;
    blendDur = 0;
    polygonGlitchUniforms.uIsRegionalMode.value = target;
    return;
  }
  const current = Number(polygonGlitchUniforms.uIsRegionalMode.value) || 0;
  if (Math.abs(current - target) < 0.001) {
    blendTo = target;
    blendDur = 0;
    return;
  }
  // Already easing toward this target — don't restart the clock on every material request.
  if (target === blendTo && blendDur > 0) return;
  blendFrom = current;
  blendTo = target;
  blendStart = nowMs();
  blendDur = durationMs;
}

export function stepRegionalModeUniform() {
  if (blendDur <= 0) return polygonGlitchUniforms.uIsRegionalMode.value;
  const t = Math.min(1, (nowMs() - blendStart) / blendDur);
  const eased = t < 0.5 ? 2 * t * t : 1 - ((2 - 2 * t) * (2 - 2 * t)) / 2;
  const value = blendFrom + (blendTo - blendFrom) * eased;
  polygonGlitchUniforms.uIsRegionalMode.value = value;
  if (t >= 1) blendDur = 0;
  return value;
}

export function getRegionalModeUniform() {
  return Number(polygonGlitchUniforms.uIsRegionalMode.value) || 0;
}
