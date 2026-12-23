import { useMemo, useSyncExternalStore } from "react";

import { DAYLIGHT, NIGHT } from "../../config/globePalette";

const query = "(prefers-color-scheme: dark)";
const prefersDark = () => window.matchMedia?.(query)?.matches ?? false;

function subscribe(onChange) {
  const media = window.matchMedia?.(query);
  media?.addEventListener?.("change", onChange);
  return () => media?.removeEventListener?.("change", onChange);
}

// Only water and the atmosphere follow the system. Keep polygon and game
// palettes stable so switching themes never changes the state of a country.
export function useGlobeEnvironment(colors) {
  const dark = useSyncExternalStore(subscribe, prefersDark, () => false);
  return useMemo(() => ({ ...colors, ...(dark ? NIGHT : DAYLIGHT) }), [colors, dark]);
}
