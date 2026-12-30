import { Lock } from "pixelarticons/react";
import React from "react";

import { isSupabaseConfigured } from "../services/supabaseClient";
import { ProfileSticker } from "./AccountTools";
import InvaderAvatar from "./InvaderAvatar";
import ProfileFooter from "./ProfileFooter";
import StampList from "./StampList";
import Button from "./ui/Button";
import Pressable from "./ui/Pressable";
import TabBar from "./ui/TabBar";
import TextField from "./ui/TextField";
import XpBar from "./XpBar";

const filters = [
  ["all", "Tout", "All"],
  ["general", "Général", "General"],
  ["continents", "Continents", "Continents"],
  ["scores", "Scores", "Scores"],
  ["speed", "Vitesse", "Speed"],
  ["relief", "Relief", "Terrain"],
];

function AvatarGrid({ allAvatars, selectedAvatar, setSelectedAvatar, setSelectedColor, disabled }) {
  return (
    <div className="avatar-grid">
      {allAvatars.map(({ id, color, isLocked, label, unlockDesc }) => (
        <Pressable
          key={id}
          className={`avatar-option${isLocked ? " locked" : ""}`}
          onClick={() => {
            setSelectedAvatar(id);
            setSelectedColor(color);
          }}
          disabled={isLocked || disabled}
          aria-label={isLocked ? unlockDesc : label}
          aria-pressed={selectedAvatar === id}
          title={isLocked ? unlockDesc : label}
        >
          <InvaderAvatar invaderId={id} color="currentColor" size={25} />
          {isLocked && <Lock width={12} height={12} aria-hidden="true" />}
        </Pressable>
      ))}
    </div>
  );
}

export function ProfileTabContent({
  t,
  lang,
  session,
  onOpenAuth,
  handleSaveProfile,
  usernameInput,
  setUsernameInput,
  selectedAvatar,
  setSelectedAvatar,
  setSelectedColor,
  level,
  xpInLevel,
  xpNeededForNext,
  percent,
  userProfile,
  totalGamesPlayed,
  badgeSummary,
  allAvatars,
  formError,
  isSaving,
  saveSuccess,
  handleSignOutClick,
}) {
  const account = isSupabaseConfigured && !userProfile.preview;
  const fr = lang === "fr";
  if (account && !session) {
    return (
      <div className="profile-guest">
        <ProfileSticker avatarId={selectedAvatar} />
        <p>{t("auth_required")}</p>
        <Button variant="primary" onClick={onOpenAuth} className="tvrs-inverse">
          {t("auth_sign_in")}
        </Button>
      </div>
    );
  }
  return (
    <form onSubmit={handleSaveProfile} className="profile-form">
      <div className="account-identity">
        <ProfileSticker avatarId={selectedAvatar} />
        <TextField
          id="profile-username-input"
          label={t("username")}
          variant="bare"
          value={usernameInput}
          onChange={(e) => setUsernameInput(e.target.value)}
          placeholder={t("username")}
          maxLength={20}
          autoComplete="nickname"
        />
      </div>
      {!userProfile.preview && (
        <div className="profile-level">
          <span>{t("level", { level })}</span>
          <small>
            {xpInLevel} / {xpNeededForNext} XP
          </small>
          <XpBar
            percent={percent}
            label={t("xp_label", { current: xpInLevel, next: xpNeededForNext })}
          />
        </div>
      )}
      <dl className="profile-records">
        <div>
          <dt>{fr ? "Parties" : "Games"}</dt>
          <dd>{totalGamesPlayed}</dd>
        </div>
        <div>
          <dt>{fr ? "Succès" : "Badges"}</dt>
          <dd>{badgeSummary}</dd>
        </div>
        {!userProfile.preview && (
          <div>
            <dt>{t("stats_total_xp")}</dt>
            <dd>{userProfile.xp || 0}</dd>
          </div>
        )}
      </dl>
      <fieldset className="avatar-form-group">
        <legend>{t("select_avatar")}</legend>
        <AvatarGrid
          {...{ allAvatars, selectedAvatar, setSelectedAvatar, setSelectedColor }}
          disabled={isSaving}
        />
      </fieldset>

      {formError && (
        <div role="alert" className="form-feedback error">
          {formError}
        </div>
      )}
      <ProfileFooter
        t={t}
        disabled={isSaving}
        isSaving={isSaving}
        saveSuccess={saveSuccess}
        showSignOut={account && Boolean(session)}
        onSignOut={handleSignOutClick}
      />
    </form>
  );
}

function BadgeGrid({ challenges, fr, unlockedBadges, selected, onSelect }) {
  return (
    <div className="badges-grid">
      {challenges.map((ch) => {
        const isUnlocked = unlockedBadges.includes(ch.id);
        return (
          <Pressable
            key={ch.id}
            className={`badge-tile ${isUnlocked ? "unlocked" : "locked"}`}
            aria-pressed={selected === ch.id}
            aria-label={fr ? ch.titleFr : ch.titleEn}
            onClick={() => onSelect(ch.id)}
          >
            <InvaderAvatar invaderId={ch.id} color="currentColor" size={24} />
            {!isUnlocked && <Lock width={12} height={12} aria-hidden="true" />}
          </Pressable>
        );
      })}
    </div>
  );
}

export function StatsTabContent({
  lang,
  progressBadges,
  challengesFilter,
  setChallengesFilter,
  filteredChallenges,
  unlockedBadges,
  selectedChallengeId,
  setSelectedChallengeId,
  selectedChallengeObj,
  isSelectedChallengeUnlocked,
}) {
  const fr = lang === "fr";
  const challengeTitle = fr ? selectedChallengeObj.titleFr : selectedChallengeObj.titleEn;
  const challengeDesc = fr ? selectedChallengeObj.descFr : selectedChallengeObj.descEn;
  const selectedStatus = isSelectedChallengeUnlocked
    ? fr
      ? "Débloqué"
      : "Unlocked"
    : fr
      ? "Verrouillé"
      : "Locked";
  const options = filters.map(([value, french, english]) => ({
    value,
    label: fr ? french : english,
  }));
  if (progressBadges?.length) options.unshift({ value: "solo", label: "Solo" });
  return (
    <div className="stats-tab-content">
      <TabBar
        level={2}
        label={fr ? "Catégories de succès" : "Achievement categories"}
        options={options}
        value={challengesFilter}
        onChange={setChallengesFilter}
      />
      {challengesFilter === "solo" && progressBadges?.length ? (
        <StampList badges={progressBadges} lang={lang} />
      ) : (
        <>
          <div className="badge-detail" aria-live="polite">
            <InvaderAvatar invaderId={selectedChallengeObj.id} color="var(--tvrs-blue)" size={36} />
            <div>
              <h3 className="tvrs-title">{challengeTitle}</h3>
              <p>{challengeDesc}</p>
              <small>{selectedStatus}</small>
            </div>
          </div>
          <BadgeGrid
            fr={fr}
            challenges={filteredChallenges}
            unlockedBadges={unlockedBadges}
            selected={selectedChallengeId}
            onSelect={setSelectedChallengeId}
          />
        </>
      )}
    </div>
  );
}
