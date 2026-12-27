import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { useSelectionProgramWarmup } from "../globe/hooks/useFoundProgramWarmup";
import { useGlobeShaderWarmup } from "../globe/hooks/useGlobeShaderWarmup";
import { beginHomeCardFly } from "../globe/render/homeCardFly";

// A program whose parallel link is still running.
const pendingProgram = { isReady: () => false };

function makeGlobe() {
  const material = {};
  const renderer = {
    compile: vi.fn(() => new Set([material])),
    properties: { get: () => ({ currentProgram: pendingProgram }) },
    getContext: () => ({ getExtension: () => ({}) }),
    render: vi.fn(),
    clear: vi.fn(),
  };
  // Mirrors three's RenderPass: clear() first, then render().
  const composer = {
    render: vi.fn(() => {
      renderer.clear();
      renderer.render({ isScene: true }, {});
    }),
  };
  composer.originalRender = composer.render;
  const globe = {
    renderer: () => renderer,
    postProcessingComposer: () => composer,
    scene: () => ({ isScene: true }),
    camera: () => ({}),
  };
  return { globe, renderer, composer };
}

describe("useGlobeShaderWarmup", () => {
  it("holds the whole composer frame (no clear without draw → no black flash)", () => {
    const { globe, renderer, composer } = makeGlobe();
    const ref = { current: globe };
    renderHook(() => useGlobeShaderWarmup(ref, "learn|France"));
    expect(composer.render).not.toBe(composer.originalRender);

    composer.render();
    expect(renderer.compile).toHaveBeenCalled();
    expect(renderer.clear).not.toHaveBeenCalled();
    expect(renderer.render).not.toHaveBeenCalled();
  });

  it("keeps drawing while the opening flight is moving", () => {
    const { globe, renderer, composer } = makeGlobe();
    const ref = { current: globe };
    renderHook(() => useGlobeShaderWarmup(ref, "countries|Japan"));
    beginHomeCardFly(950);
    try {
      composer.render();
      expect(renderer.render).toHaveBeenCalledOnce();
      expect(renderer.compile).not.toHaveBeenCalled();
    } finally {
      beginHomeCardFly(0);
    }
  });

  it("restores the composer on unmount", () => {
    const { globe, composer } = makeGlobe();
    const { unmount } = renderHook(() => useGlobeShaderWarmup({ current: globe }, "k"));
    unmount();
    expect(composer.render).toBe(composer.originalRender);
  });
});

describe("first selection shader", () => {
  it("compiles one off-scene cap and retains it until the globe unmounts", () => {
    vi.useFakeTimers();
    try {
      const { globe, renderer } = makeGlobe();
      renderer.compileAsync = vi.fn().mockResolvedValue(undefined);
      const ref = { current: globe };
      const { rerender, unmount } = renderHook((ready) => useSelectionProgramWarmup(ref, ready), {
        initialProps: false,
      });
      vi.advanceTimersByTime(100);
      expect(renderer.compileAsync).not.toHaveBeenCalled();
      rerender(true);
      vi.advanceTimersByTime(100);
      expect(renderer.compileAsync).toHaveBeenCalledOnce();
      const mesh = renderer.compileAsync.mock.calls[0][0];
      expect(mesh.parent).toBeNull();
      expect(mesh.material.transparent).toBe(false);
      const dispose = vi.spyOn(mesh.material, "dispose");
      rerender(true);
      expect(dispose).not.toHaveBeenCalled();
      unmount();
      expect(dispose).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });
});
