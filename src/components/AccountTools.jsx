import "./AccountTools.css";

import React from "react";

import { useTranslation } from "../config/i18n";
import AccountSticker from "./AccountSticker";
import InvaderAvatar from "./InvaderAvatar";
import IconButton from "./ui/IconButton";
import { BarAction } from "./ui/Navigation";

export function ProfileSticker({ avatarId }) {
  return (
    <span className="profile-sticker" aria-hidden="true">
      <AccountSticker />
      <InvaderAvatar invaderId={avatarId} color="var(--tvrs-brand)" size={22} />
    </span>
  );
}

export default function AccountTools({ actions, lang, userProfile }) {
  const t = useTranslation(lang);
  return (
    <div className="lab-tools maps-tools">
      <BarAction aria-haspopup="dialog" onClick={actions.settings}>
        {t("settings")}
      </BarAction>
      <IconButton
        className="maps-star"
        variant="ghost"
        label={t("profile")}
        aria-haspopup="dialog"
        onClick={actions.profile}
      >
        <ProfileSticker avatarId={userProfile?.avatarId} />
      </IconButton>
    </div>
  );
}
