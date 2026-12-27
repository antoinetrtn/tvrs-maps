import { useEffect, useState } from "react";

import { getBiomeTexture } from "../render/biomeTexture";
import { homeWakeState } from "../render/polygonGlitchShader";

// onGlobeReady fires for the ocean mesh, before countries and their ink.
// Hand off the first print only after the scene has actually rendered land.
export function useFirstGlobe(globeEl, home, hasLand) {
  const [pending, setPending] = useState(home);
  useEffect(() => {
    if (!pending) return;
    if (!home) {
      setPending(false);
      return;
    }
    const scene = globeEl.current?.scene?.();
    if (!hasLand || !scene) return;
    const texture = getBiomeTexture();
    const previous = scene.onAfterRender;
    let frames = 0;
    const start = performance.now();
    function afterFrame(...args) {
      previous?.apply(this, args);
      // A stalled atlas may delay the handoff, never prevent interaction.
      if (
        !homeWakeState.polygonsReady ||
        (!texture.userData.settled && performance.now() - start < 3000)
      )
        return;
      if (++frames === 2) setPending(false);
    }
    scene.onAfterRender = afterFrame;
    return () => {
      if (scene.onAfterRender === afterFrame) scene.onAfterRender = previous;
    };
  }, [globeEl, hasLand, home, pending]);
  useEffect(() => {
    const cover = document.querySelector(".globe-start");
    if (!cover || cover.dataset.ready === "true") return;
    if (!home || !pending) cover.dataset.ready = "true";
  }, [pending, home]);
}
