import React from "react";

// React overlays and the imperative globe layer share the same element and skin.
const props = { className: "upgrade-pill" };

export function MapPill({ children }) {
  return <span {...props}>{children}</span>;
}

MapPill.createElement = function createMapPill() {
  return Object.assign(document.createElement("span"), props);
};
