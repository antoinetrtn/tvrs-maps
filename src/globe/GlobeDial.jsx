import React from "react";

import { DIAL_MARKS, DIAL_TICKS, DIAL_VIEWBOX } from "./render/globeDial";

export default React.memo(function GlobeDial({ dialRef, fit }) {
  return (
    <div aria-hidden="true" className="globe-sight">
      <svg ref={dialRef} className="globe-dial" data-fit={fit} viewBox={DIAL_VIEWBOX} fill="none">
        <path d={DIAL_MARKS} vectorEffect="non-scaling-stroke" />
        <path className="dial-ticks" d={DIAL_TICKS} vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
});
