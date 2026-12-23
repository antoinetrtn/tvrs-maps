import React from "react";

import { HOME_CONQUEST_KEY } from "./homeModes";
import Card from "./ui/Card";
import { BarAction, MenuBar } from "./ui/Navigation";
import NavigationIcon from "./ui/NavigationIcon";

// Keep the mode's actions in one place. Only the current mode is mounted.
export default function ModeCard({
  modeItem,
  lang,
  t,
  onStartGame,
  onOpenConquest,
  onOpenConquestRules,
  onOpenTraining,
  children,
}) {
  const { key } = modeItem;
  const isConquest = key === HOME_CONQUEST_KEY;
  const title = lang === "fr" ? modeItem.titleFr : modeItem.titleEn;
  return (
    <Card look="mode-deck" className="is-top-card" data-mode={key}>
      {children}
      <MenuBar
        illustrated
        className="card-actions"
        aria-label={title.replaceAll("\n", " ")}
        aria-describedby={`card-desc-${key}`}
      >
        <BarAction
          look="cta"
          className="tvrs-inverse"
          icon={<NavigationIcon name="play" />}
          onClick={() => (isConquest ? onOpenConquest?.() : onStartGame(key))}
        >
          {t("play")}
        </BarAction>
        {!isConquest && (
          <BarAction
            look={["tile", "tile-train"]}
            icon={<NavigationIcon name="train" />}
            aria-label={t("training_card_label")}
            onClick={() => onOpenTraining?.(key)}
          >
            {t("card_train_short")}
          </BarAction>
        )}
        {isConquest ? (
          <BarAction
            look={["tile", "tile-rules"]}
            icon={<NavigationIcon name="rules" />}
            aria-label={t("mode_rules")}
            onClick={onOpenConquestRules}
          >
            {t("card_rules_short")}
          </BarAction>
        ) : (
          <BarAction
            look="tile"
            icon={<NavigationIcon name="learn" />}
            aria-label={t("mode_learn")}
            onClick={() => onStartGame("learn", key)}
          >
            {t("card_learn_short")}
          </BarAction>
        )}
      </MenuBar>
      <p className="sr-only" id={`card-desc-${key}`}>
        {lang === "fr" ? modeItem.descFr : modeItem.descEn}
      </p>
    </Card>
  );
}
