import React from "react";

import IconButton from "./ui/IconButton";
import MapsDock from "./ui/MapsDock";
import { BarAction, MapsBack, MatchClock, Navbar } from "./ui/Navigation";
import NavigationIcon from "./ui/NavigationIcon";

function formatTime(secs) {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

const keepAnswerFocus = (event) => event.preventDefault();

function RoundAction({ t, hideHudPlayStop, isRunning, onBegin, onStop, dock }) {
  if (hideHudPlayStop) return null;
  const action = t(isRunning ? "stop" : "start_clock");
  return (
    <BarAction
      className={dock ? "hud-round-action tvrs-dock-item" : "hud-round-action"}
      data-running={isRunning}
      aria-label={action}
      title={dock ? undefined : action}
      data-tip={dock ? action : undefined}
      onClick={isRunning ? onStop : onBegin}
      onMouseDown={keepAnswerFocus}
      icon={<NavigationIcon name={isRunning ? "stop" : "play"} />}
    >
      {!dock && <span>{t(isRunning ? "stop" : "start_short")}</span>}
    </BarAction>
  );
}

function RoundStats({ children, t, hearts, clock, dock }) {
  return (
    <>
      <div className="hud-time">
        {children}
        {hearts}
        <MatchClock role="timer" aria-label={t("time")} urgent={clock.isTimerLow}>
          {formatTime(clock.timeLeft)}
        </MatchClock>
      </div>
      {!dock && <RoundAction {...clock} t={t} />}
    </>
  );
}

export function TopHudBar(p) {
  const isLearn = p.mode === "learn";
  const back = (
    <MapsBack
      dock={p.dock}
      label={p.t("return_home")}
      onClick={p.onGoHome}
      onMouseDown={keepAnswerFocus}
    />
  );
  return (
    <>
      {p.dock && (
        <MapsDock className="maps-game-dock" aria-label="Maps" immersive={p.t("immersive")}>
          {back}
          {isLearn ? (
            <IconButton
              variant="ghost"
              className="tvrs-dock-item"
              label={p.t("data_table")}
              title={null}
              data-tip={p.t("data_table")}
              aria-expanded={p.learn.show}
              onMouseDown={keepAnswerFocus}
              onClick={p.learn.toggle}
            >
              <NavigationIcon name="list" />
            </IconButton>
          ) : (
            <div className="tvrs-dock-group">
              <RoundAction {...p.clock} t={p.t} dock />
              {p.nav.isFocusedCountry && (
                <>
                  <HudNavButton {...p.nav} t={p.t} dock direction="prev" />
                  <HudNavButton
                    {...p.nav}
                    t={p.t}
                    dock
                    direction="next"
                    label={p.nav.confirm}
                    icon={p.nav.confirmIcon}
                  />
                </>
              )}
            </div>
          )}
        </MapsDock>
      )}
      <Navbar
        data-tvrs-flush=""
        className={`top-hud-bar tvrs-veil ${isLearn ? "learn-mode" : ""}`}
        style={p.topBarStyle}
      >
        <div className="hud-top-left">
          {!p.dock && back}
          {!isLearn && (
            <h1 className={p.isMobile && !p.dock ? "sr-only" : "match-target tvrs-title"}>
              {p.modeTitle ?? p.t(`mode_${p.mode}_short`)}
            </h1>
          )}
        </div>
        {isLearn ? (
          <>
            <h1 className="match-target tvrs-title">{p.t("mode_learn")}</h1>
            {!p.dock && (p.isMobile || !p.learn.show) && (
              <BarAction
                onClick={p.learn.toggle}
                onMouseDown={keepAnswerFocus}
                aria-expanded={p.learn.show}
                aria-label={p.t("data_table")}
              >
                {p.t("table_short")}
              </BarAction>
            )}
          </>
        ) : (
          <RoundStats clock={p.clock} hearts={p.hearts} t={p.t} dock={p.dock}>
            <BarAction
              look="hud-island"
              className="hud-progress"
              onClick={p.onInfo}
              onMouseDown={keepAnswerFocus}
              title={p.t("progress_title")}
            >
              <span className="hud-count">
                <NavigationIcon name="list" />
                <span className="sr-only">{p.t("progress_title")} </span>
                <span className={`score-pill ${p.scoreGlow ? "score-increased-flash" : ""}`}>
                  {p.score}
                </span>
                <span className="hud-total">/{p.totalPossible}</span>
              </span>
            </BarAction>
          </RoundStats>
        )}
        {!isLearn && (
          <span
            className="hud-progress-line"
            aria-hidden="true"
            style={{ "--progress": `${p.progressPercent}%` }}
          />
        )}
      </Navbar>
    </>
  );
}

export function HudNavButton({
  dock,
  icon,
  label,
  disabled,
  direction,
  isFocusedCountry,
  mode,
  t,
  onNavigateFocus,
}) {
  if (!isFocusedCountry || mode === "learn") return null;
  const isNext = direction === "next";
  const name = label ?? t(isNext ? "next" : "previous");
  const side = isNext ? "next-btn" : "prev-btn";
  return (
    <IconButton
      label={name}
      title={dock ? null : undefined}
      data-tip={dock ? name : undefined}
      disabled={disabled}
      look={dock ? undefined : "hud"}
      variant={dock ? "ghost" : "glass"}
      className={dock ? `${side} tvrs-dock-item` : side}
      data-confirm={icon ? "" : undefined}
      onClick={() => onNavigateFocus(direction)}
      onMouseDown={(e) => e.preventDefault()}
    >
      {icon ?? <NavigationIcon name={isNext ? "forward" : "previous"} />}
    </IconButton>
  );
}
