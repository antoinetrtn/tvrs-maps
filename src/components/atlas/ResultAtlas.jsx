import "../EndScreen.css";
import "../ui/PrintButtons.css";
import "./ResultAtlas.css";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { PRINT_INKS } from "../../config/designSystem";
import { useTranslation } from "../../config/i18n";
import usePrefersReducedMotion from "../../hooks/usePrefersReducedMotion";
import { getLevelAndProgress } from "../../utils/gamification";
import { formatTime } from "../../utils/utils";
import Logo from "../Logo";
import Button from "../ui/Button";
import { actions } from "./atlasActions";
import { buildAtlas, choicesFor } from "./places";
import { useAtlasTrail } from "./useAtlasTrail";
import { usePrint } from "./usePrint";

function useAtlas({ globe, activeDataMap, foundList, lang }, t) {
  const { mode, countriesData, departmentsData, usStatesData } = globe;
  return useMemo(
    () =>
      buildAtlas({
        mode,
        world: countriesData,
        departments: departmentsData,
        states: usStatesData,
        data: activeDataMap,
        foundList,
        lang,
        t,
      }),
    [mode, countriesData, departmentsData, usStatesData, activeDataMap, foundList, lang, t]
  );
}

function Review({ target, items, answer, respond }) {
  const options = useMemo(() => choicesFor(items, target), [items, target]);
  useEffect(() => {
    function key(e) {
      if (answer || e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
      const index = "abc123".indexOf(e.key.toLowerCase());
      if (index >= 0 && options[index % 3]) respond(options[index % 3]);
    }
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [answer, respond, options]);
  return (
    <div className="print-list">
      {options.map((item, i) => (
        <Button
          variant="ghost"
          key={item.key}
          onClick={() => respond(item)}
          disabled={Boolean(answer)}
          className={answer && item === target ? "correct" : answer === item ? "incorrect" : ""}
        >
          <small>{String.fromCharCode(i + 65)}</small>
          <span>{item.answer}</span>
          <span>{answer && item === target ? "✓" : answer === item ? "×" : ""}</span>
        </Button>
      ))}
    </div>
  );
}

function Details({ atlas, group, select, props, t }) {
  const { xpResult, isNewPB, lastScores, lang } = props;
  const level = xpResult && getLevelAndProgress(xpResult.oldXp + xpResult.gainedXp).level;
  return (
    <div className="print-list print-groups">
      {atlas.groups.map((g) => (
        <Button variant="ghost" key={g.key} aria-pressed={group === g} onClick={() => select(g)}>
          <span>{g.label}</span>
          <span className="print-meter">
            <i style={{ width: `${(100 * g.count) / g.total}%` }} />
          </span>
          <small>
            {g.count}/{g.total}
          </small>
        </Button>
      ))}
      <div className="print-stats">
        {isNewPB && <span>{t("new_pb")}</span>}
        {xpResult && (
          <span>
            {t("level", { level })} · +{xpResult.gainedXp} XP
          </span>
        )}
        {lastScores?.length > 0 && (
          <span>
            {lang === "fr" ? "Derniers scores" : "Last scores"} · {lastScores.join(" · ")}
          </span>
        )}
        <Button variant="ghost" onClick={props.onViewTable}>
          {t("view_table")} ↗
        </Button>
      </div>
    </div>
  );
}

function Heading({ target, answer, quiz, mode, lang, t }) {
  const fr = lang === "fr";
  let title = fr ? "Quel pays ?" : "Which country?";
  if (mode === "departments") title = fr ? "Quel département ?" : "Which department?";
  if (mode === "us_states") title = fr ? "Quel État ?" : "Which state?";
  if (mode === "rivers_mountains") title = fr ? "Quel relief ou fleuve ?" : "Which feature?";
  if (mode === "capitals")
    title = target.capital ? (fr ? "Quelle capitale ?" : "Which capital?") : title;
  if (answer)
    title = answer === target ? (fr ? "Bien vu !" : "Correct!") : fr ? "Réponse" : "Answer";
  return (
    <>
      <small>
        {answer
          ? target.hint || target.answer
          : `${t("training_end_review")} · ${quiz.index + 1} / ${quiz.list.length}`}
      </small>
      <span>{title}</span>
    </>
  );
}

function reason(props, t) {
  if (props.isHardcoreRun && props.livesLeft === 0) return t("hardcore_game_over");
  if (props.foundList.length === props.totalCountries) return t("incredible");
  if (props.timeLeft === 0) return props.lang === "fr" ? "Temps écoulé" : "Time’s up";
  return t("game_over");
}

function useRun(atlas) {
  const [view, setView] = useState("score");
  const [group, setGroup] = useState(null);
  const [quiz, setQuiz] = useState(null);
  const target = view === "review" ? quiz.list[quiz.index] : null;
  const missed = group?.missed ?? atlas.missed;
  function select(g) {
    setGroup(g === group ? null : g);
  }
  function review(list) {
    setQuiz({
      list,
      index: 0,
      answer: null,
      solved: new Set(),
      from: quiz && view === "finish" ? quiz.from : view,
    });
    setView("review");
  }
  function respond(answer) {
    if (quiz.answer) return;
    const solved = new Set(quiz.solved);
    if (answer === target) solved.add(target.key);
    setQuiz({ ...quiz, answer, solved });
  }
  function advance() {
    if (!quiz.answer) {
      respond("skip");
      return;
    }
    if (quiz.index + 1 === quiz.list.length) {
      setView("finish");
      return;
    }
    setQuiz({ ...quiz, answer: null, index: quiz.index + 1 });
  }
  function retry() {
    const errors = quiz.list.filter((c) => !quiz.solved.has(c.key));
    review(errors.length ? errors : quiz.list);
  }
  const back = useCallback(() => {
    if (view === "review" && quiz.from === "groups") setView("groups");
    else {
      setGroup(null);
      setView("score");
    }
    setQuiz(null);
  }, [view, quiz]);
  return {
    view,
    setView,
    group,
    select,
    quiz,
    missed,
    review,
    target,
    respond,
    advance,
    retry,
    back,
  };
}

function useNavigation({ opening, onReady, run, exploring, setExploring }) {
  const { view, back, target, quiz } = run;
  const title = useRef(null),
    next = useRef(null);
  useEffect(() => {
    if (opening || exploring) return;
    const dest = target && quiz.answer ? next : title;
    dest.current?.focus({ preventScroll: true });
  }, [view, target, quiz?.answer, opening, exploring]);
  useEffect(() => {
    function key(e) {
      if (
        e.defaultPrevented ||
        document.querySelector("dialog[open]:not([inert])") ||
        e.key !== "Escape"
      )
        return;
      if (opening) onReady();
      else if (exploring) setExploring(false);
      else if (view !== "score") back();
      else setExploring(true);
    }
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [view, back, opening, onReady, exploring, setExploring]);
  return { title, next };
}

export default function ResultAtlas(props) {
  const {
    lang,
    foundList,
    totalCountries,
    globe: { mode },
    sceneRef,
    seen,
    exploring,
    setExploring,
  } = props;
  const reduced = usePrefersReducedMotion();
  const t = useTranslation(lang);
  const atlas = useAtlas(props, t);
  const [opening, setOpening] = useState(() => !seen.current && !reduced);
  const [place, setPlace] = useState(null);
  const onReady = useCallback(() => setOpening(false), []);
  useEffect(() => {
    seen.current = true;
  }, [seen]);
  const run = useRun(atlas);
  const { view, quiz, group, select, review, target, respond } = run;
  const finish = view === "finish",
    score = view === "score",
    poster = score || finish;
  const { progress } = props;
  const detail = progress && view === "groups";
  const focusItem = detail ? atlas.items.find((c) => c.key === progress.selected) : null;
  const { canvas, slot, pick } = usePrint({
    atlas,
    sceneRef,
    target: focusItem ?? target,
    group,
    solved: finish ? quiz.solved : null,
    poster,
    opening,
    onReady,
    reduced,
    exploring,
  });
  const trail = useAtlasTrail(run, progress);
  const { title, next } = useNavigation({
    opening,
    onReady,
    run: { ...run, back: trail.back },
    exploring,
    setExploring,
  });
  useEffect(() => {
    if (!place) return;
    const timer = setTimeout(() => setPlace(null), 2200);
    return () => clearTimeout(timer);
  }, [place]);
  const fr = lang === "fr";
  const n = finish ? quiz.solved.size : foundList.length;
  const total = finish ? quiz.list.length : totalCountries;
  const [action, proceed] = actions(run, props, t, atlas);
  const { award, dismissAward } = props;
  useEffect(() => {
    if (!award || opening || exploring || !score) return;
    const id = setTimeout(() => dismissAward(award.id), 3400);
    return () => clearTimeout(id);
  }, [award, dismissAward, opening, exploring, score]);
  const stamp = formatTime(Math.max(0, props.gameDuration - props.timeLeft));
  if (exploring)
    return (
      <div className="end-screen-overlay minimized">
        <Button className="end-screen-restore-chip glass-panel" onClick={() => setExploring(false)}>
          {foundList.length}/{totalCountries} · {t("back_to_results")} ↑
        </Button>
      </div>
    );
  return (
    <div
      className="end-screen-overlay print-atlas"
      style={{ "--print-coral": PRINT_INKS.coral }}
      data-view={view}
      data-log={detail ? (focusItem ? "country" : "list") : undefined}
      data-opening={opening}
    >
      <canvas ref={canvas} aria-hidden="true" />
      {opening && (
        <div className="print-caption tvrs-display" role="status">
          {reason(props, t)}
        </div>
      )}
      <div className="print-head end-screen-actions">
        <Button
          className="print-brand"
          aria-label={t("home")}
          variant="primary"
          onClick={props.onRestart}
        >
          <Logo size="small" />
          Maps
        </Button>
        <small>{stamp}</small>
        {opening ? (
          <Button variant="ghost" onClick={onReady}>
            {fr ? "Passer" : "Skip"}
          </Button>
        ) : (
          <Button variant="secondary" title={t("explore_globe")} onClick={() => setExploring(true)}>
            Globe ↗
          </Button>
        )}
      </div>
      <div className="print-layout" inert={opening ? true : undefined}>
        <h1 tabIndex={-1} ref={title} className="print-title tvrs-display">
          {poster ? (
            <>
              {n}
              <small>
                / {total}{" "}
                {score &&
                  (mode === "us_states"
                    ? t("mode_us_states_short")
                    : t(`mode_${mode}_short`).toLowerCase())}
              </small>
            </>
          ) : detail ? (
            progress.title
          ) : target ? (
            <Heading {...{ target, answer: quiz.answer, quiz, mode, lang, t }} />
          ) : mode === "us_states" || mode === "departments" ? (
            fr ? (
              "Détail"
            ) : (
              "Details"
            )
          ) : (
            "Continents"
          )}
        </h1>
        <div
          ref={slot}
          className="print-slot"
          aria-hidden="true"
          onPointerUp={(e) => {
            const item = pick(e);
            if (progress && (score || detail) && item && progress.has(item.key)) {
              trail.open(item.key);
              return;
            }
            if (detail) {
              if (focusItem) trail.back();
              return;
            }
            if (score) setPlace(item);
            if (view === "groups") select(atlas.groups.find((g) => g.key === item?.region) || null);
          }}
        >
          {score && place && (
            <span>
              {place.name} {place.capital && `· ${place.capital}`}
            </span>
          )}
        </div>
        {score && progress && (
          <div className="print-key">
            {progress.summary}
            <Button
              variant="ghost"
              disabled={!atlas.missed.length}
              onClick={() => review(atlas.missed)}
            >
              <i />
              {progress.missing.length} {fr ? "à réviser" : "to study"}
            </Button>
          </div>
        )}
        {score && !progress && (
          <div className="print-key">
            {award && !opening && (
              <small className="print-award" role="status">
                ✦ {award.title}
              </small>
            )}
            <span>
              ▪ {Math.round((n * 100) / Math.max(1, total))} %{" "}
              {mode === "countries" && (fr ? "du monde" : "of the world")}
            </span>
            {atlas.missed.length ? (
              <Button variant="ghost" onClick={() => review(atlas.missed)}>
                <i /> {atlas.missed.length} {fr ? "à revoir" : "to review"}
              </Button>
            ) : (
              <span>{t("incredible")}</span>
            )}
          </div>
        )}
        {detail
          ? progress.list(
              (ids) => review(atlas.items.filter((c) => ids.includes(c.key))),
              trail.open
            )
          : view === "groups" && <Details {...{ atlas, group, select, props, t }} />}
        {target && (
          <Review
            key={target.key}
            items={atlas.items}
            target={target}
            answer={quiz.answer}
            respond={respond}
          />
        )}
        {finish && (
          <div className="print-key">
            {n === total ? t("incredible") : fr ? "Révision terminée" : "Review complete"}
          </div>
        )}
        <div className="print-nav">
          <Button variant="ghost" onClick={score ? props.onReplay : trail.back}>
            {score
              ? t("play_again")
              : detail && focusItem
                ? fr
                  ? "← Liste"
                  : "All countries"
                : `← ${fr ? "Retour" : "Back"}`}
          </Button>
          <Button
            variant="primary"
            ref={next}
            onClick={progress && score ? () => trail.open(null) : proceed}
          >
            {action} →
          </Button>
        </div>
      </div>
    </div>
  );
}
