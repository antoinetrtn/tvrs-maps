import { Check } from "pixelarticons/react";
import React from "react";

import { BottomHudBar } from "../components/GameHUD";
import { useTranslation } from "../config/i18n";
import { Upgrade } from "./play/Quiz";
export default function ClaimInput({
  inputRef,
  answer,
  setAnswer,
  submit,
  hud,
  lang,
  row,
  country = row?.id,
  offer,
  countryClickRef,
}) {
  const t = useTranslation(lang);
  const navigate = (dir) => {
    if (dir === "next") return inputRef.current?.form?.requestSubmit();
    setAnswer("");
    inputRef.current?.focus();
  };
  return (
    <BottomHudBar
      t={t}
      viewport={hud.viewport}
      isKeyboardMode={hud.isKeyboardMode}
      mode="countries"
      combobox={{
        suggestions: [],
        inputProps: { value: answer, onChange: (e) => setAnswer(e.target.value) },
      }}
      input={{ ref: inputRef, islandClass: "input-island" }}
      prompt={
        !answer &&
        offer && (
          <Upgrade
            key={country}
            id={country}
            row={row}
            lang={lang}
            open={(id) => countryClickRef.current?.(id)}
          />
        )
      }
      inputLabel={lang === "en" ? "Country" : "Nom du pays"}
      placeholderText={lang === "en" ? "An unclaimed country…" : "Un pays libre…"}
      onSubmit={submit}
      nav={{
        isFocusedCountry: true,
        back: lang === "en" ? "Clear" : "Effacer",
        confirm: lang === "en" ? "Confirm" : "Valider",
        icon: <Check aria-hidden="true" />,
        disabled: !answer.trim(),
        onNavigateFocus: navigate,
      }}
    />
  );
}
