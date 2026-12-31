import "./HomeScreenCategoryCarousel.css";

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from "react";

import { useTranslation } from "../config/i18n";
import { departmentsDataMap } from "../data/departmentsData";
import { countryDataMap } from "../data/gameData";
import { riversMountainsDataMap } from "../data/riversMountainsData";
import { usStatesDataMap } from "../data/usStatesData";
import usePrefersReducedMotion from "../hooks/usePrefersReducedMotion";
import { triggerSelectionHaptic } from "../utils/haptics";
import { getGameModesMetadata } from "./homeHeroText";
import ModeCard from "./HomeModeCard";
import { ModeIllustration } from "./ModeIllustration";
import { alignReel } from "./ui/alignReel";
import IconButton from "./ui/IconButton";
import MapsDock from "./ui/MapsDock";
import { MenuBar } from "./ui/Navigation";
import NavigationIcon from "./ui/NavigationIcon";
import Pressable from "./ui/Pressable";
import useCarouselDrag from "./useCarouselDrag";

const DESKTOP_MEDIA = "(min-width: 769px)";
const MODE_SCROLL_DISTANCE = 72;

const DeckArrow = ({ side, onClick, label, disabled, detail }) => (
  <div className={`deck-click-zone ${side}`}>
    <IconButton
      size="sm"
      variant="ghost"
      label={label}
      aria-description={detail}
      look="deck-arrow"
      className="tvrs-arrow"
      data-turn={side === "left" ? -1 : 1}
      disabled={disabled}
      onClick={(e) => {
        if (e.detail > 0) {
          e.currentTarget.blur();
        }
        onClick();
      }}
    >
      <NavigationIcon name={side === "left" ? "previous" : "forward"} />
    </IconButton>
  </div>
);

const titleOf = (item, lang) => (lang === "fr" ? item.titleFr : item.titleEn).replaceAll("\n", " ");

const captions = {
  countries: ["Pays", "Countries"],
  capitals: ["Capitales", "Capitals"],
  departments: ["France", "France"],
  rivers_mountains: ["Reliefs", "Terrain"],
  us_states: ["États-Unis", "US states"],
  flight: ["Vol · 60 s", "Flight · 60 s"],
  conquest: ["Conquête", "Conquest"],
};

function useGameModesList(onOpenConquest, homeMode, items) {
  const gameModesCarousel = useMemo(() => {
    if (items) return items;
    const metadata = getGameModesMetadata({
      countriesCount: Object.keys(countryDataMap).length,
      capitalsCount: Object.keys(countryDataMap).filter((k) => countryDataMap[k]?.capital).length,
      departmentsCount: Object.keys(departmentsDataMap).length,
      usStatesCount: Object.keys(usStatesDataMap).length,
      riversMountainsCount: Object.keys(riversMountainsDataMap).length,
      includeConquest: Boolean(onOpenConquest),
    });
    return metadata;
  }, [onOpenConquest, items]);

  const activeIndex = useMemo(() => {
    const idx = gameModesCarousel.findIndex((item) => item.key === homeMode);
    return idx === -1 ? 0 : idx;
  }, [homeMode, gameModesCarousel]);

  return { gameModesCarousel, activeIndex, totalModes: gameModesCarousel.length };
}

// Haptic tick each time the active mode changes after mount (not on first render).
function useCardChangeHaptic(activeIndex, stageRef) {
  const prevRef = useRef(activeIndex);
  useLayoutEffect(() => {
    if (prevRef.current === activeIndex) return;
    prevRef.current = activeIndex;
    triggerSelectionHaptic(undefined, undefined, stageRef.current?.hasAttribute("data-moving"));
  }, [activeIndex, stageRef]);
}

function useCarouselKeyboardNav(goToNext, goToPrev, exiting) {
  // A key can arrive after a wheel commit but before passive effects run.
  useLayoutEffect(() => {
    const handleKeyDown = (e) => {
      if (
        exiting ||
        e.defaultPrevented ||
        e.target.closest?.("dialog, .tvrs-apps") ||
        document.querySelector(".sheet-panel.open") ||
        e.target.tagName === "INPUT" ||
        e.target.tagName === "TEXTAREA"
      )
        return;
      const vertical = e.target.closest?.(".tvrs-dock .deck-stage");
      if (e.key === "ArrowRight" || (vertical && e.key === "ArrowDown")) {
        e.preventDefault();
        goToNext();
      } else if (e.key === "ArrowLeft" || (vertical && e.key === "ArrowUp")) {
        e.preventDefault();
        goToPrev();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [goToNext, goToPrev, exiting]);
}

function useModeWheel(deckRef, goToNext, goToPrev, exiting, reducedMotion) {
  const navigation = useRef({ goToNext, goToPrev });
  useLayoutEffect(() => {
    navigation.current = { goToNext, goToPrev };
  }, [goToNext, goToPrev]);

  useEffect(() => {
    const deck = deckRef.current;
    if (!deck || exiting) return undefined;
    const desktop = window.matchMedia?.(DESKTOP_MEDIA);
    let lastWheel = -Infinity;
    let lastStep = -Infinity;
    let lastDelta = 0;
    let distance = 0;
    let stepped = false;
    let settleTimer;
    let frame;
    let progress = 0;

    const paintProgress = () => {
      frame = undefined;
      deck.style.setProperty("--wallet-scroll", String(progress));
    };

    const showProgress = (value) => {
      if (reducedMotion) return;
      progress = value;
      frame ??= window.requestAnimationFrame(paintProgress);
    };

    const settle = () => {
      distance = 0;
      showProgress(0);
    };

    const onWheel = (event) => {
      if (event.ctrlKey || (!desktop?.matches && !event.deltaX)) {
        return;
      }
      const dock = event.target.closest?.(".tvrs-dock");
      if (dock && (dock.scrollHeight > dock.clientHeight || !event.target.closest(".deck-stage"))) {
        return;
      }
      event.preventDefault();
      const unit = [1, 16, deck.clientHeight][event.deltaMode] ?? 1;
      const delta =
        (Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY) * unit;
      const magnitude = Math.abs(delta);
      const time = event.timeStamp;
      const reversed = Math.sign(delta) !== Math.sign(lastDelta);
      const freshImpulse =
        time - lastStep >= 95 && magnitude >= 24 && magnitude >= Math.abs(lastDelta) * 2.5;
      if (reversed || time - lastWheel > 90 || freshImpulse) {
        distance = 0;
        stepped = false;
      }
      lastWheel = time;
      lastDelta = delta;
      if (stepped) return;

      window.clearTimeout(settleTimer);
      distance += magnitude;
      if (event.deltaMode === 0 && distance < MODE_SCROLL_DISTANCE) {
        showProgress((distance / MODE_SCROLL_DISTANCE) * Math.sign(delta));
        settleTimer = window.setTimeout(settle, 120);
        return;
      }
      showProgress(0);
      stepped = true;
      lastStep = time;
      if (delta > 0) navigation.current.goToNext();
      else navigation.current.goToPrev();
    };

    deck.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      deck.removeEventListener("wheel", onWheel);
      window.clearTimeout(settleTimer);
      window.cancelAnimationFrame(frame);
      deck.style.removeProperty("--wallet-scroll");
    };
  }, [deckRef, exiting, reducedMotion]);
}

const HomeScreenCategoryCarousel = ({
  onStartGame,
  onOpenConquest = null,
  lang,
  homeMode,
  setHomeMode,
  exiting = false,
  items,
  dockTools,
  children,
}) => {
  const t = useTranslation(lang);
  const reducedMotion = usePrefersReducedMotion();
  const dock = Boolean(dockTools);
  const Picker = dock ? MapsDock : MenuBar;

  const { gameModesCarousel, activeIndex, totalModes } = useGameModesList(
    onOpenConquest,
    homeMode,
    items
  );

  const select = useCallback(
    (index) => {
      if (!exiting) setHomeMode(gameModesCarousel[(index + totalModes) % totalModes].key);
    },
    [exiting, setHomeMode, gameModesCarousel, totalModes]
  );
  const goToNext = useCallback(() => select(activeIndex + 1), [select, activeIndex]);
  const goToPrev = useCallback(() => select(activeIndex - 1), [select, activeIndex]);
  const { stageRef, handlePointerDown, guardClick } = useCarouselDrag({
    activeIndex,
    totalModes,
    onSelectIndex: select,
    reducedMotion,
    exiting,
  });
  useLayoutEffect(() => {
    if (dock) {
      const rail = stageRef.current;
      if (rail.contains(document.activeElement)) rail.children[activeIndex].focus();
      return;
    }
    alignReel(stageRef.current, activeIndex);
  }, [stageRef, activeIndex, totalModes, dock]);
  const deckRef = useRef(null);
  useModeWheel(deckRef, goToNext, goToPrev, exiting, reducedMotion);
  useCarouselKeyboardNav(goToNext, goToPrev, exiting);
  useCardChangeHaptic(activeIndex, stageRef);
  const nextMode = gameModesCarousel[(activeIndex + 1) % totalModes];

  return (
    <div className="cards-deck-wrapper" ref={deckRef}>
      <ModeCard
        modeItem={gameModesCarousel[activeIndex]}
        lang={lang}
        t={t}
        onStartGame={onStartGame}
        onOpenConquest={onOpenConquest}
      >
        {children}
        <Picker
          className={dock ? "mode-picker" : "mode-picker tvrs-picker"}
          aria-label={t("game_modes")}
        >
          {!dock && (
            <DeckArrow side="left" label={t("previous")} onClick={goToPrev} disabled={exiting} />
          )}
          <div
            className={`deck-stage deck-dots-row ${dock ? "tvrs-dock-group" : "tvrs-reel"}`}
            ref={stageRef}
            onPointerDown={dock ? undefined : handlePointerDown}
            onClickCapture={dock ? undefined : guardClick}
          >
            {gameModesCarousel.map((item, index) => {
              const title = titleOf(item, lang);
              return (
                <Pressable
                  key={item.key}
                  className={`deck-dot ${dock ? "tvrs-dock-item" : ""} ${index === activeIndex ? "active" : ""}`}
                  aria-current={index === activeIndex ? "true" : undefined}
                  title={dock ? undefined : title}
                  data-tip={dock ? title : undefined}
                  aria-label={title}
                  disabled={exiting}
                  onClick={() => select(index)}
                >
                  {item.figure === "learn" ? (
                    <NavigationIcon name="learn" />
                  ) : (
                    <ModeIllustration modeKey={item.figure ?? item.key} />
                  )}
                  {!dock && (
                    <span>{item.caption ?? captions[item.key][lang === "fr" ? 0 : 1]}</span>
                  )}
                </Pressable>
              );
            })}
          </div>
          {dockTools || (
            <DeckArrow
              side="right"
              label={t("next")}
              onClick={goToNext}
              disabled={exiting}
              detail={titleOf(nextMode, lang)}
            />
          )}
          <h2 className="card-title sr-only" aria-live="polite">
            {titleOf(gameModesCarousel[activeIndex], lang)}
          </h2>
        </Picker>
      </ModeCard>
    </div>
  );
};

export default HomeScreenCategoryCarousel;
