import "./HomeScreenCategoryCarousel.css";
import "./HomeScreenCarouselMotion.css";
import "./HomeScreenDesktop.css";

import { ChevronLeft, ChevronRight } from "pixelarticons/react";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useTranslation } from "../config/i18n";
import { departmentsDataMap } from "../data/departmentsData";
import { countryDataMap } from "../data/gameData";
import { riversMountainsDataMap } from "../data/riversMountainsData";
import { usStatesDataMap } from "../data/usStatesData";
import usePrefersReducedMotion from "../hooks/usePrefersReducedMotion";
import { triggerSelectionHaptic } from "../utils/haptics";
import { getGameModesMetadata } from "./homeHeroText";
import ModeCard from "./HomeModeCard";
import { HomeModePixelArt } from "./HomeModePixelArt";
import { HOME_CONQUEST_KEY } from "./homeModes";
import IconButton from "./ui/IconButton";
import Pressable from "./ui/Pressable";
import useCarouselDrag from "./useCarouselDrag";

const DESKTOP_MEDIA = "(min-width: 769px)";
const WALLET_SCROLL_DISTANCE = 72;

const MODE_ICONS = {
  [HOME_CONQUEST_KEY]: <HomeModePixelArt modeKey={HOME_CONQUEST_KEY} />,
  countries: <HomeModePixelArt modeKey="countries" />,
  capitals: <HomeModePixelArt modeKey="capitals" />,
  departments: <HomeModePixelArt modeKey="departments" />,
  us_states: <HomeModePixelArt modeKey="us_states" />,
  rivers_mountains: <HomeModePixelArt modeKey="rivers_mountains" />,
};

const buildCarouselItems = (metadata) =>
  metadata.map((item) => ({
    ...item,
    icon: MODE_ICONS[item.key] || null,
  }));

const DeckArrow = ({ side, onClick, label, icon, disabled, detail }) => (
  <div className={`deck-click-zone ${side}`}>
    <IconButton
      size="sm"
      variant="ghost"
      label={label}
      aria-description={detail}
      look="deck-arrow"
      disabled={disabled}
      onClick={(e) => {
        if (e.detail > 0) {
          e.currentTarget.blur();
        }
        onClick();
      }}
    >
      {icon}
      <span className="deck-arrow-label">
        {label}
        {detail && <span className="deck-arrow-detail">{detail}</span>}
      </span>
    </IconButton>
  </div>
);

const DeckDots = ({ items, activeIndex, lang, onDotClick }) => {
  const currentNum = String(activeIndex + 1).padStart(2, "0");
  const totalNum = String(items.length).padStart(2, "0");

  return (
    <div className="deck-dots-row">
      {items.map((item, idx) => {
        const itemTitle = lang === "fr" ? item.titleFr : item.titleEn;
        return (
          // pagination dot: kit Pressable, not Button (6px visual, 24px hit area via ::after)
          <Pressable
            type="button"
            key={item.key}
            className={`deck-dot ${idx === activeIndex ? "active" : ""}`}
            onClick={(e) => {
              e.stopPropagation();
              onDotClick(idx);
            }}
            title={itemTitle}
            aria-label={itemTitle}
            aria-current={idx === activeIndex ? "true" : undefined}
          />
        );
      })}
      <span className="deck-counter" aria-hidden="true">
        {currentNum} / {totalNum}
      </span>
    </div>
  );
};

function useGameModesList(onOpenConquest, homeMode) {
  const gameModesCarousel = useMemo(() => {
    const metadata = getGameModesMetadata({
      countriesCount: Object.keys(countryDataMap).length,
      capitalsCount: Object.keys(countryDataMap).filter((k) => countryDataMap[k]?.capital).length,
      departmentsCount: Object.keys(departmentsDataMap).length,
      usStatesCount: Object.keys(usStatesDataMap).length,
      riversMountainsCount: Object.keys(riversMountainsDataMap).length,
      includeConquest: Boolean(onOpenConquest),
    });
    return buildCarouselItems(metadata);
  }, [onOpenConquest]);

  const activeIndex = useMemo(() => {
    const idx = gameModesCarousel.findIndex((item) => item.key === homeMode);
    return idx === -1 ? 0 : idx;
  }, [homeMode, gameModesCarousel]);

  return { gameModesCarousel, activeIndex, totalModes: gameModesCarousel.length };
}

// Haptic tick each time the active card changes after mount (not on first render).
function useCardChangeHaptic(activeIndex) {
  const prevRef = useRef(activeIndex);
  useEffect(() => {
    if (prevRef.current === activeIndex) return;
    prevRef.current = activeIndex;
    triggerSelectionHaptic();
  }, [activeIndex]);
}

function useCarouselKeyboardNav(goToNext, goToPrev, exiting) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (exiting || e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        goToNext();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goToPrev();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [goToNext, goToPrev, exiting]);
}

function useWalletWheel(deckRef, goToNext, goToPrev, exiting, reducedMotion) {
  const navigation = useRef({ goToNext, goToPrev });
  useEffect(() => {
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
      if (!desktop?.matches || event.ctrlKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) {
        return;
      }
      event.preventDefault();
      const unit = [1, 16, deck.clientHeight][event.deltaMode] ?? 1;
      const delta = event.deltaY * unit;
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
      if (event.deltaMode === 0 && distance < WALLET_SCROLL_DISTANCE) {
        showProgress((distance / WALLET_SCROLL_DISTANCE) * Math.sign(delta));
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

function useCarouselNavigation({
  activeIndex,
  totalModes,
  gameModesCarousel,
  setHomeMode,
  exiting,
}) {
  const [walletDirection, setWalletDirection] = useState(null);
  const triggerAnimatedChange = useCallback(
    (direction, targetIdxOverride = null) => {
      if (exiting || !totalModes) return;

      let nextIdx = (activeIndex - 1 + totalModes) % totalModes;
      if (targetIdxOverride !== null) {
        nextIdx = ((targetIdxOverride % totalModes) + totalModes) % totalModes;
      } else if (direction === "leftSwipe") {
        nextIdx = (activeIndex + 1) % totalModes;
      }
      const nextMode = gameModesCarousel[nextIdx]?.key;
      if (nextMode && nextIdx !== activeIndex) {
        setWalletDirection(direction === "leftSwipe" ? "next" : "prev");
        setHomeMode(nextMode);
      }
    },
    [totalModes, activeIndex, gameModesCarousel, setHomeMode, exiting]
  );

  const goToNext = useCallback(() => {
    triggerAnimatedChange("leftSwipe");
  }, [triggerAnimatedChange]);

  const goToPrev = useCallback(() => {
    triggerAnimatedChange("rightSwipe");
  }, [triggerAnimatedChange]);

  const onSelectIndex = useCallback(
    (nextIdx) => {
      if (exiting || !totalModes) return;
      const safeIdx = ((nextIdx % totalModes) + totalModes) % totalModes;
      const nextMode = gameModesCarousel[safeIdx]?.key;
      if (nextMode) {
        setHomeMode(nextMode);
      }
    },
    [exiting, totalModes, gameModesCarousel, setHomeMode]
  );

  const handleSelectSideCard = useCallback(
    (stackPos) => {
      const targetIdx = (activeIndex + stackPos) % totalModes;
      const direction = stackPos <= totalModes / 2 ? "leftSwipe" : "rightSwipe";
      triggerAnimatedChange(direction, targetIdx);
    },
    [activeIndex, totalModes, triggerAnimatedChange]
  );

  return {
    walletDirection,
    triggerAnimatedChange,
    goToNext,
    goToPrev,
    onSelectIndex,
    handleSelectSideCard,
  };
}

const HomeScreenCategoryCarousel = ({
  onStartGame,
  onOpenConquest = null,
  onOpenConquestRules = null,
  onOpenTraining = null,
  lang,
  homeMode,
  setHomeMode,
  exiting = false,
}) => {
  const t = useTranslation(lang);
  const reducedMotion = usePrefersReducedMotion();

  const { gameModesCarousel, activeIndex, totalModes } = useGameModesList(onOpenConquest, homeMode);

  const {
    walletDirection,
    triggerAnimatedChange,
    goToNext,
    goToPrev,
    onSelectIndex,
    handleSelectSideCard,
  } = useCarouselNavigation({
    activeIndex,
    totalModes,
    gameModesCarousel,
    setHomeMode,
    exiting,
  });

  const { stageRef, isDragging, wasDraggingRef, handlePointerDown } = useCarouselDrag({
    activeIndex,
    totalModes,
    onSelectIndex,
    reducedMotion,
    exiting,
  });

  useCarouselKeyboardNav(goToNext, goToPrev, exiting);
  const deckRef = useRef(null);
  useWalletWheel(deckRef, goToNext, goToPrev, exiting, reducedMotion);
  const nextMode = gameModesCarousel[(activeIndex + 1) % totalModes];
  const nextTitle = (lang === "fr" ? nextMode.titleFr : nextMode.titleEn).replaceAll("\n", " ");
  useCardChangeHaptic(activeIndex);

  return (
    <div
      ref={deckRef}
      data-wallet-direction={walletDirection}
      className={`cards-deck-wrapper ${isDragging ? "is-user-dragging" : ""} ${reducedMotion ? "is-reduced-motion" : ""}`}
    >
      <DeckArrow
        side="left"
        onClick={goToPrev}
        label={t("previous")}
        disabled={exiting}
        icon={<ChevronLeft width={20} height={20} />}
      />

      <div
        className="deck-stage"
        ref={stageRef}
        onPointerDown={(event) => {
          if (!window.matchMedia?.(DESKTOP_MEDIA)?.matches) handlePointerDown(event);
        }}
      >
        {gameModesCarousel.map((modeItem, idx) => (
          <ModeCard
            key={modeItem.key}
            modeItem={modeItem}
            idx={idx}
            activeIndex={activeIndex}
            totalModes={totalModes}
            wasDraggingRef={wasDraggingRef}
            lang={lang}
            t={t}
            onStartGame={onStartGame}
            onOpenConquest={onOpenConquest}
            onOpenConquestRules={onOpenConquestRules}
            onOpenTraining={onOpenTraining}
            onSelectSideCard={handleSelectSideCard}
            reducedMotion={reducedMotion}
          />
        ))}
      </div>

      <DeckDots
        items={gameModesCarousel}
        activeIndex={activeIndex}
        lang={lang}
        onDotClick={(idx) => {
          const direction = idx > activeIndex ? "leftSwipe" : "rightSwipe";
          triggerAnimatedChange(direction, idx);
        }}
      />

      <DeckArrow
        side="right"
        onClick={goToNext}
        label={t("next")}
        detail={nextTitle}
        disabled={exiting}
        icon={<ChevronRight width={20} height={20} />}
      />
    </div>
  );
};

export default HomeScreenCategoryCarousel;
