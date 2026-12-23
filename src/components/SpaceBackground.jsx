import React, { useLayoutEffect, useRef } from "react";

import { SKY } from "../config/worldPaletteTokens";
import { bindHomeSky } from "../globe/render/homeLight";
import usePrefersReducedMotion from "../hooks/usePrefersReducedMotion";

// The twilight edge cuts diagonally across the paper. Keep it independent
// of the globe so the screen never crawls when the camera moves.
function skyDepth(u, v) {
  return 0.5 + (u - 0.5) * 0.74 - (v - 0.46) * 0.9;
}

function printDusk(ctx, width, height) {
  // A staggered halftone between neighbouring ink densities, in CSS pixels.
  const pitch = Math.max(3, Math.round(Math.min(width, height) / 270));
  const inks = SKY.dusk;
  for (let y = 0; y < height; y += pitch) {
    for (let x = 0; x < width; x += pitch) {
      const u = x / width;
      const v = y / height;
      const wave = 0.04 * Math.sin(12 * u + 5 * v) + 0.017 * Math.sin(17 * v - 23 * u);
      const depth = Math.max(0, Math.min(1, skyDepth(u, v) + wave));
      const ink = depth * (inks.length - 1);
      const low = Math.min(inks.length - 2, Math.floor(ink));
      const size = pitch * Math.sqrt(ink - low);
      ctx.fillStyle = inks[low];
      ctx.fillRect(x, y, pitch, pitch);
      ctx.fillStyle = inks[low + 1];
      ctx.fillRect(x, y, size, size);
    }
  }
}

// A fixed screen of two inks. Stagger the rows and let the width of the
// printed dots follow the folds in the band, with gaps for dry ink.
function printBand(ctx, width, height, random, sky) {
  const scale = Math.min(width, height);
  const pitch = Math.max(3, Math.round(scale / 240));
  const slope = width < height ? (height / width) * 0.65 : 0.37;
  const sin = Math.sin;
  for (let y = 0; y < height; y += pitch) {
    for (let x = (((y / pitch) % 2) * pitch) / 2; x < width; x += pitch) {
      const u = x / scale;
      const v = (y - height * 0.46 + (x - width / 2) * slope) / scale;
      const fold = v + 0.05 * sin(u * 7 + v * 9) + 0.018 * sin(u * 23 - v * 13);
      const fibre = 0.5 + 0.25 * sin(89 * fold + 11 * u) + 0.25 * sin(27 * fold - 13 * u);
      const mass = Math.max(0, 1 - Math.abs(fold) * 3.8) ** 2;
      if (random() > mass * 1.4) continue;
      const size = pitch * (0.22 + 0.62 * fibre * mass);
      ctx.globalAlpha = (0.18 + random() * 0.48) * (0.4 + fibre * 0.6);
      const ink = sky ?? (skyDepth(x / width, y / height) > 0.5 ? SKY.night : SKY.day);
      ctx.fillStyle = fold > 0.025 + 0.06 * sin(6 * u) ? ink.veil : ink.dust;
      ctx.fillRect(x, y, size, size);
    }
  }
}

// A small circular screen, in the same two inks as the surrounding band.
// Stagger the rows and let bare paper show through as the dots recede.
function printStar(ctx, x, y, radius) {
  const pitch = radius > 10 ? 3 : 2;
  const rings = Math.ceil(radius / pitch);
  ctx.beginPath();
  for (let row = -rings; row <= rings; row++) {
    for (let col = -rings; col <= rings; col++) {
      const dx = (col + (row % 2) * 0.5) * pitch;
      const dy = row * pitch * 0.87;
      const density = 1 - (dx * dx + dy * dy) / (radius * radius);
      if (density <= 0) continue;
      const size = pitch * (0.12 + 0.4 * density ** 2);
      ctx.moveTo(x + dx + size, y + dy);
      ctx.arc(x + dx, y + dy, size, 0, Math.PI * 2);
    }
  }
  ctx.fill();
}

function printSky(canvas, sky) {
  const { width, height } = canvas;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  let seed = 1977;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  if (sky) {
    ctx.fillStyle = sky.ground;
    ctx.fillRect(0, 0, width, height);
  } else {
    printDusk(ctx, width, height);
  }
  const inkAt = (u, v) => sky ?? (skyDepth(u, v) > 0.44 ? SKY.night : SKY.day);
  printBand(ctx, width, height, random, sky);
  for (let i = 0; i < (width * height) / 850; i++) {
    const x = Math.floor(random() * width);
    const y = Math.floor(random() * height);
    const strength = random();
    const ink = inkAt(x / width, y / height);
    ctx.fillStyle = ink.star;
    ctx.globalAlpha = 0.2 + strength * 0.74;
    if (strength > 0.978) {
      printStar(ctx, x, y, 4 + random() * 5);
    } else {
      const size = strength > 0.85 ? 2 : 1;
      ctx.fillRect(x, y, size, size);
    }
  }
  ctx.globalAlpha = 1;
  const anchors =
    width < height
      ? [
          [0.14, 0.2, 12],
          [0.83, 0.16, 9],
          [0.21, 0.71, 8],
          [0.85, 0.68, 12],
        ]
      : [
          [0.12, 0.28, 13],
          [0.215, 0.63, 9],
          [0.82, 0.22, 10],
          [0.91, 0.57, 15],
        ];
  for (const [x, y, size] of anchors) {
    const ink = inkAt(x, y);
    ctx.fillStyle = ink.star;
    printStar(ctx, width * x, height * y, size * 1.45);
  }
}

// The scene keeps its full dimensions behind a software keyboard. Only an
// actual change of scene size (e.g. rotation) needs another print.
const SkyPlate = React.memo(({ ink, width, height, className }) => {
  const ref = useRef(null);
  useLayoutEffect(() => {
    printSky(ref.current, ink);
  }, [ink, width, height]);
  useLayoutEffect(() => {
    if (className === "sky-day") return bindHomeSky(ref.current);
  }, [className]);
  return (
    <canvas aria-hidden="true" ref={ref} width={width} height={height} className={className} />
  );
});

const SpaceBackground = React.memo(({ isHomeScreen, width, height }) => {
  const reduced = usePrefersReducedMotion();
  const animate = isHomeScreen && SKY.cycle && !reduced;
  useLayoutEffect(() => {
    if (isHomeScreen && !animate) return bindHomeSky(null);
  }, [isHomeScreen, animate]);
  const size = { width, height };
  return (
    <div className="globe-backdrop" aria-hidden="true" style={size}>
      {isHomeScreen && SKY.cycle && <SkyPlate {...size} ink={null} />}
      {isHomeScreen && (!SKY.cycle || animate) && (
        <SkyPlate {...size} ink={SKY.day} className={animate ? "sky-day" : undefined} />
      )}
      {(!isHomeScreen || animate) && (
        <SkyPlate {...size} ink={SKY.night} className={animate ? "sky-night" : undefined} />
      )}
    </div>
  );
});

export default SpaceBackground;
