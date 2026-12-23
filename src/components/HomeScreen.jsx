import "./HomeScreen.css";

import React, { useCallback, useEffect, useState } from "react";

import { isDevMarkEnabled } from "../config/deployEnv";
import { useTranslation } from "../config/i18n";
import useMountedOnce from "../hooks/useMountedOnce";
import { getHomeHeroText } from "./homeHeroText";
import HomeScreenCategoryCarousel from "./HomeScreenCategoryCarousel";
import Logo from "./Logo";
import ModeShutter from "./ModeShutter";
import IconButton from "./ui/IconButton";
import { MenuBar, Navbar } from "./ui/Navigation";
import NavigationIcon from "./ui/NavigationIcon";

const ConquestRulesSheet = React.lazy(() => import("../multiplayer/ConquestRulesSheet.jsx"));
const LeaderboardScreen = React.lazy(() => import("./LeaderboardScreen"));
const ProfilePanel = React.lazy(() => import("./ProfilePanel"));
const SettingsPanel = React.lazy(() => import("./SettingsPanel"));
const TrainingSheet = React.lazy(() => import("./TrainingSheet"));

const HomeScreen = ({
  onStartGame,
  onOpenConquest = null,
  lang,
  setLang,
  gameDuration,
  setGameDuration,
  _hardcoreMode = true,
  setHardcoreMode,
  peacefulMode = false,
  setPeacefulMode,
  userProfile,
  setUserProfile,
  localRecords = {},
  localGameHistory = [],
  session = null,
  onOpenAuth,
  homeMode,
  setHomeMode,
  exiting = false,
}) => {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [conquestRulesOpen, setConquestRulesOpen] = useState(false);
  const [trainingMode, setTrainingMode] = useState(null);
  // Lazy panels: fetched on first open, then kept mounted (exit animations).
  const settingsMounted = useMountedOnce(settingsOpen);
  const profileMounted = useMountedOnce(profileOpen);
  const leaderboardMounted = useMountedOnce(leaderboardOpen);
  const conquestRulesMounted = useMountedOnce(conquestRulesOpen);
  const trainingMounted = useMountedOnce(Boolean(trainingMode));
  const t = useTranslation(lang);
  const hero = getHomeHeroText(lang);

  useEffect(() => {
    if (exiting) {
      setSettingsOpen(false);
      setProfileOpen(false);
      setLeaderboardOpen(false);
      setConquestRulesOpen(false);
      setTrainingMode(null);
    }
  }, [exiting]);

  const handleCloseProfile = useCallback(() => setProfileOpen(false), []);
  const handleOpenConquestRules = useCallback(() => setConquestRulesOpen(true), []);
  const handleCloseConquestRules = useCallback(() => setConquestRulesOpen(false), []);

  const handleOpenAuth = useCallback(() => {
    setProfileOpen(false);
    setSettingsOpen(false);
    setLeaderboardOpen(false);
    onOpenAuth?.();
  }, [onOpenAuth]);
  return (
    <>
      <ModeShutter screen="home" />
      <div
        className={`home-screen-overlay ${exiting ? "is-exiting" : ""}`}
        inert={exiting ? "" : undefined}
        aria-hidden={exiting ? "true" : undefined}
      >
        <Navbar className="home-hero">
          <div className="home-hero-brand">
            <a
              className="home-tvrs"
              href="https://tvrs.fr/"
              aria-label={lang === "en" ? "Back to TVRS" : "Retour à TVRS"}
            >
              <Logo size="medium" className="home-hero-logo" />
            </a>
            {isDevMarkEnabled() && (
              <span
                className="home-dev-badge"
                title="Environnement de développement"
                aria-label="Environnement de développement"
              >
                DEV
              </span>
            )}
          </div>
          <h1 className="home-hero-title tvrs-title">Maps</h1>
          <p className="home-hero-sub">
            {hero.title}
            <span className="sr-only">{hero.sub}</span>
          </p>
        </Navbar>
        <div className="home-stage-container">
          <HomeScreenCategoryCarousel
            onStartGame={onStartGame}
            onOpenConquest={onOpenConquest}
            onOpenConquestRules={handleOpenConquestRules}
            onOpenTraining={setTrainingMode}
            lang={lang}
            homeMode={homeMode}
            setHomeMode={setHomeMode}
            exiting={exiting}
          />
        </div>

        <MenuBar illustrated className="home-bottom-right" aria-label={t("home")}>
          {[
            ["podium", "leaderboard", setLeaderboardOpen],
            ["profile", "profile", setProfileOpen],
            ["settings", "settings", setSettingsOpen],
          ].map(([look, key, open]) => (
            <IconButton
              key={key}
              variant="ghost"
              look={["dock-segment", `dock-${look}`]}
              label={t(key)}
              title={null}
              data-tooltip={t(key)}
              onClick={() => open(true)}
            >
              <NavigationIcon name={look} />
              <span className="home-dock-label">{t(key)}</span>
            </IconButton>
          ))}
        </MenuBar>
      </div>

      <div
        className={`panel-overlay ${settingsOpen || profileOpen || leaderboardOpen ? "open" : ""}`}
        onClick={(e) => {
          e.stopPropagation();
          setSettingsOpen(false);
          setProfileOpen(false);
          setLeaderboardOpen(false);
        }}
        onPointerDown={(e) => e.stopPropagation()}
        aria-hidden="true"
      />

      {settingsMounted && (
        <React.Suspense fallback={null}>
          <SettingsPanel
            open={settingsOpen}
            onClose={(e) => {
              e?.stopPropagation();
              setSettingsOpen(false);
            }}

            lang={lang}
            setLang={setLang}
            gameDuration={gameDuration}
            setGameDuration={setGameDuration}
            peacefulMode={peacefulMode}
            setPeacefulMode={setPeacefulMode}
            setHardcoreMode={setHardcoreMode}
          />
        </React.Suspense>
      )}

      {profileMounted && (
        <React.Suspense fallback={null}>
          <ProfilePanel
            userProfile={userProfile}
            setUserProfile={setUserProfile}
            isOpen={profileOpen}
            onClose={handleCloseProfile}
            lang={lang}

            localRecords={localRecords}
            session={session}
            onOpenAuth={handleOpenAuth}
          />
        </React.Suspense>
      )}

      {leaderboardMounted && (
        <React.Suspense fallback={null}>
          <LeaderboardScreen
            userProfile={userProfile}
            localRecords={localRecords}
            localGameHistory={localGameHistory}
            session={session}
            onBack={() => setLeaderboardOpen(false)}
            lang={lang}

            isOpen={leaderboardOpen}
          />
        </React.Suspense>
      )}

      {conquestRulesMounted && (
        <React.Suspense fallback={null}>
          <ConquestRulesSheet
            open={conquestRulesOpen}
            onClose={handleCloseConquestRules}
            lang={lang}
          />
        </React.Suspense>
      )}
      {trainingMounted && (
        <React.Suspense fallback={null}>
          <TrainingSheet
            open={Boolean(trainingMode)}
            mode={trainingMode || "countries"}
            lang={lang}
            profileId={userProfile?.id}
            onClose={() => setTrainingMode(null)}
            onStart={(pool) => onStartGame(trainingMode, undefined, pool)}
          />
        </React.Suspense>
      )}
    </>
  );
};

export default React.memo(HomeScreen);
