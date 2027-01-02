import { renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { useGlobeVisibilityPause } from "../globe/hooks/useGlobeLifecycle";

it("pauses during the palette gesture and resumes only when the globe is visible", async () => {
  const globe = { pauseAnimation: vi.fn(), resumeAnimation: vi.fn(), scene: () => ({}) };
  const ref = { current: globe };
  const { unmount } = renderHook(() => useGlobeVisibilityPause(ref));
  const palette = document.createElement("dialog");
  palette.className = "tvrs-palette";
  palette.dataset.preview = "";
  const hidden = vi.spyOn(document, "hidden", "get");
  try {
    document.body.append(palette);
    await Promise.resolve();
    expect(globe.pauseAnimation).toHaveBeenCalledTimes(1);
    palette.open = true;
    delete palette.dataset.preview;
    document.dispatchEvent(new Event("visibilitychange"));
    expect(globe.resumeAnimation).not.toHaveBeenCalled();
    hidden.mockReturnValue(true);
    document.dispatchEvent(new Event("visibilitychange"));
    palette.remove();
    await Promise.resolve();
    expect(globe.resumeAnimation).not.toHaveBeenCalled();
    hidden.mockReturnValue(false);
    document.dispatchEvent(new Event("visibilitychange"));
    expect(globe.resumeAnimation).toHaveBeenCalledTimes(1);
    // A short swipe dismisses the preview without ever opening the modal.
    palette.open = false;
    palette.dataset.preview = "";
    document.body.append(palette);
    await Promise.resolve();
    palette.remove();
    await Promise.resolve();
    expect(globe.pauseAnimation).toHaveBeenCalledTimes(2);
    expect(globe.resumeAnimation).toHaveBeenCalledTimes(2);
  } finally {
    unmount();
    hidden.mockRestore();
    palette.remove();
  }
});
