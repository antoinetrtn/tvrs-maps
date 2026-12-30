import { afterEach, beforeEach, vi } from "vitest";

import { desktop } from "../components/ui/dock";

// jsdom doesn't resize its media queries when a test supplies a viewport to the HUD.
export function dockViewport(wide) {
  let matches;
  beforeEach(() => {
    matches = vi.spyOn(desktop, "matches", "get").mockReturnValue(wide);
    if (wide) {
      vi.stubGlobal(
        "ResizeObserver",
        class {
          observe() {}
          disconnect() {}
        }
      );
    }
  });
  afterEach(() => {
    matches.mockRestore();
    if (wide) vi.unstubAllGlobals();
  });
}
