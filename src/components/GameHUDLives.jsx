import "./GameHUDLives.css";

import React, { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { FEEDBACK_TIMING, HARDCORE_LIVES } from "../config/gameConstants";
import { PixelHeart } from "./PixelHeart";
import Card from "./ui/Card";

// A portal keeps the card in visual viewport coordinates during camera moves,
// even when the globe and header form their own stacking contexts.
function LifeImpact({ target, viewport, label, duration }) {
  const frame = useRef(null);
  const { top = 0, left = 0, width, height } = viewport;
  useLayoutEffect(() => {
    const node = frame.current;
    const heart = target.current;
    const aim = () => {
      const box = heart.getBoundingClientRect();
      node.style.setProperty("--catch-x", `${box.left + box.width / 2 - left - width / 2}px`);
      node.style.setProperty("--catch-y", `${box.top + box.height / 2 - top - height / 2}px`);
    };
    aim();
    if (typeof ResizeObserver === "undefined") return;
    const resize = new ResizeObserver(aim);
    resize.observe(heart);
    return () => resize.disconnect();
  }, [target, top, left, width, height]);

  return createPortal(
    <div
      className="life-impact"
      ref={frame}
      style={{ top, left, width, height, "--impact-time": duration }}
    >
      <Card look="penalty" role="status">
        <span className="penalty-turn">
          <span className="penalty-back" aria-hidden="true" />
          <span className="penalty-front">
            <PixelHeart width={36} height={36} />
            <span className="sr-only">{label} </span>−1
          </span>
        </span>
      </Card>
    </div>,
    document.body
  );
}

export default function HudHearts({ lives, viewport, label }) {
  const previous = useRef(lives);
  const target = useRef(null);
  const [lostFrom, setLostFrom] = useState(null);
  // On the last life the end screen takes over after the existing error flash.
  const ms = lives === 0 ? FEEDBACK_TIMING.flashMs : 1350;
  useLayoutEffect(() => {
    const from = previous.current;
    previous.current = lives;
    if (lives >= from) {
      setLostFrom(null);
      return;
    }
    setLostFrom(from);
    const timer = setTimeout(() => setLostFrom(null), ms);
    return () => clearTimeout(timer);
  }, [lives, ms]);

  const losing = lostFrom !== null;
  const duration = `${ms}ms`;
  return (
    <>
      <span
        className="hud-hearts"
        title={label}
        role="img"
        aria-label={`${label}: ${lives}/${HARDCORE_LIVES}`}
        data-impact={losing || undefined}
        style={{ "--impact-time": duration }}
        key={lives}
      >
        <span className="life-target" ref={target}>
          <PixelHeart width={18} height={18} />
        </span>
        <span className="life-count" data-from={lostFrom}>
          {lives}
        </span>
      </span>
      {losing && (
        <LifeImpact
          key={`penalty-${lives}`}
          target={target}
          viewport={viewport}
          label={label}
          duration={duration}
        />
      )}
    </>
  );
}
