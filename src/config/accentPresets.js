/**
 * Accent — the single accent colour of the unified nocturnal theme ("os" / bone).
 *
 * Tuned for the ink palette (bg #0e1116, surfaces #161b22):
 *   accent / hover  ≥ 6:1 against the background (AA for text and UI),
 *   contrast        text colour drawn ON the accent (primary button label),
 *   grid            dim variant for the globe graticule / XP orb outline.
 * Mirrored as first-paint tokens in src/index.css (:root --accent…).
 */

export const ACCENT = {
  accent: "#e6dccb",
  hover: "#f4eee3",
  contrast: "#0e1116",
  grid: "#6b665c",
  rgb: "230, 220, 203",
};

/** Theme-colour overrides (getThemeColors keys) derived from the accent. */
export const ACCENT_OVERRIDES = Object.freeze({
  accent: ACCENT.accent,
  accentHover: ACCENT.hover,
  accentSoft: `rgba(${ACCENT.rgb}, 0.16)`,
  accentGlow: ACCENT.accent,
  accentContrast: ACCENT.contrast,
  accentGrid: ACCENT.grid,
  selectionHighlight: ACCENT.accent,
  gold: ACCENT.accent,
  mapSurfaceSelected: ACCENT.accent,
  gridDot: `rgba(${ACCENT.rgb}, 0.14)`,
  graticule: ACCENT.grid,
  selectionRingColor: ACCENT.accent,
});

export const MODE_PIXEL_PALETTES = {
  conquest: {
    primary: "#f59e0b",
    secondary: "#2dd4bf",
    spark: "#fde047",
  },
  countries: {
    primary: "#f6b93b",
    secondary: "#38bdf8",
    spark: "#fef08a",
  },
  capitals: {
    primary: "#fbbf24",
    secondary: "#fb923c",
    spark: "#fffbeb",
  },
  departments: {
    primary: "#60a5fa",
    secondary: "#f87171",
    spark: "#fde047",
  },
  us_states: {
    primary: "#fb923c",
    secondary: "#38bdf8",
    spark: "#fef08a",
  },
  rivers_mountains: {
    primary: "#2dd4bf",
    secondary: "#f59e0b",
    spark: "#a5f3fc",
  },
};
