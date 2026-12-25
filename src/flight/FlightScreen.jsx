import "./FlightScreen.css";

import React, {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import Button from "../components/ui/Button";
import TextField from "../components/ui/TextField";
import { triggerSelectionHaptic } from "../utils/haptics";
import { createRun, direction, distanceKm, RADIUS_KM, START } from "./course";
import { flightUrl, newSeed } from "./flightLink";
import { bestScore, milestones, saveBest } from "./records";

const ARROWS = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

function Result({ result, fr, challenge, onReplay, onNew }) {
  const [copied, setCopied] = useState(false);
  const [fallback, setFallback] = useState("");
  const count = result.hits.length;
  const share = async () => {
    const link = flightUrl(challenge.seed, count);
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setFallback(link);
    }
  };
  const earned = milestones.filter((ch) => ch.count > result.before && ch.count <= count);
  return (
    <div className="flight-result">
      <div className="tvrs-meta">{fr ? "À vol d’oiseau" : "As the crow flies"} · 60 s</div>
      <h2 className="tvrs-title" role="status">
        {count} {fr ? (count <= 1 ? "ville" : "villes") : count === 1 ? "city" : "cities"}
      </h2>
      {challenge.rival != null && (
        <p>
          {fr ? "Score à battre" : "Score to beat"} · {challenge.rival}{" "}
          {count > challenge.rival ? "✓" : ""}
        </p>
      )}
      <p>
        {fr ? "Record sur cet appareil" : "Best on this device"} · {result.best}
      </p>
      {earned.length > 0 && (
        <p className="flight-earned">
          {earned.map((ch) => (fr ? ch.titleFr : ch.titleEn)).join(" · ")} ✓
        </p>
      )}
      {count > 0 && (
        <p className="flight-route">
          {result.hits.map((city) => city[fr ? "fr" : "en"][0]).join(" → ")}
        </p>
      )}
      <div className="flight-actions">
        <Button look="flight" variant="primary" onClick={onReplay}>
          {fr ? "Rejouer" : "Replay"}
        </Button>
        <Button look="flight" onClick={onNew}>
          {fr ? "Autre parcours" : "New route"}
        </Button>
        <Button look="flight" onClick={share}>
          {copied
            ? fr
              ? "Lien copié ✓"
              : "Link copied ✓"
            : fr
              ? "Défier un ami"
              : "Challenge a friend"}
        </Button>
      </div>
      {fallback && (
        <TextField
          readOnly
          aria-label={fr ? "Lien du défi" : "Challenge link"}
          onFocus={(e) => e.target.select()}
          value={fallback}
        />
      )}
    </div>
  );
}

function Sight({ compass, view, assist }) {
  return (
    <div className="flight-sight" ref={compass} aria-hidden="true">
      <svg key={view?.count ?? 0} viewBox="-54 -54 108 108" fill="none" stroke="currentColor">
        <g strokeWidth="2">
          <circle className="flight-range" r="26" strokeDasharray="2 4" />
          <path d="M-19 0h14m10 0h14M0 -19v14M0 5v14" strokeWidth="5" stroke="var(--tvrs-stock)" />
          <path d="M-19 0h14m10 0h14M0 -19v14M0 5v14" />
        </g>
        {assist && (
          <path
            className="flight-guide"
            d="M39 -8l12 8-12 8Z"
            fill="currentColor"
            stroke="var(--tvrs-stock)"
            strokeWidth="2"
          />
        )}
        {view?.count > 0 && <circle className="flight-hit" r="22" strokeWidth="3" />}
      </svg>
    </div>
  );
}

function FlightFooter({ view, fr, lang, assist, distance, onHint, onSkip }) {
  return (
    <footer className="flight-footer">
      <div className="flight-clock" style={{ "--time": view.timeLeft / 60 }} />
      <div role="timer" className="tvrs-title" data-urgent={view.timeLeft <= 10}>
        {view.timeLeft} s
      </div>
      <div className="flight-readout">
        <span className="tvrs-meta" ref={distance} />
        <small>
          {assist
            ? fr
              ? "Glisse dans le sens de la flèche"
              : "Drag in the arrow’s direction"
            : view.count > 0
              ? `✓ ${view.hits.at(-1)[lang][0]}`
              : fr
                ? "Glisse le globe ou utilise les flèches"
                : "Drag or use arrow keys"}
        </small>
      </div>
      <div className="flight-options">
        <Button look="flight" variant="ghost" aria-pressed={assist} onClick={onHint}>
          {fr ? "Indice" : "Hint"}
        </Button>
        <Button look="flight" variant="ghost" onClick={onSkip}>
          {fr ? "Passer" : "Skip"} →
        </Button>
      </div>
    </footer>
  );
}

export default function FlightScreen({ initial, globe, lang, onExit, ready }) {
  const fr = lang === "fr";
  const [challenge, setChallenge] = useState(initial);
  const [view, setView] = useState(null);
  const [assist, setAssist] = useState(false);
  const run = useRef(null);
  const control = useRef(null);
  const distance = useRef(null);
  const compass = useRef(null);
  const pointer = useRef(null);
  const tick = useRef(0);

  const active = view && !view.done;
  const title = fr ? "À vol d’oiseau" : "As the crow flies";
  const [name, country] = view?.target?.[lang] ?? [];

  // Camera and instrument updates are coalesced to one write per frame.
  // Only a new city, second or final score needs a React render.
  const paint = useCallback(() => {
    if (!globe) return;
    const frame = run.current?.snapshot(performance.now());
    const pose = frame?.pose ?? START;
    globe.pointOfView({ lat: pose.lat, lng: pose.lng, altitude: 2.2 }, 0);
    if (frame?.target && distance.current && compass.current) {
      const km = distanceKm(pose, frame.target);
      distance.current.textContent = `${Math.round(km).toLocaleString(fr ? "fr-FR" : "en-US")} km`;
      compass.current.style.setProperty("--bearing", `${direction(pose, frame.target)}rad`);
      compass.current.style.setProperty(
        "--proximity",
        String(0.62 + Math.min(1, km / 3000) * 0.68)
      );
    }
  }, [globe, fr]);
  useLayoutEffect(() => {
    if (!view?.done) paint();
    return () => cancelAnimationFrame(tick.current);
  }, [paint, view?.target, view?.done, ready]);
  useLayoutEffect(() => {
    if (active) control.current?.focus({ preventScroll: true });
  }, [active]);

  const sync = useCallback(() => {
    if (!run.current) return;
    const snapshot = run.current.snapshot(performance.now());
    const count = snapshot.hits.length;
    if (snapshot.done) {
      run.current = null;
      pointer.current = null;
      setView({ ...snapshot, before: bestScore(), best: saveBest(count) });
      return;
    }
    setView({ ...snapshot, count });
  }, []);

  useEffect(() => {
    if (!active) return;
    const timer = setInterval(sync, 1000);
    document.addEventListener("visibilitychange", sync);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [active, sync]);

  const begin = (next) => {
    setChallenge(next);
    setAssist(false);
    run.current = createRun(next.seed, performance.now());
    sync();
  };
  const move = (dx, dy) => {
    if (!run.current) return;
    const time = performance.now();
    run.current.move(dx, dy, time);
    const frame = run.current.snapshot(time);
    if (frame.hits.length !== view.count) {
      triggerSelectionHaptic();
      setAssist(false);
      sync();
    } else if (frame.done) sync();
    else {
      cancelAnimationFrame(tick.current);
      tick.current = requestAnimationFrame(paint);
    }
  };
  const toggleHint = () => {
    setAssist(!assist);
    control.current?.focus({ preventScroll: true });
  };
  const skip = () => {
    control.current?.focus({ preventScroll: true });
    run.current?.skip(performance.now());
    setAssist(false);
    sync();
  };
  const onDown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    e.currentTarget.focus({ preventScroll: true });
    e.currentTarget.setPointerCapture(e.pointerId);
    pointer.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      scale: 145 / Math.min(innerWidth, innerHeight * 0.76),
    };
  };
  const onMove = (e) => {
    const p = pointer.current;
    if (!p || e.pointerId !== p.id) return;
    move((e.clientX - p.x) * p.scale, (e.clientY - p.y) * p.scale);
    p.x = e.clientX;
    p.y = e.clientY;
  };
  const onKey = useEffectEvent((e) => {
    if (e.key === "Escape") onExit();
    if (!active || e.altKey || e.ctrlKey || e.metaKey || !Object.hasOwn(ARROWS, e.key)) return;
    e.preventDefault();
    const [x, y] = ARROWS[e.key];
    const d = e.shiftKey ? 1 : 5;
    move(x * d, y * d);
  });
  useEffect(() => {
    const keydown = (e) => onKey(e);
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, []);
  return (
    <section className="flight-screen" aria-label={title}>
      <header className="flight-heading">
        <Button look="flight" variant="ghost" onClick={onExit}>
          ← Maps
        </Button>
        <div aria-live="polite">
          <h1 className="tvrs-title">{active ? name : title}</h1>
          {active && <div className="tvrs-meta">{country}</div>}
        </div>
        <div className="flight-points tvrs-meta">
          {active ? (
            <>
              <b>{view.count}</b>{" "}
              {fr ? (view.count <= 1 ? "ville" : "villes") : view.count === 1 ? "city" : "cities"}
            </>
          ) : (
            "60 s"
          )}
        </div>
      </header>
      {view?.done ? (
        <Result
          result={view}
          fr={fr}
          challenge={challenge}
          onReplay={() => begin(challenge)}
          onNew={() => begin({ seed: newSeed(), rival: null })}
        />
      ) : (
        <>
          {active && (
            <div
              ref={control}
              className="flight-drag"
              role="application"
              aria-label={
                fr
                  ? "Déplace le globe avec les flèches. Maj pour affiner."
                  : "Move the globe with the arrow keys. Hold Shift to fine-tune."
              }
              tabIndex={-1}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onLostPointerCapture={(e) => {
                if (pointer.current?.id === e.pointerId) pointer.current = null;
              }}
            />
          )}
          <Sight compass={compass} view={view} assist={assist} />
          {active ? (
            <FlightFooter
              view={view}
              fr={fr}
              lang={lang}
              assist={assist}
              distance={distance}
              onHint={toggleHint}
              onSkip={skip}
            />
          ) : (
            <footer className="flight-start">
              <div>
                <h2 className="tvrs-title">
                  {fr ? "Combien de villes en une minute ?" : "How many cities in one minute?"}
                </h2>
                <p>
                  {fr
                    ? `Tourne le globe pour centrer chaque ville à ${RADIUS_KM} km près. La suivante arrive aussitôt.`
                    : `Spin the globe to get within ${RADIUS_KM} km of each city. The next one appears instantly.`}
                </p>
                {challenge.rival != null && (
                  <b>
                    {fr ? "Score à battre" : "Score to beat"} · {challenge.rival}
                  </b>
                )}
              </div>
              <Button
                look="flight"
                variant="primary"
                disabled={!globe || !ready}
                onClick={() => begin(challenge)}
              >
                {fr ? "Démarrer" : "Start"} →
              </Button>
            </footer>
          )}
        </>
      )}
    </section>
  );
}
