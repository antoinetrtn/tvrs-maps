export const milestones = [
  [1, "Décollage", "Takeoff", "cyan"],
  [3, "Escale", "Stopover", "lime"],
  [5, "Long-courrier", "Long haul", "purple"],
  [8, "Tour du monde", "Around the world", "orange"],
  [12, "Supersonique", "Supersonic", "magenta"],
].map(([count, titleFr, titleEn, color]) => ({
  id: `ch_flight_${count}`,
  category: "scores",
  titleFr,
  titleEn,
  color,
  count,
  descFr: `À vol d’oiseau · Vise ${count} ${count === 1 ? "ville" : "villes"} en 60 secondes.`,
  descEn: `As the crow flies · Hit ${count} ${count === 1 ? "city" : "cities"} in 60 seconds.`,
}));

export function bestScore() {
  try {
    const n = Number(localStorage.getItem("tvrs-flight-best"));
    return Number.isInteger(n) && n >= 0 && n <= 32 ? n : 0;
  } catch {
    return 0;
  }
}

export function saveBest(score) {
  const best = Math.max(bestScore(), score);
  try {
    localStorage.setItem("tvrs-flight-best", String(best));
  } catch {
    /* Private browsing. */
  }
  return best;
}
