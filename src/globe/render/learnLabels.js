import { Vector3 } from "three";

import { getDataPanelLayoutWidth } from "../../config/gameConstants";
import { featureContainsLngLat } from "../../utils/utils";
import { llToXyz, surfaceRadius } from "./countryHighlight";

export function learnCaption(d) {
  if (d.mode === "capitals") return d.capital || d.country;
  const name = d.code ? `${d.code} · ${d.country}` : d.country;
  return d.isSelected && d.capital ? `${name} · ${d.capital}` : name;
}

// Work in CSS pixels relative to the optical centre (the panel shifts the canvas).
// The caller passes the same lens and dimensions as the HTML layer.
export function layoutLearnLabels(labels, { camera, viewport, isPanelOpen, features, pov, limit }) {
  const width = viewport.width;
  const height = viewport.sceneHeight ?? viewport.height;
  const halfWidth = (width - (isPanelOpen ? getDataPanelLayoutWidth(width) : 0)) / 2;
  const centre = features?.find((f) => featureContainsLngLat(f, pov.lng, pov.lat))?.admin;
  const point = new Vector3();
  const xyz = [];
  const visible = [];
  camera.updateMatrixWorld();
  for (const label of labels) {
    const { lat, lng, isSelected, admin } = label;
    point.fromArray(llToXyz(lat, lng, 100, xyz));
    const facing = point.dot(camera.position) > 10000;
    const radius = surfaceRadius(isSelected ? 0.0085 : 0.002);
    point.multiplyScalar(radius / 100).project(camera);
    let x = (point.x * width) / 2;
    let y = (-point.y * height) / 2;
    const half = Math.min(
      halfWidth - 12,
      125,
      19 + learnCaption(label).length * 4.85 + (label.iso2 ? 11 : 0)
    );
    const fits =
      facing &&
      Math.abs(x) + half < halfWidth - 5 &&
      y > 128 - height / 2 &&
      y < viewport.height - height / 2 - 12;
    let entry = label;
    if (!fits) {
      // A large country can fill the screen while its capital is off-screen.
      if (admin !== centre || label.mode !== "countries") continue;
      entry = { ...label, lat: pov.lat, lng: pov.lng };
      x = y = 0;
    }
    const priority = isSelected ? 0 : admin === centre ? 1 : 2;
    visible.push({ entry, x, y, half, priority, distance: x * x + y * y });
  }
  visible.sort((a, b) => a.priority - b.priority || a.distance - b.distance);
  const placed = [];
  for (const pin of visible) {
    if (
      placed.some(
        (other) =>
          Math.abs(pin.y - other.y) < 62 && Math.abs(pin.x - other.x) < pin.half + other.half
      )
    )
      continue;
    placed.push(pin);
    if (placed.length === limit) break;
  }
  return placed.map((pin) => pin.entry);
}
