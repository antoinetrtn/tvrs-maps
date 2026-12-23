import { useEffect, useState } from "react";

// MediaQueryList.matches is live. Reuse it across all materials in a frame.
let media;
let matchMedia;
export function prefersReducedMotion() {
  if (typeof window === "undefined") return false;
  if (matchMedia !== window.matchMedia) {
    matchMedia = window.matchMedia;
    media = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  }
  return media?.matches === true;
}

export default function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(prefersReducedMotion);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return undefined;
    }

    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!mediaQuery) {
      return undefined;
    }

    setReduced(mediaQuery.matches === true);

    const handleChange = (event) => {
      setReduced(event.matches === true);
    };

    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", handleChange);
      return () => {
        mediaQuery.removeEventListener("change", handleChange);
      };
    }

    return undefined;
  }, []);

  return reduced;
}
