// À vol d’oiseau (tvrs.fr, piste 94). All lengths are fractions of the limb.
const DIAL_EXTENT = 1.088;
const edge = DIAL_EXTENT * 1000;
export const DIAL_VIEWBOX = `-${edge} -${edge} ${edge * 2} ${edge * 2}`;
// Repères + Boussole. Keep the four fixed bearings out of the fading path.
function tick(i, end) {
  const angle = (i * Math.PI) / 18;
  const point = (r) => [Math.cos(angle), Math.sin(angle)].map((v) => (v * r).toFixed(2)).join(" ");
  return `M${point(1027)}L${point(end)}`;
}

export const DIAL_MARKS = [0, 9, 18, 27].map((i) => tick(i, 1062)).join("");
export const DIAL_TICKS = Array.from({ length: 36 }, (_, i) =>
  i % 9 === 0 ? "" : tick(i, i % 3 === 0 ? 1051 : 1039)
).join("");

// The edge of a sphere is a tangent, not its equator. Projection matrix [5]
// includes both the changing FOV and the lens zoom used with the keyboard.
export function dialHeight(distance, radius, projectionY) {
  if (!(distance > radius && projectionY > 0)) return 0;
  return (DIAL_EXTENT * projectionY * radius) / Math.sqrt(distance * distance - radius * radius);
}

export function syncDial(node, camera, radius) {
  if (!node || !camera.isPerspectiveCamera) return;
  const height = dialHeight(camera.position.length(), radius, camera.projectionMatrix.elements[5]);
  // Compare projected diameter with the usable frame, including the home rails.
  // Fade with the lens itself, so reversing a pinch never leaves a stray arc.
  const fit = Number(node.dataset.fit) || Math.min(1, camera.aspect);
  const t = Math.min(1, Math.max(0, (height / fit - 1) / 0.12));
  const opacity = String(Math.round((1 - t * t * (3 - 2 * t)) * 100) / 100);
  if (node.style.opacity !== opacity) node.style.opacity = opacity;
  const size = t < 1 ? `${Math.round(height * 10000) / 100}%` : "0%";
  if (node.style.height !== size) node.style.height = size;
}
