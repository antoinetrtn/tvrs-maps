import "./AccountTools.css";

import React from "react";

import { useTranslation } from "../config/i18n";
import AccountSticker from "./AccountSticker";
import InvaderAvatar from "./InvaderAvatar";
import IconButton from "./ui/IconButton";
import { BarAction } from "./ui/Navigation";
import NavigationIcon from "./ui/NavigationIcon";

export function ProfileSticker({ avatarId }) {
  return (
    <span className="profile-sticker" aria-hidden="true">
      <AccountSticker />
      <InvaderAvatar invaderId={avatarId} color="var(--tvrs-brand)" size={22} />
    </span>
  );
}

export default function AccountTools({ actions, lang, userProfile, dock }) {
  const t = useTranslation(lang);
  return (
    <div className={dock ? "tvrs-dock-group maps-tools" : "lab-tools maps-tools"}>
      {dock ? (
        <IconButton
          variant="ghost"
          className="tvrs-dock-item"
          label={t("settings")}
          data-tip={t("settings")}
          title={null}
          aria-haspopup="dialog"
          onClick={actions.settings}
        >
          <NavigationIcon name="settings" />
        </IconButton>
      ) : (
        <BarAction aria-haspopup="dialog" onClick={actions.settings}>
          {t("settings")}
        </BarAction>
      )}
      <IconButton
        className={dock ? "maps-star tvrs-dock-item" : "maps-star"}
        variant="ghost"
        label={t("profile")}
        title={dock ? null : undefined}
        data-tip={dock ? t("profile") : undefined}
        aria-haspopup="dialog"
        onClick={actions.profile}
      >
        <ProfileSticker avatarId={userProfile?.avatarId} />
      </IconButton>
    </div>
  );
}
