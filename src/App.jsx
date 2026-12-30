import "./App.css";

import React, { useCallback, useEffect, useRef, useState } from "react";

import AchievementStack from "./components/AchievementStack.jsx";
import GeoDataStatus from "./components/GeoDataStatus.jsx";
import { getHomeGeoMode, getHomeGeoRequest } from "./components/homeModes";
import { ToastViewport } from "./components/ui/Toast.jsx";
import { isValidLearnSubMode } from "./config/gameConfig";
import {
  DEFAULT_GAME_DURATION_SEC,
  DEFAULT_MODE,
  HOME_GLOBE_SETTLE_MS,
  STORAGE_KEYS,
} from "./config/gameConstants";
import { useTranslation } from "./config/i18n";
import { countryDataMap } from "./data/gameData";
import PerfSwitchOverlay from "./dev/PerfSwitchOverlay";
import { markHomeModeSwitch } from "./dev/perfSwitchTracker";
import { newSeed, readFlightLink } from "./flight/flightLink";
import useAchievementToasts from "./hooks/useAchievementToasts.jsx";
import { useAppTheme } from "./hooks/useAppTheme";
import { useCountrySelectHandler } from "./hooks/useCountrySelectHandler";
import { useCountryStatsRecorder } from "./hooks/useCountryStatsRecorder";
import { useGameDataPanelState } from "./hooks/useGameDataPanelState";
import { useGameSession } from "./hooks/useGameSession";
import { useGameSessionProps } from "./hooks/useGameSessionProps";
import { useGeoData } from "./hooks/useGeoData";
import { useHudAnswerHandler } from "./hooks/useHudAnswerHandler";
import useMountedOnce from "./hooks/useMountedOnce";
import { usePerfProfile } from "./hooks/usePerfProfile";
import { prefersReducedMotion } from "./hooks/usePrefersReducedMotion";
import useScreenExit, { EXIT_MS } from "./hooks/useScreenExit";
import useScreenGlitch from "./hooks/useScreenGlitch";
import useSettledValue from "./hooks/useSettledValue";
import { useTrainingRun } from "./hooks/useTrainingRun";
import { useUserProfile } from "./hooks/useUserProfile";
import { useViewport } from "./hooks/useViewport";
import MapsFrame from "./maps/MapsFrame";
import MapsHome from "./maps/MapsHome";
import MapsSession from "./maps/MapsSession";
import { geo } from "./maps/modes";
import { RoundContext } from "./maps/round";
import { useConquestLayer } from "./multiplayer/useConquestLayer.jsx";
import {
  readInitialPeacefulMode,
  shouldShowInitialAuthModal,
  tryFocusGameInput,
} from "./utils/appHelpers";
import { pickStartTarget } from "./utils/trainingPool";

const FlightScreen = React.lazy(() => import("./flight/FlightScreen.jsx"));
const AuthModal = React.lazy(() => import("./components/AuthModal.jsx"));
const ConfirmationModal = React.lazy(() => import("./components/ConfirmationModal.jsx"));

function App() {
  const profile = useUserProfile();
  const id = profile.userProfile?.id;
  return (
    <MapsFrame key={id || "guest"} profileId={id}>
      <Game profile={profile} />
    </MapsFrame>
  );
}
function Game({ profile }) {
  const { begin, onWrong, mode: deckMode } = React.useContext(RoundContext);
  const [flight, setFlight] = useState(() => readFlightLink());
  const [currentScreen, setCurrentScreen] = useState(flight ? "flight" : "home");
  const { showHome, homeExiting } = useScreenExit(currentScreen, EXIT_MS);

  const {
    session,
    userProfile,
    setUserProfile,
    localRecords,
    updateGameRecord,
    lastScores,
    localGameHistory,
  } = profile;

  const [mode, setMode] = useState(DEFAULT_MODE);
  const [gameDuration, setGameDuration] = useState(DEFAULT_GAME_DURATION_SEC);
  const [lang, setLang] = useState("fr");
  const [selectedCountry, setSelectedCountry] = useState(null);
  const [homeMode, setHomeMode] = useState(DEFAULT_MODE);
  const isHomeScreenActive = currentScreen === "home";
  const layerCommitMs = prefersReducedMotion() ? 0 : HOME_GLOBE_SETTLE_MS;
  const globeHomeMode = useSettledValue(homeMode, layerCommitMs, isHomeScreenActive);
  const prevHomeModeRef = useRef(homeMode);
  useEffect(() => {
    if (prevHomeModeRef.current !== homeMode) {
      markHomeModeSwitch(homeMode);
      prevHomeModeRef.current = homeMode;
    }
  }, [homeMode]);

  const [peacefulMode, setPeacefulMode] = useState(readInitialPeacefulMode);

  const persistPeacefulMode = useCallback((value) => {
    setPeacefulMode(value);
    try {
      localStorage.setItem(STORAGE_KEYS.peacefulMode, String(value));
      localStorage.setItem(STORAGE_KEYS.hardcoreMode, String(!value));
    } catch {}
  }, []);

  const hardcoreMode = !peacefulMode;
  const setHardcoreMode = useCallback(
    (value) => persistPeacefulMode(!value),
    [persistPeacefulMode]
  );

  const [showResultsTable, setShowResultsTable] = useState(false);
  const [showInfoModal, setShowInfoModal] = useState(false);
  const [confirmState, setConfirmState] = useState(null);
  const isScreenGlitching = useScreenGlitch(currentScreen);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const authMounted = useMountedOnce(showAuthModal);

  const { addAchievementToQueue, achievements, dismissAchievement } = useAchievementToasts();
  if (import.meta.env.DEV) globalThis.__TVRS_PUSH_ACHIEVEMENT__ = addAchievementToQueue;

  const [learnSubMode, setLearnSubMode] = useState("countries");
  const [showLearnPanel, setShowLearnPanel] = useState(false);
  const [learnSearchQuery, setLearnSearchQuery] = useState("");

  const onLearnSubModeChange = useCallback(
    (subMode) => {
      if (!isValidLearnSubMode(subMode)) return;
      setLearnSubMode(subMode);
      setSelectedCountry(null);
      setLearnSearchQuery("");
    },
    [setSelectedCountry]
  );

  const t = useTranslation(lang);
  const extInputRef = useRef(null);
  const globeFeedbackApplierRef = useRef(null);

  useEffect(() => {
    if (session) {
      setShowAuthModal(false);
    } else if (!flight && shouldShowInitialAuthModal(session)) {
      setShowAuthModal(true);
    }
  }, [session, flight]);

  const handleGuest = useCallback(() => {
    localStorage.setItem("tvrs-guest-mode", "true");
    setShowAuthModal(false);
  }, []);
  const { viewport, isKeyboardMode } = useViewport();
  const { appStyle } = useAppTheme(viewport?.width); // unified theme + document CSS vars
  const {
    countriesData,
    departmentsData,
    usStatesData,
    activeDataMap,
    allCountryKeys,
    totalPossible,
    geoStatus,
  } = useGeoData(
    isHomeScreenActive ? getHomeGeoRequest(homeMode) : { mode, learnSubMode },
    isHomeScreenActive ? getHomeGeoMode(globeHomeMode) : undefined
  );

  const { trainingPool, setTrainingPool, clearTraining, sessionKeys, sessionTotal } =
    useTrainingRun({ allCountryKeys, totalPossible });

  const {
    foundList,
    score,
    isPlaying,
    setIsPlaying,
    isGameOver,
    showEndScreen,
    setShowEndScreen,
    timeLeft,
    popupSuccess,
    popupError,
    popupWarning,
    setPopupError,
    isNewPB,
    xpResult,
    handleInput,
    specificCountryGuess,
    handleSearch,
    stopGame,
    resetGame,
    navigateFocus,
    resetNavigationTrail,
    globeFeedbackRef,
    livesLeft,
    isHardcoreRun,
  } = useGameSession({
    mode,
    allCountryKeys: sessionKeys,
    totalPossible: sessionTotal,
    trainingPool,
    gameDuration,
    lang,
    userProfile,
    setUserProfile,
    localRecords,
    session,
    updateGameRecord,
    addAchievementToQueue,
    t,
    selectedCountry,
    setSelectedCountry,
    activeDataMap,
    extInputRef,
    effectiveKeyboardMode: isKeyboardMode,
    globeFeedbackApplierRef,
    hardcoreMode,
  });

  useCountryStatsRecorder({
    mode,
    profileId: userProfile?.id,
    currentScreen,
    selectedCountry,
    foundList,
    isPlaying,
    isGameOver,
    popupError,
  });

  const preserveInputFocus = useCallback(() => {
    if (mode === "learn") return;
    tryFocusGameInput(extInputRef.current);
  }, [mode]);

  const startGame = useCallback(
    (selectedMode, subMode, pool = null) => {
      if (selectedMode === "flight") {
        React.startTransition(() => {
          setFlight({ seed: newSeed(), rival: null });
          setCurrentScreen("flight");
        });
        return;
      }
      begin();
      const targetMode = selectedMode === "learn" ? (subMode ?? learnSubMode) : selectedMode;
      resetGame(pickStartTarget(targetMode, pool));
      setMode(selectedMode);
      setTrainingPool(pool?.length ? pool : null);
      if (selectedMode === "learn" && subMode) {
        setLearnSubMode(subMode);
      }
      setLearnSearchQuery("");
      // Start with the table open on a wide viewport and folded on mobile.
      setShowLearnPanel(null);
      setShowInfoModal(false);
      setShowResultsTable(false);
      setCurrentScreen("game");

      const refocus = () => tryFocusGameInput(extInputRef.current);
      refocus();
      [50, 150, 300].forEach((ms) => setTimeout(refocus, ms));
    },
    [resetGame, extInputRef, setTrainingPool, learnSubMode, begin]
  );

  useEffect(() => {
    if (typeof window !== "undefined") {
      window.__TVRS_START_GAME__ = startGame;
    }
  }, [startGame]);

  const goHome = useCallback(() => {
    resetGame();
    clearTraining();
    setMode(DEFAULT_MODE);
    setHomeMode(geo(deckMode));
    setShowLearnPanel(false);
    setLearnSearchQuery("");
    setShowInfoModal(false);
    setShowResultsTable(false);
    setCurrentScreen("home");
  }, [resetGame, clearTraining, deckMode]);

  const handleCustomConfirm = (message, action) =>
    setConfirmState({
      message,
      onConfirm: () => {
        action();
        setConfirmState(null);
      },
    });

  const perfProfile = usePerfProfile(viewport.width);

  const { isMobileViewport, isPanelOpen, panelDataMap, panelMode, closePanel, handlePanelSelect } =
    useGameDataPanelState({
      currentScreen,
      mode,
      viewport,
      learnSubMode,
      showLearnPanel,
      showInfoModal,
      showResultsTable,
      activeDataMap,
      isGameOver,
      setShowLearnPanel,
      setShowInfoModal,
      setShowResultsTable,
      setShowEndScreen,
      setSelectedCountry,
      resetNavigationTrail,
      setPopupError,
    });

  useEffect(() => {
    if (mode === "learn" && selectedCountry && !activeDataMap[selectedCountry]) {
      setSelectedCountry(null);
    }
  }, [learnSubMode, mode, selectedCountry, activeDataMap, setSelectedCountry]);

  const handleHudEnter = useHudAnswerHandler({
    onWrong,
    mode,
    selectedCountry,
    handleSearch,
    specificCountryGuess,
    handleInput,
    setPopupError,
  });

  const handleCountrySelect = useCountrySelectHandler({
    selectedCountry,
    setSelectedCountry,
    resetNavigationTrail,
    setPopupError,
    extInputRef,
    isLearnMode: mode === "learn",
    onAfterSelect: (key) => {
      if (mode === "learn" && isMobileViewport && key) {
        setShowLearnPanel(true);
      }
    },
  });

  const sessionView = useGameSessionProps({
    mode,
    goHome,
    lang,
    score,
    totalPossible: sessionTotal,
    trainingPool,
    timeLeft,
    handleHudEnter,
    isPlaying,
    setIsPlaying,
    isGameOver,
    handleCustomConfirm,
    stopGame,
    t,
    setShowInfoModal,
    selectedCountry,
    setSelectedCountry,
    resetNavigationTrail,
    navigateFocus,
    popupError,
    popupWarning,
    popupSuccess,
    extInputRef,
    foundList,
    activeDataMap,
    viewport,
    isKeyboardMode,
    learnSubMode,
    onLearnSubModeChange,
    learnSearchQuery,
    setLearnSearchQuery,
    setShowLearnPanel,
    showLearnPanel,
    isMobileViewport,
    countriesData,
    departmentsData,
    usStatesData,
    handleCountrySelect,
    perfProfile,
    currentScreen,
    showEndScreen,
    preserveInputFocus,
    countryDataMap,
    setShowEndScreen,
    setShowResultsTable,
    lastScores,
    localRecords,
    isNewPB,
    xpResult,
    isPanelOpen,
    closePanel,
    panelDataMap,
    handlePanelSelect,
    panelMode,
    showResultsTable,
    globeFeedbackRef,
    globeFeedbackApplierRef,
    livesLeft,
    isHardcoreRun,
    homeMode: getHomeGeoMode(globeHomeMode),
    cameraHomeMode: getHomeGeoMode(homeMode),
  });

  const cq = useConquestLayer({ currentScreen, setCurrentScreen, lang, userProfile, sessionView });
  const closeFlight = useCallback(() => {
    const url = new URL(location.href);
    if (url.searchParams.get("vol") === "60") {
      for (const key of ["vol", "route", "score"]) url.searchParams.delete(key);
      history.replaceState(history.state, "", url);
    }
    setHomeMode("flight");
    setCurrentScreen("home");
  }, []);
  if (currentScreen === "flight") {
    return (
      <React.Suspense fallback={null}>
        <FlightScreen viewport={viewport} initial={flight} lang={lang} onExit={closeFlight} />
      </React.Suspense>
    );
  }

  const panicActive = isPlaying && !isGameOver && timeLeft > 0 && timeLeft <= 30;

  return (
    <div
      className={`app-container ${isScreenGlitching ? "glitch-active" : ""} ${isPanelOpen ? "data-panel-open" : ""}`}
      style={appStyle}
    >
      {panicActive && <div className="panic-vignette-overlay" aria-hidden="true" />}
      {showHome ? (
        <MapsHome
          onStartGame={startGame}

          {...{ lang, setLang }}
          {...{ gameDuration, setGameDuration, hardcoreMode, setHardcoreMode }}
          peacefulMode={peacefulMode}
          setPeacefulMode={persistPeacefulMode}
          userProfile={userProfile}
          setUserProfile={setUserProfile}
          {...{ localRecords, localGameHistory, session }}
          onOpenAuth={() => setShowAuthModal(true)}
          homeMode={homeMode}
          setHomeMode={setHomeMode}
          onOpenConquest={cq.open}
          exiting={homeExiting}
        />
      ) : null}
      <MapsSession
        screen={currentScreen}
        {...cq.sessionView}
        onReplay={() => startGame(mode)}
        award={achievements[0]}
        dismissAward={dismissAchievement}
        gameDuration={gameDuration}
        isMobileViewport={isMobileViewport}
        closePanel={closePanel}
      />
      {cq.screen}
      {confirmState && (
        <React.Suspense fallback={null}>
          <ConfirmationModal
            message={confirmState.message}
            onConfirm={confirmState.onConfirm}
            onCancel={() => setConfirmState(null)}

            lang={lang}
          />
        </React.Suspense>
      )}

      <ToastViewport />
      <AchievementStack
        achievements={showEndScreen && !trainingPool ? [] : achievements}
        onDismiss={dismissAchievement}
        roundViewport={cq.sessionView.showHud ? viewport : null}
      />
      <GeoDataStatus status={geoStatus.status} onRetry={geoStatus.retry} lang={lang} />
      <PerfSwitchOverlay />
      {authMounted && (
        <React.Suspense fallback={null}>
          <AuthModal
            isOpen={showAuthModal}
            onClose={() => setShowAuthModal(false)}
            onGuest={handleGuest}
            lang={lang}
          />
        </React.Suspense>
      )}
    </div>
  );
}

export default App;
