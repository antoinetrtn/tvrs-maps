import React from "react";

import { HOME_CONQUEST_KEY } from "./homeModes";
import Card from "./ui/Card";
import { BarAction } from "./ui/Navigation";
import NavigationIcon from "./ui/NavigationIcon";

// Keep the mode's actions in one place. Only the current mode is mounted.
export default function ModeCard({ modeItem, lang, t, onStartGame, onOpenConquest, children }) {
  const { key } = modeItem;
  const isConquest = key === HOME_CONQUEST_KEY;
  const title = lang === "fr" ? modeItem.titleFr : modeItem.titleEn;
  return (
    <Card
      as="nav"
      look="mode-deck"
      className="is-top-card tvrs-launch card-actions"
      data-mode={key}
      aria-label={title.replaceAll("\n", " ")}
      aria-describedby={`card-desc-${key}`}
    >
      {children}
      <BarAction
        look="cta"
        className="tvrs-inverse tvrs-title"
        icon={modeItem.playLabel ? undefined : <NavigationIcon name="play" />}
        onClick={() => (isConquest ? onOpenConquest?.() : onStartGame(key))}
      >
        {modeItem.playLabel ? (
          <>
            <span key={key}>{modeItem.playLabel}</span>{" "}
            <svg aria-hidden="true" viewBox="0 0 20 20">
              <path d="M2 18L18 2M3 2H18V17" />
            </svg>
          </>
        ) : (
          t("play")
        )}
      </BarAction>
      <p className="mode-description sr-only" id={`card-desc-${key}`}>
        {lang === "fr" ? modeItem.descFr : modeItem.descEn}
      </p>
    </Card>
  );
}
