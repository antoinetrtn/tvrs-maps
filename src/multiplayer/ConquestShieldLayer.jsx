import "./ConquestShieldLayer.css";

import { Shield } from "pixelarticons/react";
import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";

import { countryDataMap } from "../data/gameData";
import { isBeyondHorizon } from "./conquestCursorView";
import { formatShieldSeconds, getPaletteEntry, shieldCountdowns } from "./conquestLogic";

const GLOBE_RADIUS = 100;
const DEG = Math.PI / 180;
const MAX_BADGES = 12;
const DOM_UPDATE_INTERVAL_MS = 250; // DOM update rate ~4 Hz

const _v = new THREE.Vector3();
const _cam = [0, 0, 0];
const _dir = [0, 0, 0];

/**
 * Pure badge model computation: owner color, formatted text, pips and blink state.
 * Fortify step 1 adds +30 s, step 2 adds +60 s (total base 20 s / 50 s / 110 s).
 */
/* eslint-disable-next-line react-refresh/only-export-components */
export function computeShieldBadge(shield, player) {
  const color = getPaletteEntry(player?.color).hex;
  const ms = Math.max(0, Number(shield.ms) || 0);
  const isBlinking = ms > 0 && ms <= 5000;
  const level = Math.max(0, Math.min(2, Number(shield.level) || 0));
  const text = formatShieldSeconds(ms);

  const maxMs = [20000, 50000, 110000][level] ?? 20000;
  const fraction = Math.min(1, Math.max(0, ms / maxMs));
  const step = Math.min(8, Math.max(0, Math.ceil(fraction * 8)));

  return {
    id: shield.id,
    color,
    mine: Boolean(shield.mine),
    ownerId: shield.ownerId,
    level,
    pips: [level >= 1, level >= 2],
    ms,
    text,
    isBlinking,
    step,
  };
}

/**
 * Projects country centroid onto screen coordinates, culling behind the horizon
 * or outside viewport bounds.
 */
function projectCentroid(data, camera, box, rect) {
  const phi = (90 - data.lat) * DEG;
  const theta = (90 - data.lng) * DEG;
  const sinPhi = Math.sin(phi);
  const x = GLOBE_RADIUS * sinPhi * Math.cos(theta);
  const y = GLOBE_RADIUS * Math.cos(phi);
  const z = GLOBE_RADIUS * sinPhi * Math.sin(theta);

  _dir[0] = x / GLOBE_RADIUS;
  _dir[1] = y / GLOBE_RADIUS;
  _dir[2] = z / GLOBE_RADIUS;

  if (isBeyondHorizon(_dir, _cam, GLOBE_RADIUS)) return null;

  _v.set(x, y, z).project(camera);
  if (_v.z >= 1) return null;

  const sx = box.left + (_v.x * 0.5 + 0.5) * box.width;
  const sy = box.top + (-_v.y * 0.5 + 0.5) * box.height;

  if (sx < -40 || sx > rect.width + 40 || sy < -40 || sy > rect.height + 40) return null;

  return { sx: Math.round(sx), sy: Math.round(sy) };
}

// Use the very same projection and viewport as the opponent cursor. Never
// read layout here or ask React to reconcile the HUD during a camera pan.
function projectMarkers(layer, camera, box, rect) {
  if (!layer) return;
  camera.position.toArray(_cam);
  for (const node of layer.children) {
    const data = countryDataMap[node.dataset.country];
    const pos = data && projectCentroid(data, camera, box, rect);
    if (!pos) {
      if (!node.hidden) node.hidden = true;
      continue;
    }
    if (node.hidden) node.hidden = false;
    const transform = `translate3d(${pos.sx}px, ${pos.sy}px, 0) translate(-50%, -50%)`;
    if (node.style.transform !== transform) node.style.transform = transform;
  }
}

function sameBadges(a, b) {
  return (
    a.length === b.length &&
    a.every((prev, i) => {
      const next = b[i];
      return (
        prev.id === next.id &&
        prev.text === next.text &&
        prev.color === next.color &&
        prev.mine === next.mine &&
        prev.level === next.level &&
        prev.step === next.step &&
        prev.isBlinking === next.isBlinking
      );
    })
  );
}

// Score changes get one short burst in the player's ink, including steals.
// Ignore the initial event history and cap simultaneous bursts.
function useCaptures(live, events, players) {
  const previous = useRef(null);
  const [bursts, setBursts] = useState([]);
  useEffect(() => {
    if (!live) {
      previous.current = null;
      setBursts([]);
      return;
    }
    if (!events) return;
    const seen = previous.current;
    previous.current = new Set(events.map((e) => e.id));
    if (!seen) return;
    const added = events
      .filter((e) => !seen.has(e.id) && (e.kind === "capture" || e.kind === "steal"))
      .map((e) => ({
        id: e.id,
        country: e.country_id,
        steal: e.kind === "steal",
        color: getPaletteEntry(players?.find((p) => p.user_id === e.actor_id)?.color).hex,
      }));
    if (added.length) setBursts((prev) => [...prev, ...added].slice(-3));
  }, [live, events, players]);
  useEffect(() => {
    if (!bursts.length) return;
    const timeout = setTimeout(() => setBursts([]), 1100);
    return () => clearTimeout(timeout);
  }, [bursts]);
  return bursts;
}

const ConquestShieldLayer = ({ conquest, shieldFrameRef }) => {
  const live = conquest?.match?.status === "live";
  const [badges, setBadges] = useState([]);
  const layer = useRef(null);
  const bursts = useCaptures(live, conquest?.events, conquest?.players);
  const { claims, players, userId, clockOffset } = conquest ?? {};
  useEffect(() => {
    if (!live || !shieldFrameRef) return;
    shieldFrameRef.current = (camera, box, rect) =>
      projectMarkers(layer.current, camera, box, rect);
    return () => {
      shieldFrameRef.current = null;
    };
  }, [live, shieldFrameRef]);
  useEffect(() => {
    if (!live) {
      setBadges([]);
      return;
    }
    const update = () => {
      const next = shieldCountdowns(claims, userId, Date.now(), clockOffset || 0)
        .slice(0, MAX_BADGES)
        .map((shield) =>
          computeShieldBadge(
            shield,
            players?.find((p) => p.user_id === shield.ownerId)
          )
        );
      setBadges((prev) => (sameBadges(prev, next) ? prev : next));
    };
    update();
    const timer = setInterval(update, DOM_UPDATE_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [live, claims, players, userId, clockOffset]);

  if (!live || (!badges.length && !bursts.length)) return null;

  return (
    <div className="cq-shields" ref={layer} aria-hidden="true">
      {bursts.map((hit) => (
        <div
          className="cq-impact"
          key={`impact-${hit.id}`}
          data-country={hit.country}
          style={{ color: hit.color }}
        >
          <svg width="96" height="96" viewBox="-48 -48 96 96" fill="none" stroke="currentColor">
            <circle r="30" strokeWidth="2" />
            {hit.steal && <circle r="24" strokeDasharray="3 3" strokeWidth="2" />}
            <path
              d="M-46 0h12m68 0h12M0 -46v12m0 68v12M-32 -32l7 7m50 50 7 7M-32 32l7-7m50-50 7-7"
              strokeWidth="4"
            />
          </svg>
        </div>
      ))}
      {badges.map((badge) => (
        <div
          key={badge.id}
          className={`cq-shield-badge${badge.isBlinking ? " is-blinking" : ""}${badge.mine ? " is-mine" : " is-enemy"}`}
          style={{
            "--shield-color": badge.color,
            "--shield-step": badge.step,
          }}
          data-step={badge.step}
          data-country={badge.id}
        >
          <div className="cq-shield-badge__content">
            <Shield className="cq-shield-badge__icon" />
            <span className="cq-shield-badge__text">{badge.text}</span>
            <div className="cq-shield-badge__pips">
              <span className={`cq-shield-badge__pip${badge.pips[0] ? " is-filled" : ""}`} />
              <span className={`cq-shield-badge__pip${badge.pips[1] ? " is-filled" : ""}`} />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

export default ConquestShieldLayer;
