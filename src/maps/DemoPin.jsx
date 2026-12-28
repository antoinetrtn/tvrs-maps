import React, { useEffect, useRef } from "react";

import { llToXyz } from "../globe/render/countryHighlight";

export default function DemoPin({ entry, place, lang, tint }) {
  const ref = useRef(null);
  const [, Icon, text, points, , english] = entry;
  const { lat, lng } = place;
  useEffect(() => {
    const node = ref.current,
      [a, b, c] = llToXyz(lat, lng, 100);
    let frame;
    function follow() {
      frame = requestAnimationFrame(follow);
      const globe = window.__TVRS_GLOBE_EL__;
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
        node.style.setProperty("--pin-x", `${Math.round(x)}px`);
        node.style.setProperty("--pin-y", `${Math.round(y)}px`);
      }
    }
    follow();
    return () => cancelAnimationFrame(frame);
  }, [lat, lng]);
  return (
    <div
      ref={ref}
      className="maps-demo"
      hidden
      aria-hidden="true"
      style={{ "--player-color": tint }}
    >
      <span className="upgrade-pill">
        {text ? <Icon width={16} height={16} /> : <img src="/flags/fr.svg" width="21" alt="" />}
        {lang === "en" && english ? english : text}
        {points > 0 && <small>+{points}</small>}
      </span>
    </div>
  );
}
