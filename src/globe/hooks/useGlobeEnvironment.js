import { useMemo } from "react";

import { DAYLIGHT } from "../../config/globePalette";

// Sun direction and discovery drive lighting independently of the UI theme.
export function useGlobeEnvironment(colors) {
  return useMemo(() => ({ ...colors, ...DAYLIGHT }), [colors]);
}
