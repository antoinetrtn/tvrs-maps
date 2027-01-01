export const modes = [
  [
    "solo",
    "Solo",
    "countries",
    "Nomme · Complète · Maîtrise",
    "Name · Complete · Master",
    "15 min",
  ],
  [
    "conquest",
    "Multi",
    "conquest",
    "Marque le plus de points · 2 à 10 joueurs",
    "Score the most points · 2–10 players",
    "10 min",
  ],
  [
    "flight",
    "Vol",
    "flight",
    "Vise un maximum de villes",
    "Aim for as many cities as possible",
    "60 s",
  ],
  ["departments", "France", "departments", "Retrouve les départements", "Find the departments"],
  ["us_states", "USA", "us_states", "Retrouve les 50 États", "Find all 50 states"],
  [
    "rivers_mountains",
    "Relief & Rivers",
    "rivers_mountains",
    "Repère les sommets et les fleuves",
    "Find the peaks and rivers",
  ],
  ["learn", "Learn", "learn", "Explore librement le globe", "Explore the globe", "∞"],
].map(([key, titleFr, figure, descFr, descEn, meta]) => ({
  key,
  titleFr,
  titleEn: key === "flight" ? "Flight" : titleFr,
  figure,
  descFr,
  descEn,
  meta,
}));

export const geo = (key) => (["solo", "conquest", "learn"].includes(key) ? "countries" : key);
