import React from "react";

import Button from "./ui/Button";

/** Footer of the profile form: save button + (optional) sign-out link. */
export default function ProfileFooter({ t, disabled, isSaving, showSignOut, onSignOut }) {
  const saveLabel = isSaving ? t("saving") : t("save_profile");

  return (
    <div className="profile-sticky-footer" data-tvrs-actions="">
      <Button type="submit" variant="primary" disabled={disabled} className="tvrs-inverse">
        {saveLabel}
      </Button>

      {showSignOut && (
        <div className="profile-signout-wrapper">
          <Button variant="ghost" size="sm" className="profile-signout-link" onClick={onSignOut}>
            {t("auth_sign_out")}
          </Button>
        </div>
      )}
    </div>
  );
}
