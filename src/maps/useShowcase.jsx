import "./showcase.css";

import {
  BookOpen,
  Building,
  Earth,
  Flag,
  MapPin,
  Send as Flight,
  Trophy,
} from "pixelarticons/react";
import React, { useEffect, useMemo, useState } from "react";

import { getHomeGeoMode } from "../components/homeModes";
import { CONQUEST_PLAYER_COLORS, COUNTRY_STAGES } from "../config/designSystem";
import { countryDataMap } from "../data/gameData";
import { isHomeCardFlyActive } from "../globe/render/homeCardFly";
import usePrefersReducedMotion from "../hooks/usePrefersReducedMotion";
import DemoPin from "./DemoPin";
import { geo } from "./modes";
import { inkAt } from "./play/useInk";

// Play a short example in geographic coordinates. The player keeps control of the camera.
const sequence = {
  solo: [
    ["France", Earth, "France", 10],
    ["France", Building, "Paris", 1],
    ["France", Flag, "", 1],
    ["France", Trophy, "Monet", 3],
  ],
  conquest: [
    ["Spain", Earth, "Lou", 10],
    ["Germany", Earth, "Léa", 10],
    ["Spain", Building, "Madrid", 1],
  ],
  departments: [
    ["29", MapPin, "Finistère"],
    ["33", MapPin, "Gironde"],
    ["83", MapPin, "Var"],
  ],
  us_states: [
    ["California", MapPin, "California"],
    ["Nevada", MapPin, "Nevada"],
    ["Colorado", MapPin, "Colorado"],
  ],
  learn: [
    ["France", BookOpen, "France · Paris"],
    ["Italy", BookOpen, "Italie · Rome", 0, null, "Italy · Rome"],
    ["Egypt", BookOpen, "Égypte · Le Caire", 0, null, "Egypt · Cairo"],
  ],
  flight: [
    [null, Flight, "Paris", 0, [48.86, 2.35]],
    [null, Flight, "Lisbonne", 0, [38.72, -9.14], "Lisbon"],
    [null, Flight, "Dakar", 0, [14.7, -17.45]],
  ],
  rivers_mountains: [
    [null, MapPin, "Alpes", 0, [46, 8], "Alps"],
    [null, MapPin, "Nil", 0, [24, 33], "Nile"],
  ],
};

function demoInks(mode, index) {
  const colors = {},
    strokes = {};
  if (mode === "solo") {
    colors.France = inkAt(index);
    strokes.France = COUNTRY_STAGES[index];
  } else if (mode === "conquest") {
    colors.Spain = inkAt(index === 2 ? 1 : 0);
    if (index > 0) colors.Germany = CONQUEST_PLAYER_COLORS.amber;
  }
  return { colors, strokes };
}

export function useShowcase(globe, mode) {
  const reduced = usePrefersReducedMotion();
  const frames = sequence[mode];
  const active =
    globe.isHomeScreen &&
    globe.mode === getHomeGeoMode(geo(mode)) &&
    globe.countriesData?.length > 0;
  const [current, show] = useState(null);
  useEffect(() => {
    if (!active || !frames || reduced) return;
    let timer,
      index = 0;
    function advance() {
      if (
        !index &&
        (isHomeCardFlyActive() || document.querySelector('.globe-start[data-ready="false"]'))
      ) {
        timer = setTimeout(advance, 180);
        return;
      }
      show({ mode, index });
      if (++index <= frames.length) timer = setTimeout(advance, 1450);
    }
    function stop() {
      clearTimeout(timer);
      show(null);
    }
    timer = setTimeout(advance, 600);
    window.addEventListener("pointerdown", stop, { once: true });
    return () => {
      stop();
      window.removeEventListener("pointerdown", stop);
    };
  }, [active, mode, frames, reduced]);
  const index = current?.mode === mode ? current.index : -1;
  const entry = active && frames?.[index];
  const overlay = useMemo(() => (entry ? demoInks(mode, index) : null), [mode, index, entry]);
  if (!entry) return { scene: globe, demoLabel: null };
  const [id, , , , position] = entry;
  const place = position
    ? { lat: position[0], lng: position[1] }
    : (globe.activeDataMap[id] ?? countryDataMap[id]);
  const regional = mode === "departments" || mode === "us_states";
  const scene = regional
    ? { ...globe, foundList: frames.slice(0, index + 1).map((item) => item[0]) }
    : { ...globe, conquestOverlay: overlay };
  const tint = mode === "conquest" ? overlay.colors[id] : overlay.strokes[id];
  return {
    scene,
    demoLabel: place && (
      <DemoPin key={mode + index} entry={entry} place={place} lang={globe.lang} tint={tint} />
    ),
  };
}
