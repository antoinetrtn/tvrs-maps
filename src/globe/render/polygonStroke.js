import { LineMaterial } from "three/addons/lines/LineMaterial.js";
import { LineSegments2 } from "three/addons/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/addons/lines/LineSegmentsGeometry.js";
import { Line2NodeMaterial } from "three/webgpu";

import { applyCountryBorderDitherShader } from "./globePolygonShaders";
import { OUTLINE_CSS_PX } from "./selectionOutline";
import { countryBorderOutputNode } from "./webgpu/lineMaterialSwap";

// Native LineSegments are one physical pixel, even on high-DPI phones.
// Keep three-globe's stroke as the owner of the colour, scale and visibility.
// Only its child draws, in CSS pixels, using the exact same indexed segments.
const strokes = new WeakMap();

function strokeGeometry(source) {
  const segments = source.index ? source.toNonIndexed() : source;
  const geometry = new LineSegmentsGeometry().setPositions(segments.attributes.position.array);
  // Dormant resident layers upload their buffers with a zero draw range.
  geometry.drawRange = source.drawRange;
  return geometry;
}

function makeLine(geometry, gpu, casing = false) {
  const Material = gpu ? Line2NodeMaterial : LineMaterial;
  const material = new Material({
    depthWrite: false,
    // A flat strip straddles the curved land. Bias its depth just enough
    // to keep the near half visible without exposing the far hemisphere.
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -400,
    toneMapped: false,
    alphaToCoverage: false,
    color: 0x141820,
  });
  if (!casing) {
    if (gpu) material.outputNode = countryBorderOutputNode();
    else material.onBeforeCompile = applyCountryBorderDitherShader;
  }
  const line = new LineSegments2(geometry, material);
  line.raycast = () => {};
  return line;
}

export function syncPolygonStroke(stroke, width) {
  const source = stroke.geometry;
  if (!source?.attributes?.position?.count || !stroke.isLineSegments) return;
  const gpu = Boolean(stroke.material.isNodeMaterial);
  let line = strokes.get(stroke);
  if (!line) {
    line = makeLine(strokeGeometry(source), gpu);
    stroke.add(line);
    strokes.set(stroke, line);
  } else if (line.geometry.drawRange !== source.drawRange) {
    line.geometry.dispose();
    line.geometry = strokeGeometry(source);
    if (line.children[0]) line.children[0].geometry = line.geometry;
  }
  stroke.material.visible = false;
  line.material.color = stroke.material.color;
  // The legacy width accessor requests 7.5–14 px for a selection. Limit
  // its core to the surface outline width so small countries remain legible.
  line.material.linewidth = Math.min(width, OUTLINE_CSS_PX);
  line.visible = width > 0;
  // Draw the active outline last so its neighbour never covers a shared edge.
  const selected = width > OUTLINE_CSS_PX;
  line.renderOrder = selected ? 3 : 1;
  if (selected && !line.children.length) {
    const casing = makeLine(line.geometry, gpu, true);
    casing.material.linewidth = OUTLINE_CSS_PX + 2;
    casing.renderOrder = 2;
    line.add(casing);
  }
  if (line.children[0]) line.children[0].visible = selected;
}
