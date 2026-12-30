import "./play/updated.css";
import "./play/play.css";
import "./play/finish.css";
import "./desktop.css";

import React, { useCallback, useEffect, useMemo, useState } from "react";

import { RESTART_STICKER } from "../config/designSystem";
import { bestStamps, RoundContext } from "./round";

// Keep personal bests separate from cloud records, which count identified countries.
export default function MapsFrame({ children, profileId }) {
  const key = `tvrs-maps-stamps:${profileId || "guest"}`;
  const [games, setGames] = useState([]);
  const [wrong, setWrong] = useState({});
  const [run, setRun] = useState(0);
  const [mode, setMode] = useState("solo");
  const [stored, setStored] = useState(null);
  useEffect(() => {
    if (!key) return;
    let counts;
    try {
      counts = JSON.parse(localStorage.getItem(key));
    } catch {}
    setStored({ key, counts: Array.isArray(counts) ? counts : [] });
  }, [key]);
  const best = useMemo(
    () =>
      bestStamps(games).map((b, i) => ({
        ...b,
        count: Math.max(b.count, (key && stored?.key === key && Number(stored.counts[i])) || 0),
      })),
    [games, stored, key]
  );
  useEffect(() => {
    if (key && stored?.key === key && games.length) {
      try {
        localStorage.setItem(key, JSON.stringify(best.map((b) => b.count)));
      } catch {}
    }
  }, [games, best, key, stored]);
  const begin = useCallback(() => {
    setWrong({});
    setRun((n) => n + 1);
  }, []);
  const onWrong = useCallback((id, value) => setWrong((prev) => ({ ...prev, [id]: value })), []);
  return (
    <RoundContext.Provider
      value={{ mode, setMode, run, begin, onWrong, wrong, games, setGames, best }}
    >
      <div
        className="maps-updated"
        style={{ "--stamp-paper": RESTART_STICKER.paper }}
        data-mode={mode}
      >
        {children}
      </div>
    </RoundContext.Provider>
  );
}
