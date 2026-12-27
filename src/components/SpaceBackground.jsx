import React, { useLayoutEffect, useRef } from "react";

import { SKY } from "../config/worldPaletteTokens";
import { useNightInk } from "../globe/hooks/useGlobeEnvironment";
import { bindHomeSky } from "../globe/render/homeLight";
import { printSky } from "../globe/render/printSky";
import usePrefersReducedMotion from "../hooks/usePrefersReducedMotion";

// The scene keeps its full dimensions behind a software keyboard. Only an
// actual change of scene size (e.g. rotation) needs another print.
const SkyPlate = React.memo(({ ink, width, height, className }) => {
  const ref = useRef(null);
  useLayoutEffect(() => {
    printSky(ref.current, ink);
  }, [ink, width, height]);
  useLayoutEffect(() => {
    if (className === "sky-day") return bindHomeSky(ref.current);
  }, [className]);
  return (
    <canvas aria-hidden="true" ref={ref} width={width} height={height} className={className} />
  );
});

const SpaceBackground = React.memo(({ isHomeScreen, width, height }) => {
  const dark = useNightInk();
  const reduced = usePrefersReducedMotion();
  const animate = isHomeScreen && SKY.cycle && !reduced;
  useLayoutEffect(() => {
    if (isHomeScreen && !animate) return bindHomeSky(null);
  }, [isHomeScreen, animate]);
  const size = { width, height };
  return (
    <div className="globe-backdrop" aria-hidden="true" style={size}>
      {isHomeScreen && SKY.cycle && <SkyPlate {...size} ink={null} />}
      {isHomeScreen && (!SKY.cycle || animate) && (
        <SkyPlate {...size} ink={SKY.horizon} className={animate ? "sky-day" : undefined} />
      )}
      {animate && <SkyPlate {...size} ink={SKY.night} className="sky-night" />}
      {!isHomeScreen && <SkyPlate {...size} ink={dark ? SKY.slate : SKY.day} />}
    </div>
  );
});

export default SpaceBackground;
