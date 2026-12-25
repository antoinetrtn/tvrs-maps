import React from "react";

// Petits dessins des planches. La même encre sert aux méridiens et aux légendes.
const figures = {
  countries: (
    <g transform="rotate(22 36 28)">
      <circle cx="36" cy="28" r="25" />
      <ellipse cx="36" cy="28" rx="17" ry="25" />
      <ellipse cx="36" cy="28" rx="7" ry="25" />
      <path d="M11 28Q36 39 61 28M14 16Q36 25 58 16M14 40Q36 48 58 40M21 8Q36 14 51 8M21 48Q36 52 51 48" />
      <path d="M36 0v5m0 46v5" strokeWidth="2" />
    </g>
  ),
  flight: (
    <g>
      <circle cx="36" cy="28" r="21" />
      <circle cx="36" cy="28" r="14" strokeDasharray="2 3" />
      <path d="M36 0v15m0 26v15M8 28h15m26 0h15M29 28h14m-7-7v14" strokeWidth="2" />
      <path d="M53 7l4 4m-2-2 3-3" strokeWidth="2" />
    </g>
  ),
  capitals: (
    <g>
      <path d="M4 50h64M8 46h56M12 42h48M12 24h48l-24-13-24 13ZM16 27h40M36 11V2l11 3-11 3" />
      <path d="M17 29v11m3-11v11m6-11v11m3-11v11m6-11v11m3-11v11m6-11v11m3-11v11m6-11v11m3-11v11" />
      <circle cx="36" cy="19" r="2" />
    </g>
  ),
  departments: (
    <g>
      <path d="m5 13 20-8 22 8 20-8v38l-20 8-22-8-20 8ZM25 5v38m22-30v38" />
      <path d="m5 23 10 5 10-10 10 9 12-4 9 4 11-11M5 42l18-9 10 5 11-7 11 8 12-5M15 28l8 5m12-6-2 11m23-11-1 12" />
      <path d="m25 18 10 9-2 11-8-4Z" fill="currentColor" />
    </g>
  ),
  us_states: (
    <g>
      <path d="m6 5 12 4 18 3 6 6 8 2 14-9 4 5-12 13-7 8 3 10-4-1-5-8-11 1-4 8-8-10-12-5L3 20Z" />
      <path d="m18 9-5 24m14-22-5 27m14-26-2 26M5 16l30 6h13M10 26l24 4 21-1M42 20v17" />
      <path d="m41 24 2 5h5l-4 3 1 5-4-3-4 3 1-5-4-3h5Z" fill="currentColor" />
    </g>
  ),
  rivers_mountains: (
    <g>
      <path d="m2 38 17-24 8 10L40 5l15 23 7-8 8 14M17 38l23-33-4 19 14 14m-25-12 8-5 3 3 6-5 8 2M8 38l10-14m-4 14 6-9m4 8 8-11m-2 10 4-6m7 1 4 7m9-9 6 9" />
      <path d="M2 40h29c13 0-22 5-4 7s28-2 37 6M44 40h26M40 43c9 2 21 1 29 6M6 48h9M4 52h31" />
    </g>
  ),
  conquest: (
    <g>
      <path d="M9 49V6c15-6 15 8 28 2v20c-12 6-18-8-28-1M63 49V12c-9 6-13-4-20 0v21c8-4 12 6 20 0M3 49h66" />
      <path d="m17 16 6-3 6 6-6 3Z" fill="currentColor" />
    </g>
  ),
};

export const ModeIllustration = ({ modeKey }) => (
  <svg
    width="60"
    height="48"
    viewBox="0 0 72 56"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.25"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {figures[modeKey] || figures.countries}
  </svg>
);
