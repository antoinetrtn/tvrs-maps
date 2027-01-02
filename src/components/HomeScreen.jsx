import "./HomeScreen.css";

import React, { useCallback, useEffect, useState } from "react";

import { useTranslation } from "../config/i18n";
import useMountedOnce from "../hooks/useMountedOnce";
import { getHomeGeoMode } from "./homeModes";
import HomeScreenCategoryCarousel from "./HomeScreenCategoryCarousel";
import Logo from "./Logo";
import ModeShutter from "./ModeShutter";
import IconButton from "./ui/IconButton";
import { MenuBar, Navbar } from "./ui/Navigation";
import NavigationIcon from "./ui/NavigationIcon";

const LeaderboardScreen = React.lazy(() => import("./LeaderboardScreen"));
const ProfilePanel = React.lazy(() => import("./ProfilePanel"));
const SettingsPanel = React.lazy(() => import("./SettingsPanel"));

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
  renderTools,
  dock = false,
  profileTabs,
  progressBadges,
  badgeSummary,
  settingsExtra,
  children,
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
  const tools = renderTools?.({
    settings: () => setSettingsOpen(true),
    profile: () => setProfileOpen(true),
    leaderboard: () => setLeaderboardOpen(true),
  });
  const stage = typeof children === "function" ? children(dock && tools) : children;
  return (
    <>
      <ModeShutter screen="home" />
      <div
        className={`home-screen-overlay ${exiting ? "is-exiting" : ""}`}
        inert={exiting}
        aria-hidden={exiting ? "true" : undefined}
      >
        <Navbar className="home-hero tvrs-veil" data-tvrs-flush="">
          <div className="home-hero-brand">
            <h1 className="home-hero-title tvrs-title" aria-label="Maps">
              <a
                className="home-tvrs"
                href="https://tvrs.fr/"
                aria-label={lang === "en" ? "Back to TVRS" : "Retour à TVRS"}
              >
                <tvrs-trace motif="F14">
                  <Logo size="medium" className="home-hero-logo" />
                </tvrs-trace>
                <span>Maps</span>
              </a>
            </h1>
          </div>
          {tools ? (
            !dock && tools
          ) : (
            <IconButton
              variant="ghost"
              look="dock-settings"
              className="tvrs-toggle"
              label={t("settings")}
              title={null}
              aria-haspopup="dialog"
              aria-expanded={settingsOpen}
              onClick={() => setSettingsOpen(true)}
            >
              {t("settings")}
            </IconButton>
          )}
        </Navbar>
        {stage ?? (
          <>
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
          </>
        )}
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
            extra={settingsExtra}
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
            tabs={profileTabs}
            progressBadges={progressBadges}
            localGameHistory={localGameHistory}
            badgeSummary={badgeSummary}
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
