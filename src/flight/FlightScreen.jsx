import "./FlightScreen.css";

import React, {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import ReplayButton from "../components/ReplayButton";
import Button from "../components/ui/Button";
import IconButton from "../components/ui/IconButton";
import MapsDock from "../components/ui/MapsDock";
import { MapsBack, MatchClock, Navbar } from "../components/ui/Navigation";
import NavigationIcon from "../components/ui/NavigationIcon";
import TextField from "../components/ui/TextField";
import { CAMERA_MS, cameraDuration } from "../globe/hooks/cameraTiming";
import { printSky } from "../globe/render/printSky";
import useDesktopDock from "../hooks/useDesktopDock";
import { prefersReducedMotion } from "../hooks/usePrefersReducedMotion";
import { triggerSelectionHaptic } from "../utils/haptics";
import { createBlueGlobe } from "./blueGlobe";
import { createRun, HOLD_MS, RADIUS_KM, START } from "./course";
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
    <div className="flight-result tvrs-panel">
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
          {result.hits.map((city) => city[fr ? "fr" : "en"]).join(" → ")}
        </p>
      )}
      <div className="flight-actions">
        <ReplayButton label={fr ? "Rejouer" : "Replay"} fr={fr} onClick={onReplay} />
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

function Sight({ ring, count }) {
  return (
    <div className="flight-sight" aria-hidden="true">
      <svg viewBox="-54 -54 108 108" fill="none" stroke="currentColor">
        <circle r="27" stroke="var(--flight-paper)" strokeWidth="5" />
        <circle r="27" strokeWidth="1.5" strokeDasharray="2 4" />
        <circle
          ref={ring}
          r="27"
          strokeWidth="4"
          pathLength="1"
          strokeDasharray="1"
          strokeDashoffset="1"
          transform="rotate(-90)"
        />
        <path d="M-19 0h14m10 0h14M0 -19v14M0 5v14" strokeWidth="6" stroke="var(--flight-paper)" />
        <path d="M-19 0h14m10 0h14M0 -19v14M0 5v14" strokeWidth="3" />
        {count > 0 && <circle key={count} className="flight-hit" r="22" strokeWidth="3" />}
      </svg>
    </div>
  );
}

function FlightFooter({ view, lang, onSkip, pause, dock }) {
  const fr = lang === "fr";
  const last = view.justHit && view.hits.at(-1);
  const instruction = fr ? `Garde la mire fixe ${pause}` : `Hold steady for ${pause}`;
  return (
    <footer className="flight-footer tvrs-bar tvrs-footer">
      <div className="flight-clock" style={{ "--time": view.timeLeft / 60 }} />
      <MatchClock role="timer" urgent={view.timeLeft <= 10}>
        {view.timeLeft} s
      </MatchClock>
      <div className="flight-readout" role="status">
        {view.missed ? (fr ? "Hors cible" : "Off target") : last ? `✓ ${last[lang]}` : instruction}
      </div>
      {!dock && (
        <Button look="flight" variant="ghost" onClick={onSkip}>
          {fr ? "Passer" : "Skip"} <NavigationIcon name="next" />
        </Button>
      )}
    </footer>
  );
}

// One static print per viewport, independent of the globe's animation loop.
const NightSky = React.memo(function NightSky({ width, height }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    printSky(ref.current);
  }, [width, height]);
  return (
    <canvas className="flight-sky" ref={ref} width={width} height={height} aria-hidden="true" />
  );
});

function useFlightGlobe(run, active, sync) {
  const canvas = useRef(null);
  const ring = useRef(null);
  const renderer = useRef(null);
  useLayoutEffect(() => {
    const globe = createBlueGlobe(canvas.current);
    renderer.current = globe;
    const resize = () => {
      globe.resize();
      globe.draw(run.current?.displayPose(performance.now()) ?? START);
    };
    resize();
    // A shared Vol link skips the 3D globe that normally dismisses the cover.
    const cover = document.querySelector(".globe-start");
    if (cover) cover.dataset.ready = "true";
    const observer = new ResizeObserver(resize);
    observer.observe(canvas.current);
    return () => observer.disconnect();
  }, [run]);

  useEffect(() => {
    if (!active) return;
    let lastPose, lastProgress, lastSecond, frame;
    const paint = () => {
      const current = run.current;
      if (!current) return;
      const now = performance.now();
      const pose = current.displayPose(now);
      if (pose !== lastPose) {
        renderer.current.draw(pose);
        lastPose = pose;
      }
      const second = current.secondsLeft(now);
      if (current.settle(now) || second !== lastSecond) {
        sync(now);
        lastSecond = second;
      }
      const progress = current.progress(now);
      if (ring.current && lastProgress !== progress) {
        ring.current.style.strokeDashoffset = String(1 - progress);
        lastProgress = progress;
      }
      if (run.current) frame = requestAnimationFrame(paint);
    };
    const cancel = () => run.current?.cancel();
    frame = requestAnimationFrame(paint);
    document.addEventListener("visibilitychange", cancel);
    window.addEventListener("blur", cancel);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", cancel);
      window.removeEventListener("blur", cancel);
    };
  }, [run, active, sync]);
  return { canvas, ring };
}

function useSteering({ run, active, canvas, onExit, move }) {
  const control = useRef(null);
  const pointer = useRef(null);
  useLayoutEffect(() => {
    pointer.current = null;
    if (active) control.current?.focus({ preventScroll: true });
  }, [active]);
  const onDown = (e) => {
    if (!active || !e.isPrimary || e.button !== 0) return;
    e.currentTarget.focus({ preventScroll: true });
    e.currentTarget.setPointerCapture(e.pointerId);
    pointer.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      scale: 145 / Math.max(1, canvas.current.clientWidth),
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
    if (document.querySelector(".tvrs-apps")?.getClientRects().length) return;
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
  return {
    ref: control,
    tabIndex: active ? 0 : -1,
    onPointerDown: onDown,
    onPointerMove: onMove,
    onPointerCancel: () => run.current?.cancel(),
    onLostPointerCapture: (e) => {
      if (pointer.current?.id === e.pointerId) pointer.current = null;
    },
  };
}

export default function FlightScreen({ initial, lang, onExit, viewport }) {
  const fr = lang === "fr";
  const dock = useDesktopDock();
  const [challenge, setChallenge] = useState(initial);
  const [view, setView] = useState(null);
  const run = useRef(null);
  const active = Boolean(view && !view.done);
  const title = fr ? "À vol d’oiseau" : "As the crow flies";
  const count = view?.hits.length ?? 0;
  const pause = `${(HOLD_MS / 1000).toLocaleString(fr ? "fr-FR" : "en-US")}\u00a0s`;
  const sync = useCallback((now) => {
    if (!run.current) return;
    const snapshot = run.current.snapshot(now);
    if (snapshot.done) {
      run.current = null;
      setView({ ...snapshot, before: bestScore(), best: saveBest(snapshot.hits.length) });
      return;
    }
    setView(snapshot);
  }, []);
  useEffect(() => {
    if (count > 0) triggerSelectionHaptic();
  }, [count]);

  const { canvas, ring } = useFlightGlobe(run, active, sync);
  const begin = (next) => {
    const now = performance.now();
    setChallenge(next);
    run.current = createRun(
      next.seed,
      now,
      cameraDuration(CAMERA_MS.gameStart, prefersReducedMotion())
    );
    sync(now);
  };
  const move = (dx, dy) => {
    const now = performance.now();
    run.current?.move(dx, dy, now);
    if (view?.missed || view?.justHit) sync(now);
  };
  const steering = useSteering({ run, active, canvas, onExit, move });
  const skip = () => {
    const now = performance.now();
    steering.ref.current?.focus({ preventScroll: true });
    run.current?.skip(now);
    sync(now);
  };
  const back = (
    <MapsBack dock={dock} label={fr ? "Retour à Maps" : "Back to Maps"} onClick={onExit} />
  );
  return (
    <section className="flight-screen" aria-label={title}>
      {dock && (
        <MapsDock
          className="maps-game-dock"
          aria-label={title}
          immersive={fr ? "Mode immersif" : "Immersive mode"}
        >
          {back}
          {active && (
            <IconButton
              variant="ghost"
              className="tvrs-dock-item"
              label={fr ? "Passer" : "Skip"}
              data-tip={fr ? "Passer" : "Skip"}
              title={null}
              onClick={skip}
            >
              <NavigationIcon name="forward" />
            </IconButton>
          )}
        </MapsDock>
      )}
      <Navbar className="flight-heading">
        {!dock && back}
        <h1 className="match-target tvrs-title" aria-live="polite">
          {active ? view.target[lang] : title}
        </h1>
        <div className="flight-points">
          {active ? (
            <>
              <b>{count}</b>{" "}
              {fr ? (count <= 1 ? "ville" : "villes") : count === 1 ? "city" : "cities"}
            </>
          ) : (
            "60 s"
          )}
        </div>
      </Navbar>
      <div className="flight-stage">
        <canvas className="flight-world" ref={canvas} aria-hidden="true" />
        {viewport && <NightSky width={viewport.width} height={viewport.height} />}
        {active && (
          <div
            className="flight-drag"
            role="application"
            aria-label={
              fr
                ? "Déplace le globe avec les flèches. Maj pour affiner."
                : "Move the globe with the arrow keys. Hold Shift to fine-tune."
            }
            {...steering}
          />
        )}
        {!view?.done && <Sight ring={ring} count={count} />}
        {view?.done && (
          <Result
            result={view}
            fr={fr}
            challenge={challenge}
            onReplay={() => begin(challenge)}
            onNew={() => begin({ seed: newSeed(), rival: null })}
          />
        )}
      </div>
      {active && <FlightFooter view={view} lang={lang} onSkip={skip} pause={pause} dock={dock} />}
      {!view && (
        <footer className="flight-start tvrs-bar tvrs-footer tvrs-launch">
          <div>
            <h2 className="tvrs-title">
              {fr ? "Combien de villes en une minute ?" : "How many cities in one minute?"}
            </h2>
            <p>
              {fr
                ? `Vise à ${RADIUS_KM}\u00a0km près et reste immobile ${pause}.`
                : `Aim within ${RADIUS_KM}\u00a0km and hold steady for ${pause}.`}
            </p>
            {challenge.rival != null && (
              <b>
                {fr ? "Score à battre" : "Score to beat"} · {challenge.rival}
              </b>
            )}
          </div>
          <Button
            look="flight"
            className="tvrs-inverse"
            icon={<NavigationIcon name="play" />}
            variant="primary"
            onClick={() => begin(challenge)}
          >
            {fr ? "Démarrer" : "Start"}
          </Button>
        </footer>
      )}
    </section>
  );
}
