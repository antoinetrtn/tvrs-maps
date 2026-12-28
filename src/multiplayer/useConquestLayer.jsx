import "../components/ui/ui.css";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";

import ModeShutter from "../components/ModeShutter.jsx";
import { pickStartTarget } from "../utils/trainingPool";
import { isConquestEnabled, readConquestPreview } from "./conquestConfig";
import {
  CONQUEST_FOCUS_HOLD_MS,
  nextConquestFocus,
  shouldAutoRelease,
  withQuietFocus,
} from "./conquestFocus";
import { clearConquestParam, readConquestCode } from "./conquestLink";
import { hasStoredConquestMatch, useConquestMatch } from "./useConquestMatch";

/* eslint-disable react-refresh/only-export-components */
const ConquestCursorLayer = React.lazy(() => import("./ConquestCursorLayer.jsx"));
const ConquestShieldLayer = React.lazy(() => import("./ConquestShieldLayer.jsx"));
const ConquestScreen = React.lazy(() => import("./ConquestScreen.jsx"));
/* eslint-enable react-refresh/only-export-components */

const EMPTY_FOUND = [];

/**
 * Wires the « Conquête » mode into App: entry callback (null while the flag is
 * off, so the home button stays hidden), globe overrides and the overlay.
 */
export function useConquestLayer({
  currentScreen,
  setCurrentScreen,
  lang,
  userProfile,
  sessionView,
}) {
  const previewMode = readConquestPreview();
  const enabled = isConquestEnabled();
  const active = enabled && currentScreen === "conquest";
  const [overlay, setOverlay] = useState(null);
  const [focus, setFocus] = useState(null);
  const [previewConquest, setPreviewConquest] = useState(null);
  // The HUD registers what a globe click does (steal / focus the input).
  const countryClickRef = useRef(null);
  const shieldFrameRef = useRef(null);
  const handleCountryClick = useCallback((admin) => {
    if (admin) countryClickRef.current?.(admin);
    else setFocus(null);
  }, []);
  const displayName = (userProfile?.username || "Explorer").slice(0, 30);
  const conquest = useConquestMatch({
    lang,
    displayName,
  });

  const open = useCallback(() => setCurrentScreen("conquest"), [setCurrentScreen]);

  // Dev-only UI preview (?conquestPreview=lobby|live|finished|idle): dynamically imported,
  // stripped from production bundles by Vite.
  useEffect(() => {
    if (!import.meta.env.DEV || !previewMode) return undefined;
    let alive = true;
    import("./conquestDevPreview")
      .then(({ createConquestPreview }) => {
        if (!alive) return;
        const ctrl = createConquestPreview({
          phase: previewMode,
          displayName,
          onChange: (next) => {
            if (alive) setPreviewConquest(next);
          },
        });
        setPreviewConquest(ctrl.getSnapshot());
        if (previewMode !== "home") {
          setCurrentScreen("conquest");
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [previewMode, displayName, setCurrentScreen]);

  // Invite link (?conquest=CODE): open the lobby and auto-join, then clean the URL.
  // With the flag off the parameter is simply dropped.
  const { resume, join } = conquest;
  const resumedRef = useRef(false);
  useEffect(() => {
    if (previewMode || resumedRef.current) return;
    const code = readConquestCode();
    if (!code) return;
    resumedRef.current = true;
    if (!enabled) {
      clearConquestParam();
      return;
    }
    open();
    join(code)
      .catch(() => {})
      .finally(() => clearConquestParam());
  }, [previewMode, enabled, join, open]);

  // Reload / killed tab: reopen the match the player was in.
  useEffect(() => {
    if (previewMode || resumedRef.current || !enabled || !hasStoredConquestMatch()) return;
    resumedRef.current = true;
    resume()
      .then((ok) => ok && open())
      .catch(() => {});
  }, [previewMode, enabled, resume, open]);
  const exit = useCallback(() => {
    setOverlay(null);
    setFocus(null);
    setCurrentScreen("home");
  }, [setCurrentScreen]);

  const focusCountry = useCallback(
    (id) => setFocus((prev) => nextConquestFocus(prev, id, { sticky: false })),
    []
  );
  const selectCountry = useCallback(
    (id) => setFocus((prev) => nextConquestFocus(prev, id, { sticky: true })),
    []
  );

  // Transient focus (feed click, lockout, capture result): briefly select the
  // country so the camera centres it, then release it so the owner colour shows again.
  // Sticky selections (user tapped on the globe) stay until tapped again or deselected.
  useEffect(() => {
    if (!shouldAutoRelease(focus)) return undefined;
    const id = setTimeout(() => setFocus(null), CONQUEST_FOCUS_HOLD_MS);
    return () => clearTimeout(id);
  }, [focus]);

  // The lobby is not a round. Focus once when the server starts the match,
  // without claiming a country or changing the shared clock.
  const activeConquest = previewMode ? previewConquest : conquest;
  const match = activeConquest?.match;
  const liveMatchId = active && match?.status === "live" ? match.id : null;
  useEffect(() => {
    if (!liveMatchId) return;
    setFocus({ id: pickStartTarget("countries"), sticky: false, opening: true });
  }, [liveMatchId]);

  const basePerf = sessionView.globeProps.perfProfile;
  // No country labels during a match: a label shows the flag/capital, which
  // would leak the answer of a steal challenge.
  const perfProfile = useMemo(() => ({ ...basePerf, maxLabels: 0 }), [basePerf]);

  const conquestOverlay = useMemo(() => withQuietFocus(overlay, focus), [overlay, focus]);

  const view = useMemo(() => {
    if (!active) return sessionView;
    return {
      ...sessionView,
      showHud: false,
      showEndScreen: false,
      gamePanelOpen: false,
      globeProps: {
        ...sessionView.globeProps,
        mode: "countries",
        foundList: EMPTY_FOUND,
        selectedCountry: focus?.id || null,
        matchOpening: Boolean(focus?.opening),
        onCountrySelect: handleCountryClick,
        perfProfile,
        isHomeScreen: false,
        isEndScreen: false,
        conquestOverlay,
      },
    };
  }, [active, sessionView, conquestOverlay, focus, handleCountryClick, perfProfile]);

  const screen =
    active && activeConquest ? (
      <>
        <ModeShutter screen="conquest" />
        <React.Suspense fallback={null}>
          <ConquestCursorLayer
            glass
            shieldFrameRef={shieldFrameRef}
            conquest={activeConquest}
            countriesData={sessionView.globeProps.countriesData}
            selectedCountryId={focus?.id || null}
          />
          <ConquestShieldLayer conquest={activeConquest} shieldFrameRef={shieldFrameRef} />
          <ConquestScreen
            hud={sessionView.hudProps}
            lang={lang}
            conquest={activeConquest}
            onExit={exit}
            onOverlayChange={setOverlay}
            onFocusCountry={focusCountry}
            onSelectCountry={selectCountry}
            countryClickRef={countryClickRef}
          />
        </React.Suspense>
      </>
    ) : null;

  return { open: enabled ? open : null, sessionView: view, screen };
}
