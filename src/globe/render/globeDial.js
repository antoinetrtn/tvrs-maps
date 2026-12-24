// À vol d’oiseau (tvrs.fr, piste 94). All lengths are fractions of the limb.
const DIAL_EXTENT = 1.088;
const edge = DIAL_EXTENT * 1000;
export const DIAL_VIEWBOX = `-${edge} -${edge} ${edge * 2} ${edge * 2}`;
export const DIAL_TICKS = Array.from({ length: 180 }, (_, i) => {
  const angle = (i * Math.PI) / 90;
  const end = i % 15 === 0 ? DIAL_EXTENT : i % 5 === 0 ? 1.056 : 1.032;
  const point = (r) =>
    [Math.cos(angle), Math.sin(angle)].map((v) => (v * r * 1000).toFixed(2)).join(" ");
  return `M${point(1.015)}L${point(end)}`;
}).join("");

// The edge of a sphere is a tangent, not its equator. Projection matrix [5]
// includes both the changing FOV and the lens zoom used with the keyboard.
export function dialHeight(distance, radius, projectionY) {
  if (!(distance > radius && projectionY > 0)) return 0;
  return (DIAL_EXTENT * projectionY * radius) / Math.sqrt(distance * distance - radius * radius);
}

export function syncDial(node, camera, radius) {
  if (!node || !camera.isPerspectiveCamera) return;
  const height = dialHeight(camera.position.length(), radius, camera.projectionMatrix.elements[5]);
  // Once the limb is beyond every corner, avoid rasterising a huge empty SVG.
  const visible = height <= DIAL_EXTENT * Math.hypot(1, camera.aspect);
  const size = visible ? `${Math.round(height * 10000) / 100}%` : "0%";
  if (node.style.height !== size) node.style.height = size;
}
