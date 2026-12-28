import { useLayoutEffect, useState } from "react";

import { CAMERA_FOV_DEG } from "../render/globeAltitude";
import { dialHeight } from "../render/globeDial";

const PROJECTION_Y = 1 / Math.tan((CAMERA_FOV_DEG * Math.PI) / 360);

// Fit the *initial* world view between the actual rails (including safe areas).
// Use the lens rather than changing the orbit limits or the user's zoom.
export function fitHomeDial(width, height, top, bottom, altitude, maxZoom = 1) {
  const diameter = height * dialHeight(1 + altitude, 1, PROJECTION_Y);
  const available = Math.min(width, bottom - top) - 16;
  if (available <= 0 || !diameter) return null;
  return {
    diameter: Math.min(available, diameter * maxZoom),
    zoom: Math.min(maxZoom, available / diameter),
    y: Math.round((top + bottom - height) / 2),
  };
}

export function useHomeDialFrame(enabled, width, height, altitude) {
  const [frame, setFrame] = useState(null);
  useLayoutEffect(() => {
    if (!enabled) return;
    // HomeScreen can mount after the globe on a cold load.
    let resize;
    const pending = new MutationObserver(connect);
    function connect() {
      const header = document.querySelector(".home-hero");
      const deck = document.querySelector(".home-stage-container");
      if (!header || !deck) return;
      pending.disconnect();
      const stage = document.querySelector("[data-globe-frame]");
      const measure = () => {
        if (stage) {
          const top = stage.offsetTop;
          const zoom = stage.dataset.globeFrame === "wide" && width >= 769 ? 1.28 : 1;
          setFrame(
            fitHomeDial(stage.offsetWidth, height, top, top + stage.offsetHeight, altitude, zoom)
          );
          return;
        }
        setFrame(fitHomeDial(width, height, header.offsetHeight, deck.offsetTop, altitude));
      };
      measure();
      resize = new ResizeObserver(measure);
      if (stage) resize.observe(stage);
      resize.observe(header);
      resize.observe(deck);
      const menu = document.querySelector(".home-bottom-right");
      if (menu) resize.observe(menu);
    }
    connect();
    if (!resize) pending.observe(document.body, { childList: true, subtree: true });
    return () => {
      pending.disconnect();
      resize?.disconnect();
    };
  }, [enabled, width, height, altitude]);
  return enabled ? frame : null;
}
