// The same itinerary is replayable on any device. Keep this table ordered.
const places = [
  ["Dakar", "Sénégal", 14.72, -17.47, "Dakar", "Senegal"],
  ["Lisbonne", "Portugal", 38.72, -9.14, "Lisbon"],
  ["Tunis", "Tunisie", 36.81, 10.18, "Tunis", "Tunisia"],
  ["Paris", "France", 48.86, 2.35],
  ["Nairobi", "Kenya", -1.29, 36.82],
  ["Le Caire", "Égypte", 30.04, 31.24, "Cairo", "Egypt"],
  ["Tokyo", "Japon", 35.68, 139.69, "Tokyo", "Japan"],
  ["Sydney", "Australie", -33.87, 151.21, "Sydney", "Australia"],
  ["Mumbai", "Inde", 19.08, 72.88, "Mumbai", "India"],
  ["Séoul", "Corée du Sud", 37.57, 126.98, "Seoul", "South Korea"],
  ["Bangkok", "Thaïlande", 13.76, 100.5, "Bangkok", "Thailand"],
  ["Pékin", "Chine", 39.9, 116.41, "Beijing", "China"],
  ["Lima", "Pérou", -12.05, -77.04, "Lima", "Peru"],
  ["Bogotá", "Colombie", 4.71, -74.07, "Bogotá", "Colombia"],
  ["Montréal", "Canada", 45.5, -73.57, "Montreal"],
  ["La Havane", "Cuba", 23.11, -82.37, "Havana"],
  ["Mexico", "Mexique", 19.43, -99.13, "Mexico City", "Mexico"],
  ["New York", "États-Unis", 40.71, -74.01, "New York", "United States"],
  ["Buenos Aires", "Argentine", -34.6, -58.38, "Buenos Aires", "Argentina"],
  ["Rio de Janeiro", "Brésil", -22.91, -43.17, "Rio de Janeiro", "Brazil"],
  ["Le Cap", "Afrique du Sud", -33.93, 18.42, "Cape Town", "South Africa"],
  ["Istanbul", "Turquie", 41.01, 28.98, "Istanbul", "Turkey"],
  ["Perth", "Australie", -31.95, 115.86, "Perth", "Australia"],
  ["Reykjavík", "Islande", 64.15, -21.94, "Reykjavík", "Iceland"],
  ["Anchorage", "États-Unis", 61.22, -149.9, "Anchorage", "United States"],
  ["Honolulu", "États-Unis", 21.31, -157.86, "Honolulu", "United States"],
  ["Auckland", "Nouvelle-Zélande", -36.85, 174.76, "Auckland", "New Zealand"],
  ["Manille", "Philippines", 14.6, 120.98, "Manila"],
  ["Rome", "Italie", 41.9, 12.5, "Rome", "Italy"],
  ["Londres", "Royaume-Uni", 51.51, -0.13, "London", "United Kingdom"],
  ["San Francisco", "États-Unis", 37.77, -122.42, "San Francisco", "United States"],
  ["Stockholm", "Suède", 59.33, 18.07, "Stockholm", "Sweden"],
].map(([city, country, lat, lng, enCity = city, enCountry = country]) => ({
  lat,
  lng,
  fr: [city, country],
  en: [enCity, enCountry],
}));

export const START = { lat: 12, lng: 10 };
export const RADIUS_KM = 350;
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

// Direction to drag the globe, including the short way across the date line.
export function direction(pose, city) {
  return Math.atan2(city.lat - pose.lat, -wrap(city.lng - pose.lng));
}

function itinerary(seed) {
  let state = seed;
  const pick = (arr) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return arr[Math.floor((state / 4294967296) * arr.length)];
  };
  // The first city is close to the initial meridian. No long first crossing.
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

export function createRun(seed, now) {
  const route = itinerary(seed);
  const hits = [];
  let pose = START,
    passed = 0,
    index = 0;
  const deadline = now + DURATION_MS;
  const snapshot = (time) => ({
    pose,
    hits: [...hits],
    passed,
    target: route[index],
    timeLeft: Math.max(0, Math.ceil((deadline - time) / 1000)),
    done: time >= deadline || index === route.length,
  });
  return {
    snapshot,
    skip(time) {
      if (time >= deadline || index >= route.length) return;
      passed++;
      index++;
    },
    move(dx, dy, time) {
      if (time >= deadline || index >= route.length) return;
      const target = route[index];
      pose = swipe(pose, dx, dy, target);
      if (pose === target) {
        hits.push(target);
        index++;
      }
    },
  };
}

// Subdivide fast swipes so even a coalesced pointer event can hit the target.
function swipe(origin, dx, dy, target) {
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 1.5));
  let pose = origin;
  for (let i = 1; i <= steps; i++) {
    pose = steer(origin, (dx * i) / steps, (dy * i) / steps);
    if (distanceKm(pose, target) <= RADIUS_KM) return target;
  }
  return pose;
}
