import { BookOpen, Building, Earth, Flag } from "pixelarticons/react";
import React, { useEffect, useRef } from "react";

import Sticker from "../../components/AccountSticker";
import Pressable from "../../components/ui/Pressable";
import { countryDataMap } from "../../data/gameData";
import { llToXyz } from "../../globe/render/countryHighlight";
import { nameOf, pending } from "../solo";
import { points } from "./progress";

const icons = { country: Earth, capital: Building, flag: Flag, knowledge: BookOpen };
export function Steps({ row, active, currentOnly = false }) {
  return (
    <span className="maps-steps">
      {row.steps.map(({ kind, title }, i) => {
        if (currentOnly && active !== kind) return null;
        const Icon = icons[kind];
        const mark = row.attempts[i];
        const state = mark ? (mark.ok ? "yes" : "no") : kind === active ? "current" : "todo";
        const label = `${title} · ${
          { yes: "trouvé", no: "raté", current: "en cours", todo: "à découvrir" }[state]
        }`;
        return (
          <span key={kind} data-state={state} title={label} aria-label={label} role="img">
            <Sticker />
            <Icon width={16} height={16} aria-hidden="true" />
          </span>
        );
      })}
    </span>
  );
}

function projected(globe, point, offset) {
  const camera = globe.camera().position;
  const { x, y, z } = camera;
  const [a, b, c] = point.xyz;
  if (x * a + y * b + z * c < 10000) return null;
  const pos = globe.getScreenCoords(point.lat, point.lng, 0.004);
  return { x: Math.round(pos.x + offset.left), y: Math.round(pos.y + offset.top) };
}
export function CountryAction({ row, lang, onSelect }) {
  const ref = useRef(null);
  const id = row.id;
  const next = pending(row);
  const done = next < 0;
  useEffect(() => {
    const node = ref.current;
    const { lat, lng } = countryDataMap[id];
    const point = { lat, lng, xyz: llToXyz(lat, lng, 100) };
    let frame;
    function update() {
      frame = requestAnimationFrame(update);
      const globe = window.__TVRS_GLOBE_EL__;
      if (!globe?.camera?.()) return;
      const p = projected(globe, point, globe.renderer().domElement.getBoundingClientRect());
      node.hidden =
        !p || p.y < 80 || p.y > window.innerHeight - 62 || p.x < 0 || p.x > window.innerWidth;
      if (node.hidden) return;
      const margin = node.offsetWidth / 2 + 6;
      const x = Math.min(window.innerWidth - margin, Math.max(margin, p.x));
      node.style.transform = `translate(${x}px,${p.y < 158 ? p.y + 38 : p.y - 38}px) translate(-50%,-50%)`;
    }
    update();
    return () => cancelAnimationFrame(frame);
  }, [id]);
  const name = nameOf(id, lang);
  const label = done ? `${points(row)} pts` : "Compléter";
  return (
    <Pressable
      ref={ref}
      className="maps-pin"
      onMouseDown={(e) => e.preventDefault()}
      onClick={onSelect}
      aria-label={`${name} · ${label}`}
    >
      <span className="maps-combo">
        <Steps row={row} active={row.steps[next]?.kind} />
        <span className="pin-copy">
          {done ? `${name} · ` : ""}
          {label}
        </span>
      </span>
    </Pressable>
  );
}
