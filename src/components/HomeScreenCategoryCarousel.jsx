import "./HomeScreenCategoryCarousel.css";

import React, {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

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
import IconButton from "./ui/IconButton";
import { BarAction, MenuBar } from "./ui/Navigation";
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
      disabled={disabled}
      onClick={(e) => {
        if (e.detail > 0) {
          e.currentTarget.blur();
        }
        onClick();
      }}
    >
      <svg width="32" height="18" viewBox="0 0 32 18" aria-hidden="true">
        <path
          d={side === "left" ? "M31 9H1m8-8L1 9l8 8" : "M1 9h30m-8-8 8 8-8 8"}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        />
      </svg>
    </IconButton>
  </div>
);

const titleOf = (item, lang) => (lang === "fr" ? item.titleFr : item.titleEn).replaceAll("\n", " ");

function ModeIndex({
  items,
  activeIndex,
  lang,
  onSelect,
  wasDraggingRef,
  viewportRef,
  onPointerDown,
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef(null);
  const id = useId();
  const close = () => {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  };

  useEffect(() => {
    if (!open) return;
    const dismiss = (e) => {
      if (!viewportRef.current?.contains(e.target)) setOpen(false);
    };
    const escape = (e) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("pointerdown", dismiss, true);
    document.addEventListener("focusin", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss, true);
      document.removeEventListener("focusin", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [open, viewportRef]);

  return (
    <div className="deck-stage" ref={viewportRef}>
      <h2 className="card-title tvrs-title">
        <BarAction
          ref={trigger}
          className="mode-toggle"
          onPointerDown={onPointerDown}
          aria-controls={id}
          aria-expanded={open}
          onClick={() => {
            if (!wasDraggingRef.current) setOpen(!open);
          }}
        >
          <ModeIllustration modeKey={items[activeIndex].key} />
          <span aria-live="polite">{titleOf(items[activeIndex], lang)}</span>
          <svg className="mode-chevron" width="14" height="9" viewBox="0 0 14 9" aria-hidden="true">
            <path d="M1 8 7 2l6 6" fill="none" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </BarAction>
      </h2>
      <div className="deck-dots-row" id={id} hidden={!open}>
        {items.map((item, index) => {
          const title = titleOf(item, lang);
          return (
            <Pressable
              key={item.key}
              className={`deck-dot ${index === activeIndex ? "active" : ""}`}
              aria-current={index === activeIndex ? "true" : undefined}
              aria-label={title}
              title={title}
              onClick={() => {
                onSelect(index);
                close();
              }}
            >
              <span className="tvrs-meta">{String(index + 1).padStart(2, "0")}</span>
              {title}
              <ModeIllustration modeKey={item.key} />
            </Pressable>
          );
        })}
      </div>
    </div>
  );
}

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
    return metadata;
  }, [onOpenConquest]);

  const activeIndex = useMemo(() => {
    const idx = gameModesCarousel.findIndex((item) => item.key === homeMode);
    return idx === -1 ? 0 : idx;
  }, [homeMode, gameModesCarousel]);

  return { gameModesCarousel, activeIndex, totalModes: gameModesCarousel.length };
}

// Haptic tick each time the active mode changes after mount (not on first render).
function useCardChangeHaptic(activeIndex) {
  const prevRef = useRef(activeIndex);
  useEffect(() => {
    if (prevRef.current === activeIndex) return;
    prevRef.current = activeIndex;
    triggerSelectionHaptic();
  }, [activeIndex]);
}

function useCarouselKeyboardNav(goToNext, goToPrev, exiting) {
  // A key can arrive after a wheel commit but before passive effects run.
  useLayoutEffect(() => {
    const handleKeyDown = (e) => {
      if (
        exiting ||
        document.querySelector(".sheet-panel.open") ||
        e.target.tagName === "INPUT" ||
        e.target.tagName === "TEXTAREA"
      )
        return;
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
      if (
        event.target.closest(".deck-dots-row") ||
        !desktop?.matches ||
        event.ctrlKey ||
        Math.abs(event.deltaX) >= Math.abs(event.deltaY)
      ) {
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

  const select = useCallback(
    (index) => {
      if (!exiting) setHomeMode(gameModesCarousel[(index + totalModes) % totalModes].key);
    },
    [exiting, setHomeMode, gameModesCarousel, totalModes]
  );
  const goToNext = useCallback(() => select(activeIndex + 1), [select, activeIndex]);
  const goToPrev = useCallback(() => select(activeIndex - 1), [select, activeIndex]);
  const { stageRef, wasDraggingRef, handlePointerDown } = useCarouselDrag({
    activeIndex,
    totalModes,
    onSelectIndex: select,
    reducedMotion,
    exiting,
  });
  const deckRef = useRef(null);
  useModeWheel(deckRef, goToNext, goToPrev, exiting, reducedMotion);
  useCarouselKeyboardNav(goToNext, goToPrev, exiting);
  useCardChangeHaptic(activeIndex);
  const nextMode = gameModesCarousel[(activeIndex + 1) % totalModes];

  return (
    <div className="cards-deck-wrapper" ref={deckRef}>
      <ModeCard
        modeItem={gameModesCarousel[activeIndex]}
        lang={lang}
        t={t}
        onStartGame={onStartGame}
        onOpenConquest={onOpenConquest}
        onOpenConquestRules={onOpenConquestRules}
        onOpenTraining={onOpenTraining}
      >
        <MenuBar className="mode-picker" aria-label={t("game_modes")}>
          <DeckArrow side="left" label={t("previous")} onClick={goToPrev} disabled={exiting} />
          <ModeIndex
            items={gameModesCarousel}
            activeIndex={activeIndex}
            lang={lang}
            onSelect={select}
            wasDraggingRef={wasDraggingRef}
            viewportRef={stageRef}
            onPointerDown={handlePointerDown}
          />
          <DeckArrow
            side="right"
            label={t("next")}
            onClick={goToNext}
            disabled={exiting}
            detail={titleOf(nextMode, lang)}
          />
        </MenuBar>
      </ModeCard>
    </div>
  );
};

export default HomeScreenCategoryCarousel;
