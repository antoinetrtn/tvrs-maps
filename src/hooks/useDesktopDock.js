import { useSyncExternalStore } from "react";

import { desktop } from "../components/ui/dock";

// Observe the shared layout viewport, which stays stable under a software keyboard.
function subscribe(update) {
  desktop.addEventListener?.("change", update);
  return () => desktop.removeEventListener?.("change", update);
}

export default function useDesktopDock() {
  return useSyncExternalStore(subscribe, () => desktop.matches);
}
