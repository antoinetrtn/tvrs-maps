import "./GameHUD.css";
import "./GameHUDVeil.css";

import React, { useEffect, useMemo, useRef, useState } from "react";

import { BREAKPOINTS } from "../config/gameConstants";
import { useTranslation } from "../config/i18n";
import useAnswerCombobox from "../hooks/useAnswerCombobox";
import {
  ANSWER_INPUT_PROPS,
  focusAnswerInputSafely,
  shieldAutofillText,
} from "../utils/answerField";
import AnswerSuggestionList from "./AnswerSuggestionList";
import HudHearts from "./GameHUDLives";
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
            {p.modeTitle ?? p.t(`mode_${p.mode}_short`)}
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

function HudNavButton({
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
  return (
    <IconButton
      label={label ?? t(isNext ? "next" : "previous")}
      disabled={disabled}
      look="hud"
      className={isNext ? "next-btn" : "prev-btn"}
      data-confirm={icon ? "" : undefined}
      onClick={() => onNavigateFocus(direction)}
      onMouseDown={(e) => e.preventDefault()}
    >
      {icon ?? <NavigationIcon name={isNext ? "forward" : "previous"} />}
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

export function BottomHudBar(p) {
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
        data-compact-hints={p.compactSuggestions || undefined}
        className="bottom-hud-islands"
        aria-label={p.t("quiz_answer")}
      >
        {p.prompt}
        <div
          className="answer-reveal"
          style={{
            "--rows": p.combobox.inputProps["aria-expanded"]
              ? Math.min(3, p.combobox.suggestions.length)
              : 0,
          }}
        >
          {p.combobox.inputProps["aria-expanded"] && (
            <AnswerSuggestionList
              id={p.combobox.inputProps["aria-controls"]}
              suggestions={p.combobox.suggestions}
              activeIndex={p.combobox.activeIndex}
              onSelect={p.combobox.choose}
              t={p.t}
            />
          )}
        </div>

        {!p.promptOnly && (
          <div className="hud-answer">
            <HudNavButton
              direction="prev"
              label={p.nav.back}
              isFocusedCountry={p.nav.isFocusedCountry && !p.nav.hideBack}
              mode={p.mode}
              t={p.t}
              onNavigateFocus={p.nav.onNavigateFocus}
            />

            {p.options}
            {(!p.options || p.keepField) && (
              <form
                autoComplete="off"
                data-form-type="other"
                onSubmit={p.onSubmit ?? ((e) => e.preventDefault())}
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
                  aria-label={p.inputLabel ?? shieldAutofillText(p.t("quiz_answer"))}
                />
              </form>
            )}

            <HudNavButton
              direction="next"
              label={p.nav.confirm}
              icon={p.nav.icon}
              disabled={p.nav.disabled}
              isFocusedCountry={p.nav.isFocusedCountry}
              mode={p.mode}
              t={p.t}
              onNavigateFocus={p.nav.onNavigateFocus}
            />
          </div>
        )}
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
  modeTitle,
  hideAnswer = false,
  confirmAnswer,
  countryPrompt,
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

  const { inputProps, suggestions, activeIndex, isRejected, choose, statusText, submit } =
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
      compactSuggestions: Boolean(confirmAnswer),
    });

  const validate = confirmAnswer && inputProps.value.trim() && isFocusedCountry;
  const navigate = (dir) => {
    if (validate && dir === "next") {
      submit();
    } else onNavigateFocus(dir);
  };
  const progressPercent = totalPossible ? Math.min((score / totalPossible) * 100, 100) : 0;

  const compact = viewport.width < 600;
  const placeholderText = useMemo(
    () => resolvePlaceholderText({ mode, learnSubMode, requireSelection, compact, t }),
    [mode, learnSubMode, requireSelection, compact, t]
  );

  const isMobile = viewport.width < BREAKPOINTS.desktop;

  const hearts = isHardcoreRun && livesLeft !== null && (
    <HudHearts lives={livesLeft} viewport={viewport} label={t("hardcore_lives")} />
  );

  const topBarStyle = isMobile || isKeyboardMode ? { top: viewport.top } : undefined;
  const isTimerLow = timeLeft > 0 && timeLeft <= 30;
  const islandClass = getInputIslandClass(inputError, inputWarning, inputSuccess, isRejected);

  return (
    <>
      <TopHudBar
        modeTitle={modeTitle}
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

      <BottomHudBar
        prompt={!inputProps.value && countryPrompt}
        compactSuggestions={Boolean(confirmAnswer)}
        onSubmit={validate ? submit : undefined}
        hide={hideAnswer || (hideLearnInput && mode === "learn")}
        mode={mode}
        isKeyboardMode={isKeyboardMode}
        viewport={viewport}
        combobox={{
          suggestions: confirmAnswer
            ? suggestions.map((item) => ({ ...item, subtext: null }))
            : suggestions,
          inputProps,
          activeIndex,
          choose,
          statusText,
        }}
        t={t}
        nav={{
          isFocusedCountry,
          onNavigateFocus: navigate,
          confirm: validate ? (lang === "en" ? "Confirm" : "Valider") : undefined,
          icon: validate ? confirmAnswer : null,
        }}
        input={{ ref: extInputRef, islandClass }}
        placeholderText={placeholderText}
      />
    </>
  );
};

export default React.memo(GameHUD);
