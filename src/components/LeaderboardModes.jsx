import { Earth, Globe, Hash, MapPin, TreePine } from "pixelarticons/react";
import React from "react";

import { PLAY_MODES } from "../config/gameConfig";
import TabBar from "./ui/TabBar";

const MODE_ICONS = {
  countries: <Globe width={16} height={16} aria-hidden="true" />,
  capitals: <MapPin width={16} height={16} aria-hidden="true" />,
  departments: <Hash width={14} height={14} aria-hidden="true" />,
  us_states: <Earth width={16} height={16} aria-hidden="true" />,
  rivers_mountains: <TreePine width={16} height={16} aria-hidden="true" />,
};

// The two legacy country modes use separate series. Solo still ranks the
// number of countries found, never the bonus points in the round summary.
const RANKING_MODES = [...PLAY_MODES.filter((key) => key !== "capitals"), "capitals"];
const rankingLabels = {
  countries: { fr: "Solo", en: "Solo" },
  departments: { fr: "France", en: "France" },
  us_states: { fr: "USA", en: "USA" },
  rivers_mountains: { fr: "Relief", en: "Terrain" },
  capitals: { fr: "Capitales", en: "Capitals" },
};

const rankingNotes = {
  countries: { fr: "(pays)", en: "(countries)" },
  capitals: { fr: "(archives)", en: "(archive)" },
};

function modeLabel(key, lang, fallback) {
  const title = rankingLabels[key]?.[lang] ?? fallback;
  const note = rankingNotes[key]?.[lang];
  return note ? (
    <>
      {title} <span className="ranking-note">{note}</span>
    </>
  ) : (
    title
  );
}

export default function LeaderboardModes({ t, lang, embedded, value, onChange }) {
  return (
    <TabBar
      level={2}
      label={t("game_modes") || "Modes"}
      options={(embedded ? RANKING_MODES : PLAY_MODES).map((mKey) => {
        const full = t(`mode_${mKey}`);
        const shortKey = `mode_${mKey}_short`;
        const translatedShort = t(shortKey);
        const short = translatedShort && translatedShort !== shortKey ? translatedShort : full;
        return {
          value: mKey,
          label: embedded ? modeLabel(mKey, lang, short) : short,
          title: full,
          icon: MODE_ICONS[mKey],
        };
      })}
      value={value}
      onChange={onChange}
    />
  );
}
