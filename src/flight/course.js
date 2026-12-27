import { countryDataMap } from "../data/gameData";

// Keep the order stable so previously shared itineraries stay replayable.
const places = [
  ["Dakar", 14.72, -17.47],
  ["Lisbonne", 38.72, -9.14, "Lisbon"],
  ["Tunis", 36.81, 10.18],
  ["Paris", 48.86, 2.35],
  ["Nairobi", -1.29, 36.82],
  ["Le Caire", 30.04, 31.24, "Cairo"],
  ["Tokyo", 35.68, 139.69],
  ["Sydney", -33.87, 151.21],
  ["Mumbai", 19.08, 72.88],
  ["Séoul", 37.57, 126.98, "Seoul"],
  ["Bangkok", 13.76, 100.5],
  ["Pékin", 39.9, 116.41, "Beijing"],
  ["Lima", -12.05, -77.04],
  ["Bogotá", 4.71, -74.07],
  ["Montréal", 45.5, -73.57, "Montreal"],
  ["La Havane", 23.11, -82.37, "Havana"],
  ["Mexico", 19.43, -99.13, "Mexico City"],
  ["New York", 40.71, -74.01],
  ["Buenos Aires", -34.6, -58.38],
  ["Rio de Janeiro", -22.91, -43.17],
  ["Le Cap", -33.93, 18.42, "Cape Town"],
  ["Istanbul", 41.01, 28.98],
  ["Perth", -31.95, 115.86],
  ["Reykjavík", 64.15, -21.94],
  ["Anchorage", 61.22, -149.9],
  ["Honolulu", 21.31, -157.86],
  ["Auckland", -36.85, 174.76],
  ["Manille", 14.6, 120.98, "Manila"],
  ["Rome", 41.9, 12.5],
  ["Londres", 51.51, -0.13, "London"],
  ["San Francisco", 37.77, -122.42],
  ["Stockholm", 59.33, 18.07],
].map(([fr, lat, lng, en = fr]) => ({ lat, lng, fr, en }));

export const START = { lat: 12, lng: 10 };
export const RADIUS_KM = 350;
export const HOLD_MS = 800;
const DURATION_MS = 60_000;
const rad = Math.PI / 180;
const wrap = (v) => ((((v + 180) % 360) + 360) % 360) - 180;

export function distanceKm(a, b) {
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)));
}

function steer(pose, dx, dy) {
  return { lat: Math.min(85, Math.max(-85, pose.lat + dy)), lng: wrap(pose.lng - dx) };
}

function itinerary(seed) {
  let state = seed;
  const pick = (arr) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return arr[Math.floor((state / 4294967296) * arr.length)];
  };
  // Keep the original first-city draw for shared routes.
  const route = [pick(places.slice(0, 6))];
  const remaining = new Set(places);
  remaining.delete(route[0]);
  while (remaining.size) {
    const choices = [...remaining];
    const near = choices.filter((p) => distanceKm(route.at(-1), p) < 10500);
    const next = pick(near.length ? near : choices);
    remaining.delete(next);
    route.push(next);
  }
  return route;
}

// Use a separate draw so shared routes keep their cities in the same order.
// Start on land a short flight away, never inside the first scoring circle.
function departure(seed, target) {
  const nearby = Object.values(countryDataMap).filter((country) => {
    const km = distanceKm(country, target);
    return km >= 1800 && km <= 5000;
  });
  const index = (Math.imul(seed, 2654435761) >>> 0) % nearby.length;
  const { lat, lng } = nearby[index];
  return { lat, lng };
}

export function createRun(seed, now, approachMs = 0) {
  const route = itinerary(seed);
  const hits = [];
  let pose = departure(seed, route[0]),
    passed = 0,
    index = 0;
  let startsAt = now + approachMs;
  function displayPose(time) {
    if (time >= startsAt || !approachMs) return pose;
    const t = Math.max(0, (time - now) / approachMs);
    const ease = t * t * (3 - 2 * t);
    return steer(START, wrap(START.lng - pose.lng) * ease, (pose.lat - START.lat) * ease);
  }
  const takeControl = (time) => {
    if (time >= startsAt) return;
    pose = displayPose(time);
    startsAt = time;
  };
  const deadline = () => startsAt + DURATION_MS;
  let anchor = null;
  let since = 0;
  let missed = false;
  let justHit = false;
  const secondsLeft = (time) =>
    Math.max(0, Math.ceil((deadline() - Math.max(time, startsAt)) / 1000));
  const done = (time) => time >= deadline() || index === route.length;
  const cancel = () => {
    anchor = null;
    missed = false;
    justHit = false;
  };
  return {
    get pose() {
      return pose;
    },
    displayPose,
    secondsLeft,
    snapshot(time) {
      return {
        pose,
        hits: [...hits],
        passed,
        missed,
        justHit,
        target: route[index],
        timeLeft: secondsLeft(time),
        done: done(time),
      };
    },
    cancel,
    skip(time) {
      if (done(time)) return;
      takeControl(time);
      cancel();
      passed++;
      index++;
    },
    move(dx, dy, time) {
      if (done(time) || (!dx && !dy)) return;
      takeControl(time);
      pose = steer(pose, dx, dy);
      // Allow finger jitter, but measure accumulated drift from one fixed point.
      if (anchor && distanceKm(pose, anchor) < 32) return;
      missed = false;
      justHit = false;
      anchor = pose;
      since = time;
    },
    // The reticle behaves identically everywhere. Test only a settled aim,
    // never the path swept between pointer events.
    progress(time) {
      return anchor ? Math.min(1, Math.max(0, time - since) / HOLD_MS) : 0;
    },
    settle(time) {
      if (!anchor || time < since + HOLD_MS || since + HOLD_MS >= deadline()) return false;
      const target = route[index];
      anchor = null;
      missed = distanceKm(pose, target) > RADIUS_KM;
      justHit = !missed;
      if (justHit) {
        hits.push(target);
        index++;
      }
      return true;
    },
  };
}
