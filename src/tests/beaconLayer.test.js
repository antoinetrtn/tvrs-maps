import { Color, Matrix4, PerspectiveCamera, Scene, Vector3 } from "three";
import { afterEach, expect, it, vi } from "vitest";

import { beaconColor, createMicroBeaconLayer } from "../globe/render/life/microBeacons";

const layers = [];
afterEach(() => {
  for (const layer of layers.splice(0)) layer.dispose();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function setup({ reduced = false, compileAsync } = {}) {
  vi.stubGlobal("matchMedia", () => ({ matches: reduced }));
  const clock = vi.spyOn(performance, "now").mockReturnValue(1000);
  const scene = new Scene();
  const camera = new PerspectiveCamera(50, 1, 1, 1000);
  camera.position.z = 400;
  camera.updateMatrixWorld();
  const renderer = { domElement: { clientWidth: 800, clientHeight: 800 }, compileAsync };
  const globe = {
    scene: () => scene,
    camera: () => camera,
    renderer: () => renderer,
    getGlobeRadius: () => 100,
  };
  const layer = createMicroBeaconLayer(globe, ["center", "near", "far", "missing"], {
    center: { lat: 0, lng: 0 },
    near: { lat: 0, lng: 0.1 },
    far: { lat: 0, lng: 180 },
  });
  layers.push(layer);
  const lit = layer.mesh.getObjectByName("tvrs-micro-beacons");
  const dim = layer.mesh.getObjectByName("tvrs-micro-beacons-unfound");
  const draw = () => lit.onBeforeRender(renderer, scene, camera);
  return { clock, scene, camera, layer, lit, dim, draw };
}

function width(mesh, index = 0) {
  const matrix = new Matrix4();
  mesh.getMatrixAt(index, matrix);
  return new Vector3().setFromMatrixScale(matrix).x;
}

it("groups neighboring beacons without letting discoveries on the far side light them up", () => {
  const { scene, layer, lit, dim, draw } = setup({ reduced: true });
  expect(scene.children).toContain(layer.mesh);
  expect(lit.count).toBe(3);
  layer.setFound(["far"]);
  draw();
  expect(width(dim)).toBeGreaterThan(0);
  expect(width(lit)).toBe(0);
  expect(width(dim, 1)).toBe(0);
  expect(width(lit, 2)).toBe(0);
  layer.setFound(["near", "far"]);
  draw();
  expect(width(dim)).toBe(0);
  expect(width(lit)).toBeGreaterThan(0);
  expect(width(lit, 1)).toBe(0);
  const color = new Color();
  lit.getColorAt(0, color);
  const [r, g, b] = beaconColor(0.5, 0);
  expect(color.r).toBeCloseTo(r);
  expect(color.g).toBeCloseTo(g);
  expect(color.b).toBeCloseTo(b);
});

it.each([true, false])(
  "scales live discoveries, not restored finds, with reduced motion %s",
  (reduced) => {
    const { clock, layer, lit, dim, draw } = setup({ reduced });
    layer.setFound(["center"]);
    draw();
    const normal = width(lit);
    layer.setFound([]);
    draw();
    expect(width(dim) / normal).toBeCloseTo(0.6);
    layer.setFound(["center"]);
    draw();
    expect(width(lit) / normal).toBeCloseTo(reduced ? 1 : 1.2);
    clock.mockReturnValue(1800);
    draw();
    expect(width(lit)).toBeCloseTo(normal);
  }
);

it("preserves screen size as the camera moves and reveals the opposite hemisphere", () => {
  const { camera, layer, lit, draw } = setup();
  layer.setFound(["center", "far"]);
  draw();
  const near = width(lit);
  camera.position.z = 600;
  camera.updateMatrixWorld();
  draw();
  expect(width(lit) / near).toBeCloseTo((600 - 100.8) / (400 - 100.8));
  camera.position.z = -400;
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  draw();
  expect(width(lit)).toBe(0);
  expect(width(lit, 2)).toBeCloseTo(near);
});

it("releases both textures and never reattaches a disposed layer after late compilation", async () => {
  const pending = Promise.withResolvers();
  const { scene, layer, lit, dim } = setup({ compileAsync: () => pending.promise });
  expect(scene.children).toHaveLength(0);
  const released = vi.fn();
  for (const target of [
    lit.geometry,
    lit.material,
    dim.material,
    lit.material.map,
    dim.material.map,
  ])
    target.addEventListener("dispose", released);
  layers.pop().dispose();
  pending.resolve();
  await pending.promise;
  expect(released).toHaveBeenCalledTimes(5);
  expect(scene.children).not.toContain(layer.mesh);
});

it("falls back to normal attachment after a renderer precompile error", async () => {
  const pending = Promise.withResolvers();
  const { scene, layer } = setup({ compileAsync: () => pending.promise });
  pending.reject(new Error("unsupported"));
  await expect(pending.promise).rejects.toThrow("unsupported");
  expect(scene.children).toContain(layer.mesh);
});
