import "./ConquestElo.css";

import { Trophy } from "pixelarticons/react";
import React, { useMemo } from "react";

import Button from "../components/ui/Button.jsx";
import PanelCloseButton from "../components/ui/PanelCloseButton.jsx";
import ConquestBoard from "./ConquestBoard";
import {
  computeStandings,
  computeWinner,
  eloChange,
  formatEloDelta,
  rematchState,
} from "./conquestLogic";
import { conquestText } from "./conquestText";

const EndHeader = ({ winner, userId, t, result, elo, onExit }) => {
  const isMe = winner && winner.user_id === userId;
  let headline = t.draw;
  let headlineFull = t.drawFull || t.draw;
  if (winner) {
    headline = isMe ? t.youWin : winner.display_name;
    headlineFull = isMe ? t.youWinFull || t.youWin : `${t.winner} ${winner.display_name}`;
  }

  return (
    <header className="conquest-header">
      <div className="conquest-header-row">
        <h2 className="tvrs-title conquest-title conquest-title--winner" aria-label={headlineFull}>
          {winner && <Trophy width={20} height={20} aria-hidden="true" />}
          <span>{headline}</span>
        </h2>
        <div className="conquest-header-actions">
          {onExit && <PanelCloseButton label={t.close} onClick={onExit} />}
        </div>
      </div>
      {result?.forfeit_by && (
        <p className="conquest-subtitle" title={t.forfeitNoteFull || t.forfeitNote}>
          {t.forfeitNote}
        </p>
      )}
      {elo ? (
        <p className="conquest-elo">
          {t.elo} {elo.after}{" "}
          <span className={elo.delta >= 0 ? "is-up" : "is-down"}>{formatEloDelta(elo.delta)}</span>
        </p>
      ) : (
        result && (
          <p className="conquest-hint" title={t.unratedFull || t.unrated}>
            {t.unrated}
          </p>
        )
      )}
    </header>
  );
};

const ConquestEnd = ({ dock, lang, conquest, onExit }) => {
  const t = conquestText(lang);
  const { players, claims, bonuses, userId, match } = conquest;
  const result = match?.result || null;
  const elo = eloChange(result, userId);
  const standings = useMemo(() => {
    const rows = computeStandings(players, claims, bonuses);
    // The forfeiting player ranks last even if they had the most points.
    if (result?.forfeit_by) {
      rows.sort(
        (a, b) => Number(a.user_id === result.forfeit_by) - Number(b.user_id === result.forfeit_by)
      );
    }
    return rows;
  }, [players, claims, bonuses, result]);
  const winner = useMemo(
    () => computeWinner(players, claims, bonuses, result),
    [players, claims, bonuses, result]
  );
  const state = rematchState(match);
  const opponent = players.length === 2 && players.find((p) => p.user_id !== userId);

  return (
    <div className="conquest-panel conquest-surface conquest-end px-cascade">
      <EndHeader winner={winner} userId={userId} t={t} result={result} elo={elo} onExit={onExit} />
      <ConquestBoard title={t.finalBoard} standings={standings} userId={userId} t={t} />
      {state === "join" && (
        <p className="conquest-rematch-waiting">
          {opponent ? `${opponent.display_name} ${t.rematchWaiting}` : t.rematchOpen}
        </p>
      )}
      {state && (
        <Button
          variant="primary"
          block
          disabled={conquest?.busy}
          onClick={() => conquest?.rematch?.()}
          aria-label={state === "join" ? t.rematchJoin : t.rematch}
          title={state === "join" ? t.rematchJoin : t.rematch}
        >
          {state === "join" ? t.rematchJoin : t.rematch}
        </Button>
      )}
      {!dock && (
        <Button variant="secondary" block onClick={onExit} aria-label={t.back} title={t.back}>
          {t.back}
        </Button>
      )}
      <p className="conquest-hint">{t.rematchHint}</p>
    </div>
  );
};

export default ConquestEnd;
