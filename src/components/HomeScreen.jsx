import "./HomeScreen.css";

import React, { useCallback, useEffect, useState } from "react";

import { isDevMarkEnabled } from "../config/deployEnv";
import { DEFAULT_GAME_DURATION_SEC, HARDCORE_LIVES } from "../config/gameConstants";
import { useTranslation } from "../config/i18n";
import useMountedOnce from "../hooks/useMountedOnce";
import { getHomeGeoMode, HOME_CONQUEST_KEY } from "./homeModes";
import HomeScreenCategoryCarousel from "./HomeScreenCategoryCarousel";
import Logo from "./Logo";
import ModeShutter from "./ModeShutter";
import { PixelHeart } from "./PixelHeart";
import IconButton from "./ui/IconButton";
import { MatchClock, MenuBar, Navbar } from "./ui/Navigation";
import NavigationIcon from "./ui/NavigationIcon";

const LeaderboardScreen = React.lazy(() => import("./LeaderboardScreen"));
const ProfilePanel = React.lazy(() => import("./ProfilePanel"));
const SettingsPanel = React.lazy(() => import("./SettingsPanel"));

function HomeRules({ mode, duration = DEFAULT_GAME_DURATION_SEC, peaceful, t }) {
  if (mode === HOME_CONQUEST_KEY) {
    return (
      <span className="home-rules">
        <NavigationIcon name="duel" />
        1v1
      </span>
    );
  }
  const flight = mode === "flight";
  const seconds = flight ? 60 : duration;
  return (
    <div className="home-rules">
      {!flight && (
        <span className="home-lives">
          <PixelHeart width={18} height={18} />
          <span className="sr-only">{t("hardcore_lives")} </span>
          {peaceful ? "∞" : HARDCORE_LIVES}
        </span>
      )}
      <MatchClock>
        {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
      </MatchClock>
    </div>
  );
}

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
  // Lazy panels: fetched on first open, then kept mounted (exit animations).
  const settingsMounted = useMountedOnce(settingsOpen);
  const profileMounted = useMountedOnce(profileOpen);
  const leaderboardMounted = useMountedOnce(leaderboardOpen);
  const t = useTranslation(lang);

  useEffect(() => {
    if (exiting) {
      setSettingsOpen(false);
      setProfileOpen(false);
      setLeaderboardOpen(false);
    }
  }, [exiting]);

  const handleCloseProfile = useCallback(() => setProfileOpen(false), []);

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
        inert={exiting}
        aria-hidden={exiting ? "true" : undefined}
      >
        <Navbar className="home-hero">
          <div className="home-hero-brand">
            <a
              className="home-tvrs"
              href="https://tvrs.fr/"
              aria-label={lang === "en" ? "Back to TVRS" : "Retour à TVRS"}
            >
              <tvrs-trace motif="F14">
                <Logo size="medium" className="home-hero-logo" />
              </tvrs-trace>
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
          <h1 className="home-hero-title tvrs-title">TVRS / Maps</h1>
          <HomeRules mode={homeMode} duration={gameDuration} peaceful={peacefulMode} t={t} />
        </Navbar>
        <div className="home-stage-container tvrs-fade">
          <HomeScreenCategoryCarousel
            onStartGame={onStartGame}
            onOpenConquest={onOpenConquest}
            lang={lang}
            homeMode={homeMode}
            setHomeMode={setHomeMode}
            exiting={exiting}
          />
        </div>

        <MenuBar
          footer
          data-tvrs-flush=""
          className="home-bottom-right tvrs-tools"
          aria-label={t("home")}
        >
          {[
            ["learn", "mode_learn", () => onStartGame("learn", getHomeGeoMode(homeMode))],
            ["podium", "leaderboard", setLeaderboardOpen],
            ["profile", "profile", setProfileOpen],
            ["settings", "settings", setSettingsOpen],
          ].map(([look, key, open]) => (
            <IconButton
              key={key}
              variant="ghost"
              look={`dock-${look}`}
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
        className={`tvrs-scrim panel-overlay ${settingsOpen || profileOpen || leaderboardOpen ? "open" : ""}`}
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
    </>
  );
};

export default React.memo(HomeScreen);
