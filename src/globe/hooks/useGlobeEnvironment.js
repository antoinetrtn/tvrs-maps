import { useLayoutEffect, useMemo, useSyncExternalStore } from "react";

import { DAYLIGHT, NIGHT } from "../../config/globePalette";
import { nightInk } from "../../config/graphiteNight";

const query = "(prefers-color-scheme: dark)";
const prefersDark = () => window.matchMedia?.(query)?.matches ?? false;

function subscribe(onChange) {
  const media = window.matchMedia?.(query);
  media?.addEventListener?.("change", onChange);
  return () => media?.removeEventListener?.("change", onChange);
}

export function useNightInk() {
  return useSyncExternalStore(subscribe, prefersDark, () => false);
}

export function useGlobeEnvironment(colors) {
  const dark = useNightInk();
  useLayoutEffect(() => {
    nightInk.value = Number(dark);
  }, [dark]);
  return useMemo(() => ({ ...colors, ...(dark ? NIGHT : DAYLIGHT) }), [colors, dark]);
}
