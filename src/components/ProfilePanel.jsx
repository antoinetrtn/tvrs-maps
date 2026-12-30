import "./ProfilePanel.css";
import "./AccountPanel.css";

import React, { useEffect, useId, useState } from "react";

import { useTranslation } from "../config/i18n";
import { CHALLENGES } from "../data/challenges";
import { bestScore, milestones } from "../flight/records";
import {
  isSupabaseConfigured,
  isUsernameTaken,
  signOut,
  upsertProfile,
} from "../services/supabaseClient";
import { getLevelAndProgress } from "../utils/gamification";
import { ProfileTabContent, StatsTabContent } from "./ProfilePanelTabs";
import Dialog from "./ui/Dialog";
import PanelCloseButton from "./ui/PanelCloseButton";
import TabBar from "./ui/TabBar";

const LeaderboardScreen = React.lazy(() => import("./LeaderboardScreen"));

// Dictionnaire associant 12 succès spécifiques aux 12 modèles d'envahisseurs et leurs couleurs fixes
const CHALLENGE_AVATARS = {
  ch_gen_play_1: { invaderId: "invader_1", color: "cyan" }, // Premier Pas
  ch_gen_play_10: { invaderId: "invader_2", color: "purple" }, // Pilier Cartographe
  ch_gen_play_50: { invaderId: "invader_3", color: "magenta" }, // Géographe Suprême
  ch_cont_europe: { invaderId: "invader_4", color: "cyan" }, // Conquête de l'Europe
  ch_cont_africa: { invaderId: "invader_5", color: "yellow" }, // Terres Africaines
  ch_cont_asia: { invaderId: "invader_6", color: "magenta" }, // Soleil Levant
  ch_cont_americas: { invaderId: "invader_7", color: "lime" }, // Nouveau Monde
  ch_cont_oceania: { invaderId: "invader_8", color: "pink" }, // Archipels Lointains
  ch_score_countries_50: { invaderId: "invader_9", color: "yellow" }, // Expert Pays
  ch_score_capitals_50: { invaderId: "invader_10", color: "orange" }, // Maire du Monde
  ch_speed_fast_guess: { invaderId: "invader_11", color: "yellow" }, // Réflexe Éclair
  ch_relief_score_20: { invaderId: "invader_12", color: "green" }, // Alpiniste Amateur
};

async function saveAuthenticatedProfile({
  session,
  cleanUsername,
  selectedAvatar,
  selectedColor,
  userProfile,
  t,
}) {
  if (cleanUsername.toLowerCase() !== (userProfile.username || "").toLowerCase()) {
    const taken = await isUsernameTaken(cleanUsername);
    if (taken) {
      return { error: t("username_taken") };
    }
  }

  const updatedProfile = {
    ...userProfile,
    username: cleanUsername,
    avatarId: selectedAvatar,
    avatarColor: selectedColor,
  };

  const { error } = await upsertProfile(
    session.user.id,
    cleanUsername,
    selectedAvatar,
    selectedColor,
    userProfile.xp,
    userProfile.level,
    userProfile.unlockedBadges
  );

  if (error) throw error;
  return { profile: updatedProfile };
}

function saveGuestProfile({ cleanUsername, selectedAvatar, selectedColor, userProfile }) {
  const guestProfile = {
    ...userProfile,
    username: cleanUsername,
    avatarId: selectedAvatar,
    avatarColor: selectedColor,
  };
  return { profile: guestProfile, persistLocally: true };
}

function buildChallengeAvatarItem(chId, mapping, unlockedBadges, lang) {
  const ch = CHALLENGES.find((c) => c.id === chId);
  const isFrench = lang === "fr";
  let label = "Mission";
  let desc = "";
  if (ch) {
    label = isFrench ? ch.titleFr : ch.titleEn;
    desc = isFrench ? ch.descFr : ch.descEn;
  }
  const isLocked = chId === "ch_gen_play_1" ? false : !unlockedBadges.includes(chId);

  return {
    id: mapping.invaderId,
    challengeId: chId,
    isLocked,
    label,
    unlockDesc: `${label}: ${desc}`,
    color: mapping.color,
  };
}

function buildAllAvatars(unlockedBadges, lang) {
  return Object.entries(CHALLENGE_AVATARS).map(([chId, mapping]) =>
    buildChallengeAvatarItem(chId, mapping, unlockedBadges, lang)
  );
}

const OpenProfilePanel = ({
  tabs,
  badgeSummary,
  progressBadges,
  localGameHistory,
  userProfile,
  setUserProfile,
  onClose,
  lang = "fr",
  localRecords,
  session,
  onOpenAuth,
}) => {
  const t = useTranslation(lang);
  const [activeTab, setActiveTab] = useState("profile");
  const id = useId();
  const [usernameInput, setUsernameInput] = useState(userProfile.username || "");
  const [selectedAvatar, setSelectedAvatar] = useState(userProfile.avatarId || "invader_1");
  const [selectedColor, setSelectedColor] = useState(userProfile.avatarColor || "cyan");
  const [challengesFilter, setChallengesFilter] = useState(progressBadges?.length ? "solo" : "all");
  const [selectedChallengeId, setSelectedChallengeId] = useState(CHALLENGES[0].id);

  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [formError, setFormError] = useState(null);

  // Sync inputs with userProfile updates
  useEffect(() => {
    if (userProfile) {
      setUsernameInput(userProfile.username || "");
      setSelectedAvatar(userProfile.avatarId || "invader_1");
      setSelectedColor(userProfile.avatarColor || "cyan");
    }
  }, [userProfile]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setFormError(null);
    setSaveSuccess(false);

    const cleanUsername = usernameInput.trim();
    if (!cleanUsername) {
      setFormError(t("username_required"));
      return;
    }

    setIsSaving(true);
    try {
      const isRemote = !userProfile.preview && isSupabaseConfigured && session;
      const result = isRemote
        ? await saveAuthenticatedProfile({
            session,
            cleanUsername,
            selectedAvatar,
            selectedColor,
            userProfile,
            t,
          })
        : saveGuestProfile({ cleanUsername, selectedAvatar, selectedColor, userProfile });

      if (result.error) {
        setFormError(result.error);
        setIsSaving(false);
        return;
      }

      setUserProfile(result.profile);
      if (result.persistLocally && !userProfile.preview) {
        localStorage.setItem("tvrs-user-profile", JSON.stringify(result.profile));
      }
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2000);
    } catch (err) {
      setFormError(err.message || t("save_error"));
    } finally {
      setIsSaving(false);
    }
  };

  const handleSignOutClick = async (e) => {
    e.preventDefault();
    setFormError(null);
    try {
      await signOut();
      const guestProfile = {
        id: "guest",
        username: "Guest",
        xp: 0,
        unlockedBadges: [],
        avatarId: "invader_1",
        avatarColor: "cyan",
      };
      setUserProfile(guestProfile);
      localStorage.setItem("tvrs-user-profile", JSON.stringify(guestProfile));
    } catch (err) {
      setFormError(err.message || "Erreur de déconnexion");
    }
  };

  const { level, xpInLevel, xpNeededForNext, percent } = getLevelAndProgress(userProfile.xp || 0);
  const best = userProfile.preview ? 0 : bestScore();
  const unlockedBadges = [
    ...new Set([
      ...(userProfile.unlockedBadges || []),
      ...milestones.filter((ch) => ch.count <= best).map((ch) => ch.id),
    ]),
  ];
  const totalGamesPlayed = Object.values(localRecords || {}).reduce(
    (acc, rec) => acc + (rec.gamesPlayed || 0),
    0
  );

  const filteredChallenges = CHALLENGES.filter((ch) => {
    if (challengesFilter === "all") {
      return true;
    }
    return ch.category === challengesFilter;
  });

  const selectedChallengeObj =
    filteredChallenges.find((ch) => ch.id === selectedChallengeId) ??
    filteredChallenges[0] ??
    CHALLENGES[0];
  const isSelectedChallengeUnlocked = unlockedBadges.includes(selectedChallengeObj.id);

  // Génération des 12 avatars basés sur les missions
  const allAvatars = buildAllAvatars(unlockedBadges, lang);

  const menu = [
    { value: "profile", label: t("tab_profile") },
    ...(tabs ?? [
      { value: "stats", label: lang === "fr" ? "Succès" : "Badges" },
      ...(!userProfile.preview
        ? [{ value: "board", label: lang === "fr" ? "Classements" : "Rankings" }]
        : []),
    ]),
  ];
  const statsCount = (progressBadges ?? []).filter(({ count, goal }) => count >= goal).length;
  const totalBadges = CHALLENGES.length + (progressBadges?.length ?? 0);
  const earnedBadges =
    CHALLENGES.filter(({ id }) => unlockedBadges.includes(id)).length + statsCount;

  return (
    <Dialog
      variant="panel"
      open
      onClose={onClose}
      label={t("tab_profile")}
      className="profile-panel maps-account account-panel tvrs-sections"
    >
      <div className="panel-header tvrs-panel-head tvrs-register">
        <TabBar
          level={1}
          label={t("tab_profile")}
          options={menu}
          idPrefix={id}
          value={activeTab}
          onChange={setActiveTab}
        />
        <PanelCloseButton label={t("close")} onClick={onClose} stopPropagation />
      </div>

      <div
        key={activeTab}
        id={`${id}-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`${id}-tab-${activeTab}`}
        className="panel-body scrollbar-styled"
        tabIndex={0}
      >
        {activeTab === "profile" ? (
          <ProfileTabContent
            t={t}
            session={session}
            onOpenAuth={onOpenAuth}
            handleSaveProfile={handleSaveProfile}
            usernameInput={usernameInput}
            setUsernameInput={setUsernameInput}
            selectedAvatar={selectedAvatar}
            setSelectedAvatar={setSelectedAvatar}
            setSelectedColor={setSelectedColor}
            level={level}
            xpInLevel={xpInLevel}
            xpNeededForNext={xpNeededForNext}
            percent={percent}
            userProfile={userProfile}
            totalGamesPlayed={totalGamesPlayed}
            badgeSummary={badgeSummary ?? `${earnedBadges} / ${totalBadges}`}
            lang={lang}
            allAvatars={allAvatars}
            formError={formError}
            isSaving={isSaving}
            saveSuccess={saveSuccess}
            handleSignOutClick={handleSignOutClick}
          />
        ) : tabs ? (
          tabs.find((tab) => tab.value === activeTab)?.content
        ) : activeTab === "board" && !userProfile.preview ? (
          <React.Suspense fallback={<p role="status">{t("connecting")}</p>}>
            <LeaderboardScreen
              embedded
              isOpen
              {...{ lang, userProfile, session, localRecords, localGameHistory }}
            />
          </React.Suspense>
        ) : (
          <StatsTabContent
            lang={lang}
            challengesFilter={challengesFilter}
            setChallengesFilter={setChallengesFilter}
            filteredChallenges={filteredChallenges}
            unlockedBadges={unlockedBadges}
            progressBadges={progressBadges}
            selectedChallengeId={selectedChallengeObj.id}
            setSelectedChallengeId={setSelectedChallengeId}
            selectedChallengeObj={selectedChallengeObj}
            isSelectedChallengeUnlocked={isSelectedChallengeUnlocked}
          />
        )}
      </div>
    </Dialog>
  );
};

// Reopening the header sticker should always start on the profile tab.
function ProfilePanel({ isOpen, ...props }) {
  return isOpen ? <OpenProfilePanel {...props} /> : null;
}

export default React.memo(ProfilePanel);
