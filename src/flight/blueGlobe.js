// Orthographic print from the TVRS home page. Rotating the unit sphere
// projects the land and the graticule together. No city data enters this file.
import { land } from "../data/flightLand";

const rad = Math.PI / 180;
const tau = 2 * Math.PI;
const { cos, sin, round } = Math;

function point(lat, lng) {
  const size = cos(lat * rad);
  return [size * cos(lng * rad), size * sin(lng * rad), sin(lat * rad)];
}

function graticule() {
  const lines = [];
  for (let i = -180; i < 180; i += 15) {
    lines.push(Array.from({ length: 91 }, (_, j) => point(j * 2 - 90, i)));
    if (Math.abs(i) < 90) {
      lines.push(Array.from({ length: 181 }, (_, j) => point(i, j * 2 - 180)));
    }
  }
  return lines;
}

// Equal spacing along each parallel, with alternate rows offset half a dot.
// Land is stored at 0.5° latitude intervals, in tenths of a degree longitude.
function continents(step) {
  const dots = [];
  for (let i = 0; i < land.length; i += step) {
    const lat = i / 2 - 89.75;
    const row = land[i];
    const pitch = 360 / Math.max(1, round((720 * cos(lat * rad)) / step));
    const offset = ((i / step) % 2) * 0.5;
    for (let j = 0; j < row.length; j += 2) {
      const start = Math.ceil(row[j] / 10 / pitch - offset);
      const end = row[j + 1] / 10;
      if ((start + offset) * pitch >= end) {
        // Preserve small islands narrower than the spacing of the print.
        dots.push(...point(lat, (row[j] + row[j + 1]) / 20));
      }
      for (let k = start; (k + offset) * pitch < end; k++) {
        dots.push(...point(lat, (k + offset) * pitch));
      }
    }
  }
  return new Float32Array(dots);
}

const lines = graticule();

function drawDial(ctx, r) {
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, tau);
  for (let deg = 0; deg < 360; deg += 2) {
    const dx = cos(deg * rad);
    const dy = sin(deg * rad);
    const outer = r * (deg % 30 === 0 ? 1.088 : deg % 10 === 0 ? 1.056 : 1.032);
    ctx.moveTo(dx * r * 1.015, dy * r * 1.015);
    ctx.lineTo(dx * outer, dy * outer);
  }
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawGrid(ctx, r, c, s, a, b) {
  ctx.beginPath();
  for (const line of lines) {
    let visible = false;
    for (const [x, y, z] of line) {
      const depth = x * c + y * s;
      const front = depth * a + z * b >= 0;
      if (front) {
        const u = (y * c - x * s) * r;
        const v = (depth * b - z * a) * r;
        if (visible) ctx.lineTo(u, v);
        else ctx.moveTo(u, v);
      }
      visible = front;
    }
  }
  ctx.globalAlpha = 0.37;
  ctx.lineWidth = 0.75;
  ctx.stroke();
  ctx.globalAlpha = 1;
}

// Draw only on resize or when the player moves. At rest the clock and the
// reticle can update without reprojecting a single point.
export function createBlueGlobe(canvas) {
  const ctx = canvas.getContext("2d");
  let dots;
  let step;
  let width = 0;
  let rim;
  function resize() {
    width = canvas.clientWidth;
    if (!width) return;
    const size = Math.min(1600, round(width * Math.min(2, window.devicePixelRatio || 1)));
    canvas.width = canvas.height = size;
    const scale = size / width;
    ctx.setTransform(scale, 0, 0, scale, size / 2, size / 2);
    const style = getComputedStyle(canvas);
    ctx.fillStyle = ctx.strokeStyle = style.color;
    // The dial sits on the permanent night sky, even with light UI controls.
    rim = style.getPropertyValue("--tvrs-stock").trim();
    const next = width < 430 ? 3 : 2;
    if (next !== step) dots = continents(next);
    step = next;
  }
  function draw({ lat, lng }) {
    if (!width) return;
    const c = cos(lng * rad),
      s = sin(lng * rad);
    const a = cos(lat * rad),
      b = sin(lat * rad);
    const r = 0.45 * width;
    const radius = r * rad * step * 0.225;
    ctx.clearRect(-width / 2, -width / 2, width, width);
    drawGrid(ctx, r, c, s, a, b);
    ctx.beginPath();
    for (let i = 0; i < dots.length; i += 3) {
      const x = dots[i],
        y = dots[i + 1],
        z = dots[i + 2];
      const depth = x * c + y * s;
      if (depth * a + z * b <= 0) continue;
      const u = (y * c - x * s) * r;
      const v = (depth * b - z * a) * r;
      ctx.moveTo(u + radius, v);
      ctx.arc(u, v, radius, 0, tau);
    }
    ctx.fill();
    ctx.strokeStyle = rim;
    drawDial(ctx, r);
    ctx.strokeStyle = ctx.fillStyle;
  }
  return { resize, draw };
}
