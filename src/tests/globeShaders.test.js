import {
  Color,
  DataTexture,
  Mesh,
  MeshBasicNodeMaterial,
  PerspectiveCamera,
  Scene,
  SphereGeometry,
  Vector3,
  WebGPURenderer,
  WGSLNodeBuilder,
} from "three/webgpu";
import { expect, it } from "vitest";

import {
  attachPolygonGlitchShader,
  unregisterAnimatedPolygonMaterial,
} from "../globe/render/polygonGlitchShader";
import {
  blackoutOceanOutputNode,
  countryGrainOutputNode,
} from "../globe/render/webgpu/surfaceNodes";

// Génération hors ligne avec le compilateur de nœuds de Three.js.
// Ce test ne crée pas de pipeline sur un GPU physique.
function generate(material) {
  const renderer = new WebGPURenderer();
  // Sans périphérique initialisé, WGSLNodeBuilder peut créer ses groupes localement.
  renderer._bindings = undefined;
  const mesh = new Mesh(new SphereGeometry(100, 8, 6), material);
  const builder = new WGSLNodeBuilder(mesh, renderer);
  builder.camera = new PerspectiveCamera();
  builder.scene = new Scene();
  builder.scene.add(mesh);
  try {
    builder.build();
    const { vertexShader: vertex, fragmentShader: fragment } = builder;
    expect(vertex).toContain("@vertex");
    expect(fragment).toContain("@fragment");
    expect(vertex + fragment).not.toMatch(/NaN|undefined|Infinity/);
    return { vertex, fragment };
  } finally {
    unregisterAnimatedPolygonMaterial(material);
    mesh.geometry.dispose();
    material.dispose();
  }
}
it.each(["pays", "pays fantôme"])("génère le relief et les textures pour un %s", (kind) => {
  const mat = new MeshBasicNodeMaterial();
  mat.outputNode = countryGrainOutputNode(kind === "pays fantôme");
  const { fragment } = generate(mat);
  expect(fragment).toMatch(/texture(?:Sample|Load)\(/);
  expect(fragment).toContain("smoothstep");
});
it("masque le sommet central du cône et échantillonne le masque de sélection", () => {
  const mat = new MeshBasicNodeMaterial();
  attachPolygonGlitchShader(mat, {
    admin: "France",
    kind: "cap",
    selectedCountry: "France",
    isSelectionHighlight: true,
    getBaseColorForCountryAndKind: () => new Color(),
  });
  expect(mat.userData.glitch.uIsSelection).toBe(1);
  const { vertex, fragment } = generate(mat);
  expect(vertex).toContain("9999");
  expect(fragment).toMatch(/texture(?:Sample|Load)\(/);
});
it("échantillonne le relief océanique uniquement si la texture est disponible", () => {
  const flat = new MeshBasicNodeMaterial();
  flat.outputNode = blackoutOceanOutputNode();
  expect(generate(flat).fragment).not.toMatch(/texture(?:Sample|Load)\(/);
  const relief = new DataTexture(new Uint8Array([0, 128, 0, 255]), 1, 1);
  try {
    const painted = new MeshBasicNodeMaterial();
    painted.outputNode = blackoutOceanOutputNode(undefined, undefined, {
      relief,
      reliefMix: 0.5,
      oceanTint: new Vector3(0, 0, 1),
      horizonTint: new Vector3(1, 1, 1),
    });
    expect(generate(painted).fragment).toMatch(/texture(?:Sample|Load)\(/);
  } finally {
    relief.dispose();
  }
});
