import { useMemo, useRef, useState } from "react";

/** Refs + state for polygon select-in / deselect-out glitch transitions. */
export function useGlobeSelectionTransition(
  selectedCountry,
  mode,
  gameDataMap = null,
  isHomeScreen = false
) {
  const allowFade = !isHomeScreen && mode !== "learn";
  const transitioningPreviousCountryRef = useRef(null);
  const [transitioningPreviousCountryState, setTransitioningPreviousCountryState] = useState(null);
  const transitioningIncomingCountryRef = useRef(null);
  const [transitioningIncomingCountryState, setTransitioningIncomingCountryState] = useState(null);
  const selectionTransitionStartRef = useRef(0);

  const prevSelectedCountryRef = useRef(selectedCountry);

  let currentPrevState = transitioningPreviousCountryState;
  let currentIncomingState = transitioningIncomingCountryState;

  if (prevSelectedCountryRef.current !== selectedCountry) {
    const prev = prevSelectedCountryRef.current;
    prevSelectedCountryRef.current = selectedCountry;

    // The previous selection glitches out only while its layer is still on the globe:
    // after a layer switch (home carousel) it is just one of the fading features.
    const prevInCurrentLayer = !prev || !gameDataMap || Boolean(gameDataMap[prev]);
    if (allowFade && prevInCurrentLayer) {
      transitioningPreviousCountryRef.current = prev;
      setTransitioningPreviousCountryState(prev);
      currentPrevState = prev;
    } else {
      transitioningPreviousCountryRef.current = null;
      setTransitioningPreviousCountryState(null);
      currentPrevState = null;
    }
    transitioningIncomingCountryRef.current = null;
    setTransitioningIncomingCountryState(null);
    currentIncomingState = null;
    selectionTransitionStartRef.current = performance.now();
  } else if (currentPrevState && (!allowFade || (gameDataMap && !gameDataMap[currentPrevState]))) {
    transitioningPreviousCountryRef.current = null;
    setTransitioningPreviousCountryState(null);
    currentPrevState = null;
  }

  return useMemo(
    () => ({
      refs: {
        transitioningPreviousCountryRef,
        transitioningIncomingCountryRef,
        selectionTransitionStartRef,
      },
      state: {
        transitioningPreviousCountryState: currentPrevState,
        transitioningIncomingCountryState: currentIncomingState,
      },
      setters: {
        setTransitioningPreviousCountryState,
        setTransitioningIncomingCountryState,
      },
    }),
    [currentPrevState, currentIncomingState]
  );
}
