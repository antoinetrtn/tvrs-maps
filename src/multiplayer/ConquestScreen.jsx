import "./ConquestScreen.css";

import React, { useCallback, useEffect, useMemo, useState } from "react";

import IconButton from "../components/ui/IconButton";
import MapsDock from "../components/ui/MapsDock";
import { MapsBack } from "../components/ui/Navigation";
import NavigationIcon from "../components/ui/NavigationIcon";
import { countryDataMap } from "../data/gameData";
import useDesktopDock from "../hooks/useDesktopDock";
import useMountedOnce from "../hooks/useMountedOnce";
import ConquestHud from "./ConquestHud.jsx";
import ConquestLobby from "./ConquestLobby.jsx";
import {
  buildConquestOverlay,
  deriveMatchPhase,
  remainingMs,
  shieldedCountryIds,
  stealLockouts,
} from "./conquestLogic";
import { getConquestRulesText } from "./conquestRulesText";
import { conquestText } from "./conquestText";
import { useConquestRulesAutoOpen } from "./useConquestRulesAutoOpen";

const ConquestEnd = React.lazy(() => import("./ConquestEnd.jsx"));
const ConquestRulesSheet = React.lazy(() => import("./ConquestRulesSheet.jsx"));

const TICK_MS = 250;

/**
 * « Conquête » multiplayer overlay. Owns no globe: it reports owner colours through
 * `onOverlayChange` so App can paint the shared globe.
 */
const ConquestScreen = ({
  hud,
  lang,
  conquest,
  onExit,
  onOverlayChange,
  onFocusCountry,
  onSelectCountry,
  countryClickRef,
}) => {
  const [now, setNow] = useState(() => Date.now());
  const { match, players, claims, clockOffset } = conquest;
  const phase = deriveMatchPhase(match, now, clockOffset);

  useEffect(() => {
    if (phase !== "live" && phase !== "countdown") return undefined;
    const id = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(id);
  }, [phase]);

  const { refresh } = conquest;
  useEffect(() => {
    // The server closes the match on the first request after ends_at.
    if (phase === "finished" && match?.status === "live") refresh();
  }, [phase, match?.status, refresh]);

  // String key: the overlay (and thus globe recolouring) only changes when the
  // set of shielded countries changes, not on every clock tick.
  const shieldKey = shieldedCountryIds(claims, now, clockOffset).join("|");
  const lockouts = stealLockouts({ ...conquest, rules: match?.rules }, now, clockOffset);
  const lockKey = lockouts.map((lock) => lock.id).join("|");
  const overlay = useMemo(
    () =>
      buildConquestOverlay(
        claims,
        players,
        shieldKey ? shieldKey.split("|") : [],
        lockKey ? lockKey.split("|") : []
      ),
    [claims, players, shieldKey, lockKey]
  );
  useEffect(() => {
    onOverlayChange(overlay);
  }, [overlay, onOverlayChange]);

  const countryName = useCallback(
    (id) => {
      const data = countryDataMap[id];
      if (!data) return id;
      return lang === "fr" ? data.name_fr || data.name_en || id : data.name_en || id;
    },
    [lang]
  );

  const exit = useCallback(() => {
    conquest.leave();
    onExit();
  }, [conquest, onExit]);

  // Rules sheet: opens by itself the first time, then from the « Règles » buttons.
  const [rulesOpen, setRulesOpen] = useConquestRulesAutoOpen();
  const rulesMounted = useMountedOnce(rulesOpen);
  const openRules = useCallback(() => setRulesOpen(true), [setRulesOpen]);

  const target = phase === "countdown" ? match?.started_at : match?.ends_at;
  const clockMs = target ? remainingMs(target, now, clockOffset) : 0;
  const lobby = phase === "idle" || phase === "lobby";
  const dock = useDesktopDock() && (lobby || phase === "finished");
  const t = conquestText(lang);
  const rules = getConquestRulesText(lang).open;

  return (
    <div className="conquest-overlay">
      {dock && (
        <MapsDock className="maps-game-dock" aria-label="Maps">
          <MapsBack dock label={phase === "lobby" ? t.leave : t.back} onClick={exit} />
          {lobby && (
            <IconButton
              className="tvrs-dock-item"
              variant="ghost"
              title={null}
              label={rules}
              data-tip={rules}
              onClick={openRules}
            >
              <NavigationIcon name="learn" />
            </IconButton>
          )}
        </MapsDock>
      )}
      {lobby && (
        <ConquestLobby
          dock={dock}
          lang={lang}
          conquest={conquest}
          onBack={exit}
          onRules={dock ? undefined : openRules}
        />
      )}
      {(phase === "countdown" || phase === "live") && (
        <ConquestHud
          hud={hud}
          lang={lang}
          conquest={conquest}
          phase={phase}
          clockMs={clockMs}
          lockouts={lockouts}
          countryName={countryName}
          onFocusCountry={onFocusCountry}
          onSelectCountry={onSelectCountry}
          countryClickRef={countryClickRef}
        />
      )}
      {phase === "finished" && (
        <React.Suspense fallback={null}>
          <ConquestEnd dock={dock} lang={lang} conquest={conquest} onExit={exit} />
        </React.Suspense>
      )}
      {rulesMounted && (
        <React.Suspense fallback={null}>
          <ConquestRulesSheet open={rulesOpen} onClose={() => setRulesOpen(false)} lang={lang} />
        </React.Suspense>
      )}
    </div>
  );
};

export default ConquestScreen;
