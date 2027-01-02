import React, { useLayoutEffect, useRef } from "react";

import { MapPill } from "../components/ui/MapPill";
import { llToXyz } from "../globe/render/countryHighlight";

export default function DemoPin({ entry, place, lang, tint }) {
  const ref = useRef(null);
  const [, Icon, text, points, , english] = entry;
  const { lat, lng } = place;
  useLayoutEffect(() => {
    const node = ref.current,
      [a, b, c] = llToXyz(lat, lng, 100);
    const globe = window.__TVRS_GLOBE_EL__;
    const scene = globe?.scene?.();
    if (!scene) return;
    // Use the matrices of the frame just drawn, including damping and lens changes.
    const previous = scene.onAfterRender;
    function follow(...args) {
      previous?.apply(this, args);
      const eye = globe?.camera?.()?.position;
      if (!eye || a * eye.x + b * eye.y + c * eye.z <= 10000) {
        node.hidden = true;
        return;
      }
      const bounds = globe.renderer().domElement.getBoundingClientRect();
      const pos = globe.getScreenCoords(lat, lng, 0.004);
      const x = pos.x + bounds.left,
        y = pos.y + bounds.top;
      node.hidden = y < 110 || y > window.innerHeight - 64 || x < 24 || x > window.innerWidth - 24;
      if (!node.hidden) {
        node.style.setProperty("--pin-x", `${x}px`);
        node.style.setProperty("--pin-y", `${y}px`);
      }
    }
    scene.onAfterRender = follow;
    return () => {
      if (scene.onAfterRender === follow) scene.onAfterRender = previous;
    };
  }, [lat, lng]);
  return (
    <div
      ref={ref}
      className="maps-demo"
      hidden
      aria-hidden="true"
      style={{ "--player-color": tint }}
    >
      <MapPill>
        {text ? <Icon width={16} height={16} /> : <img src="/flags/fr.svg" width="21" alt="" />}
        {lang === "en" && english ? english : text}
        {points > 0 && <small>+{points}</small>}
      </MapPill>
    </div>
  );
}
