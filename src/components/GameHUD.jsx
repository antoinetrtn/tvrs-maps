import "./GameHUD.css";
import "./GameHUDLives.css";

import React, { useEffect, useMemo, useRef, useState } from "react";

import { BREAKPOINTS, HARDCORE_LIVES } from "../config/gameConstants";
import { useTranslation } from "../config/i18n";
import useAnswerCombobox from "../hooks/useAnswerCombobox";
import {
  ANSWER_INPUT_PROPS,
  focusAnswerInputSafely,
  shieldAutofillText,
} from "../utils/answerField";
import AnswerSuggestionList from "./AnswerSuggestionList";
import { PixelHeart } from "./PixelHeart";
import Card from "./ui/Card";
import IconButton from "./ui/IconButton";
import { BarAction, MapsBack, MatchClock, MenuBar, Navbar } from "./ui/Navigation";
import NavigationIcon from "./ui/NavigationIcon";
import TextField from "./ui/TextField";

function formatTime(secs) {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function resolvePlaceholderText({ mode, learnSubMode, requireSelection, compact, t }) {
  if (mode === "learn") {
    return t(
      learnSubMode === "rivers_mountains"
        ? "search_placeholder_rivers_mountains"
        : "search_placeholder"
    );
  }
  if (requireSelection) return t("answer_placeholder_select");
  if (compact) return t("answer_short");
  if (mode === "rivers_mountains") return t("search_placeholder_rivers_mountains");
  return t("answer_placeholder");
}

function HudHearts({ isHardcoreRun, livesLeft, livesShake, t }) {
  if (!isHardcoreRun || livesLeft === null) return null;
  return (
    <span
      className={`hud-hearts ${livesShake ? "hearts-shake" : ""}`}
      title={t("hardcore_lives")}
      role="img"
      aria-label={`${t("hardcore_lives")}: ${livesLeft}/${HARDCORE_LIVES}`}
    >
      <PixelHeart width={18} height={18} />
      {livesLeft}
    </span>
  );
}

const keepAnswerFocus = (event) => event.preventDefault();

function RoundStats({
  children,
  t,
  hearts,
  isTimerLow,
  timeLeft,
  hideHudPlayStop,
  isRunning,
  onBegin,
  onStop,
}) {
  const action = t(isRunning ? "stop" : "start_clock");
  return (
    <>
      <div className="hud-time">
        {children}
        {hearts}
        <MatchClock role="timer" aria-label={t("time")} urgent={isTimerLow}>
          {formatTime(timeLeft)}
        </MatchClock>
      </div>
      {!hideHudPlayStop && (
        <BarAction
          className="hud-round-action"
          data-running={isRunning}
          aria-label={action}
          title={action}
          onClick={isRunning ? onStop : onBegin}
          onMouseDown={keepAnswerFocus}
          icon={<NavigationIcon name={isRunning ? "stop" : "play"} />}
        >
          <span>{t(isRunning ? "stop" : "start_short")}</span>
        </BarAction>
      )}
    </>
  );
}

function TopHudBar(p) {
  const isLearn = p.mode === "learn";
  return (
    <Navbar
      data-tvrs-flush=""
      className={`top-hud-bar ${isLearn ? "learn-mode" : ""}`}
      style={p.topBarStyle}
    >
      <div className="hud-top-left">
        <MapsBack label={p.t("return_home")} onClick={p.onGoHome} onMouseDown={keepAnswerFocus} />
        {!isLearn && (
          <h1 className={p.isMobile ? "sr-only" : "match-target tvrs-title"}>
            {p.t(`mode_${p.mode}_short`)}
          </h1>
        )}
      </div>
      {isLearn ? (
        <>
          <h1 className="match-target tvrs-title">{p.t("mode_learn")}</h1>
          {p.isMobile && (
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
        <RoundStats {...p.clock} hearts={p.hearts} t={p.t}>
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
  );
}

function HudNavButton({ direction, isFocusedCountry, mode, t, onNavigateFocus }) {
  if (!isFocusedCountry || mode === "learn") return null;
  const isNext = direction === "next";
  return (
    <IconButton
      label={t(isNext ? "next" : "previous")}
      look="hud"
      className={isNext ? "next-btn" : "prev-btn"}
      onClick={() => onNavigateFocus(direction)}
      onMouseDown={(e) => e.preventDefault()}
    >
      <NavigationIcon name={isNext ? "forward" : "previous"} />
    </IconButton>
  );
}

function getInputIslandClass(error, warning, success, rejected) {
  let c = "input-island";
  if (error) c += " error";
  if (warning) c += " warning";
  if (success) c += " success";
  if (rejected) c += " is-rejected";
  return c;
}

function BottomHudBar(p) {
  if (p.hide) return null;

  // The keyboard may resize the layout viewport or only pan the visible area.
  // Position the bar by its bottom edge, independently of entrance transforms.
  const visibleBottom = Math.round((p.viewport.top ?? 0) + p.viewport.height);
  const bottomStyle =
    p.viewport.width < BREAKPOINTS.desktop || p.isKeyboardMode
      ? {
          bottom: `max(0px, calc(100% - ${visibleBottom}px))`,
          "--visible-height": `${p.viewport.height}px`,
        }
      : undefined;

  return (
    <div
      className={`bottom-hud-container ${p.isKeyboardMode ? "keyboard-mode" : ""} ${p.mode === "learn" ? "learn-search-bar" : ""}`}
      style={bottomStyle}
    >
      <MenuBar
        footer
        data-tvrs-flush=""
        className="bottom-hud-islands"
        aria-label={p.t("quiz_answer")}
      >
        {p.combobox.suggestions.length > 0 && p.combobox.inputProps["aria-expanded"] && (
          <AnswerSuggestionList
            id={p.combobox.inputProps["aria-controls"]}
            suggestions={p.combobox.suggestions}
            activeIndex={p.combobox.activeIndex}
            onSelect={p.combobox.choose}
            t={p.t}
          />
        )}

        <div className="hud-answer">
          <HudNavButton
            direction="prev"
            isFocusedCountry={p.nav.isFocusedCountry}
            mode={p.mode}
            t={p.t}
            onNavigateFocus={p.nav.onNavigateFocus}
          />

          <form
            autoComplete="off"
            data-form-type="other"
            onSubmit={(e) => e.preventDefault()}
            className={p.input.islandClass}
          >
            <TextField
              variant="bare"
              ref={p.input.ref}
              {...ANSWER_INPUT_PROPS}
              {...p.combobox.inputProps}
              id="q-resp-field"
              placeholder={shieldAutofillText(p.placeholderText)}
              className="input-field"
              aria-label={shieldAutofillText(p.t("quiz_answer"))}
            />
          </form>

          <HudNavButton
            direction="next"
            isFocusedCountry={p.nav.isFocusedCountry}
            mode={p.mode}
            t={p.t}
            onNavigateFocus={p.nav.onNavigateFocus}
          />
        </div>
      </MenuBar>

      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {p.combobox.statusText}
      </div>
    </div>
  );
}

const GameHUD = ({
  mode,
  onGoHome,
  lang,
  score,
  totalPossible,
  timeLeft,
  onEnter,
  isPlaying,
  isGameOver,
  onBegin,
  onStop,
  onInfo,
  isFocusedCountry,
  _onClearFocus,
  onNavigateFocus,
  inputError,
  inputSuccess,
  inputWarning,
  extInputRef,
  foundList,
  countryDataMap,
  viewport,
  isKeyboardMode,
  selectedCountry,
  learnSubMode,
  learnSearchQuery = "",
  onLearnSearchChange,
  onToggleLearnPanel,
  showLearnPanel,
  hideLearnInput = false,
  hideHudPlayStop = false,
  livesLeft = null,
  isHardcoreRun = false,
}) => {
  const [scoreGlow, setScoreGlow] = useState(false);
  const prevScoreRef = useRef(score);

  useEffect(() => {
    const increased = score > prevScoreRef.current;
    prevScoreRef.current = score;
    if (increased) {
      setScoreGlow(true);
      const timer = setTimeout(() => setScoreGlow(false), 500);
      return () => clearTimeout(timer);
    }
    prevScoreRef.current = score;
  }, [score]);

  // Hardcore lives: brief shake when a heart is lost.
  const [livesShake, setLivesShake] = useState(false);
  const prevLivesRef = useRef(livesLeft);
  useEffect(() => {
    const prev = prevLivesRef.current;
    prevLivesRef.current = livesLeft;
    if (livesLeft !== null && prev !== null && livesLeft < prev) {
      setLivesShake(true);
      const timer = setTimeout(() => setLivesShake(false), 1150);
      return () => clearTimeout(timer);
    }
    setLivesShake(false);
    return undefined;
  }, [livesLeft]);

  // Guarantee text input focus on game launch, restart, or mode change
  useEffect(() => {
    const focusInput = () => {
      focusAnswerInputSafely(extInputRef);
    };

    focusInput();
    const t1 = setTimeout(focusInput, 40);
    const t2 = setTimeout(focusInput, 120);
    const t3 = setTimeout(focusInput, 300);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [extInputRef, mode, isPlaying]);

  const t = useTranslation(lang);
  const requireSelection = mode !== "learn" && !selectedCountry;

  const { inputProps, suggestions, activeIndex, isRejected, choose, statusText } =
    useAnswerCombobox({
      mode,
      lang,
      countryDataMap,
      foundList,
      onEnter,
      inputRef: extInputRef,
      learnSearchQuery,
      onLearnSearchChange,
      t,
      requireSelection,
    });

  const progressPercent = totalPossible ? Math.min((score / totalPossible) * 100, 100) : 0;

  const compact = viewport.width < 600;
  const placeholderText = useMemo(
    () => resolvePlaceholderText({ mode, learnSubMode, requireSelection, compact, t }),
    [mode, learnSubMode, requireSelection, compact, t]
  );

  const isMobile = viewport.width < BREAKPOINTS.desktop;

  const hearts = (
    <HudHearts isHardcoreRun={isHardcoreRun} livesLeft={livesLeft} livesShake={livesShake} t={t} />
  );

  const topBarStyle = isMobile || isKeyboardMode ? { top: viewport.top } : undefined;
  const isTimerLow = timeLeft > 0 && timeLeft <= 30;
  const islandClass = getInputIslandClass(inputError, inputWarning, inputSuccess, isRejected);

  return (
    <>
      <TopHudBar
        isMobile={isMobile}
        mode={mode}
        onGoHome={onGoHome}
        scoreGlow={scoreGlow}
        onInfo={onInfo}
        score={score}
        totalPossible={totalPossible}
        hearts={hearts}
        clock={{
          timeLeft,
          isTimerLow,
          hideHudPlayStop: isGameOver || (!isMobile && hideHudPlayStop),
          isRunning: isPlaying,
          onBegin,
          onStop,
        }}
        learn={{ show: showLearnPanel, toggle: onToggleLearnPanel }}
        progressPercent={progressPercent}
        topBarStyle={topBarStyle}
        t={t}
      />

      {livesShake && isHardcoreRun && (
        <Card
          key={livesLeft}
          look="penalty"
          role="status"
          style={{ top: (viewport.top ?? 0) + viewport.height * 0.37 }}
        >
          <PixelHeart width={36} height={36} />
          <span className="sr-only">{t("hardcore_lives")} </span>−1
        </Card>
      )}
      <BottomHudBar
        hide={hideLearnInput && mode === "learn"}
        mode={mode}
        isKeyboardMode={isKeyboardMode}
        viewport={viewport}
        combobox={{ suggestions, inputProps, activeIndex, choose, statusText }}
        t={t}
        nav={{ isFocusedCountry, onNavigateFocus }}
        input={{ ref: extInputRef, islandClass }}
        placeholderText={placeholderText}
      />
    </>
  );
};

export default React.memo(GameHUD);
