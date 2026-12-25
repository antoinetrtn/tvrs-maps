export const newSeed = () => Math.floor(Math.random() * 4294967296);
export function readFlightLink(search = globalThis.location?.search) {
  const query = new URLSearchParams(search);
  if (query.get("vol") !== "60" || query.has("conquest") || query.has("conquestPreview"))
    return null;
  const seed = query.get("route");
  const score = query.get("score");
  return {
    seed: /^\d{1,10}$/.test(seed) && Number(seed) <= 4294967295 ? Number(seed) : newSeed(),
    rival: /^\d{1,2}$/.test(score) && Number(score) <= 32 ? Number(score) : null,
  };
}
export function flightUrl(seed, score) {
  const url = new URL("/", globalThis.location.origin);
  url.search = new URLSearchParams({ vol: "60", route: String(seed), score: String(score) });
  return url.href;
}
