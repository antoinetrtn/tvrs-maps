import { createContext } from "react";

import { targets } from "./solo";

export const RoundContext = createContext(null);
export function bestStamps(games) {
  return targets([], 0).map((badge, i) => ({
    ...badge,
    count: Math.max(0, ...games.map((g) => g.badges[i].count)),
  }));
}
export function modeList(modes, lang, multi) {
  const fr = lang === "fr";
  const labels = {
    solo: fr ? "Jouer en solo" : "Play solo",
    conquest: fr ? "Jouer à plusieurs" : "Play multiplayer",
    flight: fr ? "Décoller" : "Take off",
    departments: fr ? "Jouer en France" : "Play France",
    us_states: fr ? "Jouer aux USA" : "Play USA",
    rivers_mountains: fr ? "Jouer avec le relief" : "Play terrain",
    learn: fr ? "Explorer le globe" : "Explore the globe",
  };
  return modes
    .filter((m) => multi || m.key !== "conquest")
    .map((m) => ({
      ...m,
      caption:
        m.key === "rivers_mountains" ? (fr ? "Relief" : "Terrain") : fr ? m.titleFr : m.titleEn,
      playLabel: labels[m.key],
    }));
}
