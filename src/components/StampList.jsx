import "./StampList.css";

import { Coins, Compass, Crown, Earth, Flag, Trophy } from "pixelarticons/react";
import React from "react";

const stamps = {
  "Premier drapeau": [Flag, "First flag", "Recognize a flag"],
  Explorateur: [Compass, "Explorer", "Name ten countries"],
  "Grand tour": [Earth, "Grand tour", "Explore five world regions"],
  "Sans faute": [Crown, "Perfect score", "Master one country"],
  Collectionneur: [Trophy, "Collector", "Master five countries"],
  Centenaire: [Coins, "Centenary", "Earn one hundred points"],
};

export default function StampList({ badges, lang = "fr" }) {
  return badges.map(({ label, description, count, goal }) => {
    const [Stamp, title, caption] = stamps[label] ?? [Trophy];
    const earned = count >= goal;
    return (
      <div className="maps-stamp" data-earned={earned} key={label}>
        <span>
          <Stamp width={24} height={24} aria-hidden="true" />
        </span>
        <div>
          {lang === "en" && title ? title : label}
          <small>{lang === "en" && caption ? caption : description}</small>
        </div>
        <small>{earned ? "✓" : `${count}/${goal}`}</small>
      </div>
    );
  });
}
