import { PRINT_INKS } from "../../config/designSystem";
const { ink, paper, coral } = PRINT_INKS;
const rad = Math.PI / 180;
const mix = (a, b, t) => a + (b - a) * t;
export function phase(t, start, end) {
  const x = Math.max(0, Math.min(1, (t - start) / (end - start)));
  return x * x * (3 - 2 * x);
}

export function viewFor(canvas, slot, focus) {
  const rect = slot.getBoundingClientRect(),
    base = canvas.getBoundingClientRect();
  const [lon, lat, w, h] = focus || [0, 0, 360, 180];
  return {
    left: rect.left - base.left,
    top: rect.top - base.top,
    w: rect.width,
    h: rect.height,
    lon,
    lat,
    scale: Math.min(rect.width / w, rect.height / h) * (focus ? 0.94 : 1),
  };
}

export function fly(from, to, t) {
  const v = {};
  for (const key of Object.keys(to)) v[key] = mix(from[key], to[key], t);
  const distance = Math.hypot(from.lon - to.lon, from.lat - to.lat);
  const lift = (distance / Math.max(1, from.w, to.w)) * Math.sin(t * Math.PI) ** 2;
  v.scale = 1 / (mix(1 / from.scale, 1 / to.scale, t) + lift);
  return v;
}

// The ink starts in the same perspective as the live camera. Move the
// horizon out to the antimeridian and open the poles as the sheet flattens.
function project(v, wave) {
  const { left, top, w, h, lon, lat, scale } = v;
  const x = left + w / 2 - lon * scale,
    y = top + h / 2 + lat * scale;
  if (!wave || wave.fold === 1) return ([u, a]) => [x + u * scale, y - a * scale];
  const { cx, cy, radius, distance, fold } = wave;
  const edge = Math.acos(1 / distance);
  const field = mix(edge, Math.PI, fold);
  const eye = Math.sqrt(distance ** 2 - 1);
  return ([u, a]) => {
    const phi = a * rad,
      lambda = Math.max(-field, Math.min(field, u * rad));
    const c = Math.cos(phi);
    const z = c * Math.cos(lambda);
    const k = z > 1 / distance ? eye / (distance - z) : 1 / Math.sqrt(Math.max(0.001, 1 - z * z));
    const sx = c * Math.sin(lambda) * k,
      sy = Math.sin(phi) * k;
    return [mix(cx + radius * sx, x + u * scale, fold), mix(cy - radius * sy, y - a * scale, fold)];
  };
}

function pathFor(parts, point, v, curved, line = false) {
  const path = new Path2D();
  let visible = false;
  for (const { rings, box } of parts) {
    if (
      !curved &&
      (Math.abs(box.x - v.lon) > (v.w / v.scale + box.w) / 2 ||
        Math.abs(box.y - v.lat) > (v.h / v.scale + box.h) / 2)
    )
      continue;
    if (curved && Math.abs(box.x) - box.w / 2 > 90 + curved.fold * 91) continue;
    visible = true;
    for (const ring of rings) {
      path.moveTo(...point(ring[0]));
      for (let i = 1; i < ring.length; i++) path.lineTo(...point(ring[i]));
      if (!line) path.closePath();
    }
  }
  return visible ? path : null;
}

function grid(ctx, v, point, poster, wave) {
  const { scale } = v;
  const [x, y] = point([0, 0]);
  ctx.save();
  if (wave) ctx.globalAlpha = wave.fold;
  const step = 36 * scale;
  ctx.lineWidth = 0.75;
  ctx.strokeStyle = PRINT_INKS.grid;
  ctx.beginPath();
  const top = poster ? 0 : v.top,
    bottom = poster ? ctx.canvas.clientHeight : v.top + v.h;
  for (let i = -5; i <= 5; i++) {
    ctx.moveTo(x + i * step, top);
    ctx.lineTo(x + i * step, bottom);
  }
  if (step > 0)
    for (let j = Math.floor((top - y) / step); j * step + y < bottom; j++) {
      const row = y + (j + 0.5) * step;
      ctx.moveTo(x - 180 * scale, row);
      ctx.lineTo(x + 180 * scale, row);
    }
  ctx.stroke();
  ctx.setLineDash([3, 5]);
  ctx.beginPath();
  ctx.moveTo(x - 180 * scale, y);
  ctx.lineTo(x + 180 * scale, y);
  ctx.strokeStyle = PRINT_INKS.axis;
  ctx.stroke();
  ctx.restore();
}

function registration(ctx, box, point, v) {
  const [x, y] = point([box.x, box.y]);
  const rx = Math.min(v.w * 0.47, Math.max(20, box.w * v.scale * 0.56 + 10));
  const ry = Math.min(v.h * 0.47, Math.max(20, box.h * v.scale * 0.56 + 10));
  ctx.strokeStyle = paper;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      ctx.moveTo(x + a * (rx - 10), y + b * ry);
      ctx.lineTo(x + a * rx, y + b * ry);
      ctx.lineTo(x + a * rx, y + b * (ry - 10));
    }
  ctx.stroke();
}

function drawItem(ctx, c, path, point, v, style) {
  const { target, group, dots, solved, reveal } = style;
  const chosen = c === target;
  const faded = target ? !chosen : group && c.region !== group.key;
  const [x, y] = point([c.box.x, c.box.y]);
  const warm = chosen || (!target && c.missed && !solved?.has(c.key));
  ctx.globalAlpha = faded ? 0.23 : 1;
  const tint = warm ? reveal : 0;
  ctx.fillStyle = tint === 1 ? coral : paper;
  if (!c.line) {
    ctx.fill(path, "evenodd");
    if (tint > 0) {
      ctx.globalAlpha *= tint;
      if (tint < 1) {
        ctx.fillStyle = coral;
        ctx.fill(path, "evenodd");
      }
      ctx.fillStyle = dots;
      ctx.fill(path, "evenodd");
      ctx.globalAlpha = faded ? 0.23 : 1;
    }
  }
  ctx.lineWidth = c.line
    ? chosen
      ? 3
      : 1.55
    : chosen
      ? 1.5
      : Math.min(1.1, Math.max(0.45, v.scale * 0.12));
  ctx.strokeStyle = c.line ? (warm ? coral : paper) : chosen ? paper : ink;
  ctx.stroke(path);
  if (!faded && tint && Math.max(c.box.w, c.box.h) * v.scale < 3.8) {
    ctx.fillStyle = coral;
    ctx.beginPath();
    ctx.arc(x, y, chosen ? 4 : 1.9 * tint, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function waveMask(ctx, wave) {
  const { cx, cy, radius, coverage } = wave;
  const r = radius * coverage;
  const gradient = ctx.createRadialGradient(cx, cy, Math.max(0, r - 20), cx, cy, r + 18);
  gradient.addColorStop(0, ink);
  gradient.addColorStop(1, "transparent");
  ctx.globalCompositeOperation = "destination-in";
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, ctx.canvas.clientWidth, ctx.canvas.clientHeight);
  ctx.globalCompositeOperation = "source-over";
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = paper;
  ctx.lineWidth = 1.3;
  ctx.globalAlpha = 1 - phase(coverage, 1.15, 1.6);
  ctx.shadowColor = PRINT_INKS.halo;
  ctx.shadowBlur = 14;
  ctx.stroke();
}

export function paint(ctx, v, style, wave) {
  const { atlas, poster, target } = style;
  const point = project(v, wave);
  const w = ctx.canvas.clientWidth,
    h = ctx.canvas.clientHeight;
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, w, h);
  if (!poster && !wave) {
    ctx.beginPath();
    const bounds = style.bounds ?? v;
    ctx.rect(bounds.left, bounds.top, bounds.w, bounds.h);
    ctx.clip();
  }
  grid(ctx, v, point, poster, wave);
  if (atlas.land.length) {
    ctx.fillStyle = PRINT_INKS.context;
    const land = pathFor(atlas.land, point, v, wave);
    if (land) ctx.fill(land);
  }
  ctx.lineJoin = "round";
  const hits = [];
  for (const item of atlas.items) {
    const path = pathFor(item.parts, point, v, wave, item.line);
    if (!path) continue;
    drawItem(ctx, item, path, point, v, style);
    if (!wave) hits.push({ item, path });
  }
  if (target) registration(ctx, target.box, point, v);
  ctx.restore();
  if (wave && wave.coverage < 1.6) {
    ctx.save();
    const fade = phase(wave.coverage, 1.05, 1.6);
    waveMask(ctx, wave);
    ctx.restore();
    if (fade) {
      ctx.save();
      ctx.globalCompositeOperation = "destination-over";
      ctx.globalAlpha = fade;
      ctx.fillStyle = ink;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }
  return hits;
}
