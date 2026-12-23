import * as THREE from "three";

const WIDTH = 1440;
const HEIGHT = 720;
let relief;

// Natural Earth, baked by scripts/build-ocean-relief.py. Keep one stable
// sampler across zoom, theme changes and both renderers. Alpha starts at zero
// so a pending or failed request leaves the plain TVRS blue in place.
export function getOceanRelief() {
  if (relief) return relief;
  const pixels = new Uint8Array(WIDTH * HEIGHT * 4);
  relief = new THREE.DataTexture(pixels, WIDTH, HEIGHT, THREE.RGBAFormat);
  relief.wrapS = THREE.RepeatWrapping;
  relief.minFilter = relief.magFilter = THREE.LinearFilter;
  relief.needsUpdate = true;

  const image = new Image();
  image.decoding = "async";
  image.onload = () => {
    const canvas = document.createElement("canvas");
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(image, 0, 0, WIDTH, HEIGHT);
    pixels.set(ctx.getImageData(0, 0, WIDTH, HEIGHT).data);
    relief.needsUpdate = true;
  };
  image.src = "/textures/ocean-relief-1440.webp";
  return relief;
}
