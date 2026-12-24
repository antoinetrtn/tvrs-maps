import React, { useId } from "react";

import { SKY } from "../config/worldPaletteTokens";
import { DIAL_TICKS, DIAL_VIEWBOX } from "./render/globeDial";

// Keep the ink passes on the same CSS timeline as the printed sky. At rest
// the diagonal split follows the fixed twilight plate in SpaceBackground.
export default React.memo(function GlobeDial({ dialRef, home }) {
  const id = useId();
  return (
    <div aria-hidden="true" className="globe-sight">
      <svg ref={dialRef} className="globe-dial" viewBox={DIAL_VIEWBOX} fill="none">
        <defs>
          <linearGradient id={id} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="42%" stopColor="var(--tvrs-brand)" />
            <stop offset="59%" stopColor="var(--dial-night)" />
          </linearGradient>
          <g id={`${id}-scale`}>
            <circle r="1000" vectorEffect="non-scaling-stroke" />
            <path d={DIAL_TICKS} vectorEffect="non-scaling-stroke" />
          </g>
        </defs>
        {home && SKY.cycle ? (
          <>
            <use href={`#${id}-scale`} stroke={`url(#${id})`} />
            <use href={`#${id}-scale`} className="dial-day" stroke="var(--tvrs-brand)" />
            <use href={`#${id}-scale`} className="dial-night" stroke="var(--dial-night)" />
          </>
        ) : (
          <use href={`#${id}-scale`} stroke={home ? "var(--tvrs-brand)" : "var(--dial-night)"} />
        )}
      </svg>
      {home && <span className="globe-cross" />}
    </div>
  );
});
