import React, { useEffect, useRef } from "react";

import { SKY } from "../config/worldPaletteTokens";

// A fixed screen of two inks. Stagger the rows and let the width of the
// printed dots follow the folds in the band, with gaps for dry ink.
function printBand(ctx, width, height, random) {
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
      ctx.fillStyle = fold > 0.025 + 0.06 * sin(6 * u) ? SKY.veil : SKY.dust;
      ctx.fillRect(x, y, size, size);
    }
  }
}

function printStar(ctx, x, y, r) {
  // Long points with concave shoulders, like the tips of the TVRS lettering.
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, -r);
  for (let i = 0; i < 4; i++) {
    ctx.quadraticCurveTo(r * 0.09, -r * 0.09, r, 0);
    ctx.rotate(Math.PI / 2);
  }
  ctx.fill();
  ctx.restore();
}

function printSky(canvas) {
  const width = (canvas.width = window.innerWidth);
  const height = (canvas.height = window.innerHeight);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  let seed = 1977;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  ctx.fillStyle = SKY.ground;
  ctx.fillRect(0, 0, width, height);
  printBand(ctx, width, height, random);
  for (let i = 0; i < (width * height) / 850; i++) {
    const x = Math.floor(random() * width);
    const y = Math.floor(random() * height);
    const strength = random();
    ctx.fillStyle = i % 7 === 0 ? SKY.flare : SKY.star;
    ctx.globalAlpha = 0.2 + strength * 0.74;
    if (strength > 0.965) {
      printStar(ctx, x, y, 3 + random() * 5);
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
    ctx.fillStyle = size > 12 ? SKY.star : SKY.flare;
    printStar(ctx, width * x, height * y, size);
  }
}

// Space stays fixed as the camera travels. No layout reads, texture uploads
// or full-viewport redraws on orbit, zoom or mode changes.
const SpaceBackground = React.memo(() => {
  const ref = useRef(null);
  useEffect(() => {
    const draw = () => printSky(ref.current);
    draw();
    window.addEventListener("resize", draw);
    return () => window.removeEventListener("resize", draw);
  }, []);
  return <canvas className="globe-backdrop" ref={ref} aria-hidden="true" />;
});

export default SpaceBackground;
