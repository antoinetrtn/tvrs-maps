import { Check } from "pixelarticons/react";
import React, { useEffect, useRef, useState } from "react";

import { BottomHudBar } from "../../components/GameHUD";
import { MapPill } from "../../components/ui/MapPill";
import NavigationIcon from "../../components/ui/NavigationIcon";
import Pressable from "../../components/ui/Pressable";
import { useTranslation } from "../../config/i18n";
import { countryDataMap } from "../../data/gameData";
import useAnswerCombobox from "../../hooks/useAnswerCombobox";
import { nameOf, pending } from "../solo";
import { points } from "./progress";
import { Steps } from "./ProgressView";

const empty = [];
const shortcut = (index) => String.fromCharCode(65 + index);
const answerForKey = (options, key) =>
  options.find((_, i) => shortcut(i) === key.toUpperCase() || String(i + 1) === key);

export function Upgrade({ row, id = row?.id, lang, open }) {
  if (!id || (row && pending(row) < 0)) return null;
  const action = lang === "en" ? "Level up" : "Monter";
  return (
    <Pressable
      className="maps-upgrade"
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => open(id)}
    >
      <MapPill>
        <span aria-hidden="true">+</span>
        <span>
          {action} {nameOf(id, lang)}
        </span>
      </MapPill>
    </Pressable>
  );
}
function Choices({ step, value, setValue, lang }) {
  const flag = step.kind === "flag";
  return (
    <div
      className={flag ? "quiz-flags" : "quiz-options"}
      role="group"
      aria-label={step.title}
      data-choices={step.options.length}
      style={{ "--choices": step.options.length }}
    >
      {step.options.map((option, i) => (
        <Pressable
          key={option}
          onMouseDown={(e) => e.preventDefault()}
          aria-keyshortcuts={`${shortcut(i)} ${i + 1}`}
          aria-pressed={option === value}
          onClick={() => setValue(option)}
        >
          <small aria-hidden="true">{shortcut(i)}</small>
          {flag ? (
            <img
              src={`/flags/${option.toLowerCase()}.svg`}
              alt={`${lang === "en" ? "Flag" : "Drapeau"} ${i + 1}`}
            />
          ) : (
            option
          )}
          {option === value && (
            <span className="quiz-tick">
              <Check width={18} height={18} aria-hidden="true" />
            </span>
          )}
        </Pressable>
      ))}
    </div>
  );
}

export default function Quiz({ row, step, lang, viewport, isKeyboardMode, onAnswer, onCancel }) {
  const t = useTranslation(lang);
  const ref = useRef(null);
  const [field, setField] = useState({});
  const value = field.kind === step?.kind ? (field.value ?? "") : "";
  const setValue = (val) => setField({ kind: step.kind, value: val });
  const capital = step?.kind === "capital";
  const choice = step?.kind === "flag" || step?.answer_type === "choice";
  const typed = step && !choice;
  const box = useAnswerCombobox({
    mode: "capitals",
    lang,
    countryDataMap,
    foundList: empty,
    onEnter: onAnswer,
    inputRef: ref,
    compactSuggestions: true,
    t,
  });
  const answer = capital ? box.inputProps.value : value;
  const send = () => {
    if (capital && box.activeIndex >= 0 && box.inputProps["aria-expanded"])
      box.choose(box.activeIndex);
    else if (answer.trim()) onAnswer(answer.trim());
  };
  useEffect(() => {
    if (typed) ref.current?.focus({ preventScroll: true });
  }, [typed]);
  useEffect(() => {
    function handleKey(e) {
      if (e.key === "Escape") return onCancel();
      if (!choice || e.metaKey || e.ctrlKey || e.altKey || e.isComposing || e.defaultPrevented)
        return;
      // Reopening a country directly on a choice does not raise the software keyboard.
      // Hardware keys still work if there is no focused field.
      if (e.target !== document.body && e.target !== document && e.target !== ref.current) return;
      if (e.key === "Enter" && value) {
        e.preventDefault();
        onAnswer(value);
        return;
      }
      const option = answerForKey(step.options, e.key);
      if (option) {
        e.preventDefault();
        setField({ kind: step.kind, value: option });
      }
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [onCancel, choice, step, value, onAnswer]);
  const combobox = capital
    ? {
        ...box,
        inputProps: {
          ...box.inputProps,
          onKeyDown: (e) => {
            if (e.key !== "Enter") return box.inputProps.onKeyDown(e);
            if (e.nativeEvent?.isComposing || e.keyCode === 229) return;
            e.preventDefault();
            send();
          },
        },
      }
    : {
        suggestions: [],
        inputProps: choice
          ? {
              value: "",
              onChange: (e) => {
                const option = answerForKey(step.options, e.target.value.trim().slice(-1));
                if (option) setValue(option);
              },
            }
          : { value, onChange: (e) => setValue(e.target.value) },
      };
  const name = nameOf(row.id, lang);
  const en = lang === "en";
  const title = step?.mode === "steal" ? `${en ? "Steal" : "Vol"} · ${name}` : name;
  const prompt = (
    <div className="maps-question maps-combo" data-complete={!step}>
      <div className="combo-heading">
        <Steps row={row} active={step?.kind} currentOnly={Boolean(step)} />
        <div className="combo-title" aria-live="polite">
          {step && !step.prompt && <em key={step.kind}>{step.title}</em>}
          <span className="combo-name">{title}</span>
        </div>
        {!step && <strong>{points(row)} pts</strong>}
        <Pressable
          className="combo-next"
          onMouseDown={(e) => e.preventDefault()}
          onClick={onCancel}
        >
          <span>{en ? "Next country" : "Pays suivant"}</span> <NavigationIcon name="forward" />
        </Pressable>
      </div>
      {step?.prompt && (
        <p key={step.kind} aria-live="polite" className="quiz-fact">
          {step.prompt}
        </p>
      )}
    </div>
  );
  if (!step)
    return (
      <BottomHudBar
        {...{ viewport, isKeyboardMode, combobox, t, prompt }}
        mode="countries"
        promptOnly
      />
    );
  const options = choice ? <Choices {...{ step, value, setValue, lang }} /> : null;
  return (
    <BottomHudBar
      {...{ viewport, isKeyboardMode, combobox, t, prompt, options }}
      mode="countries"
      compactSuggestions
      keepField
      input={{ ref, islandClass: choice ? "quiz-shortcut" : "input-island" }}
      inputLabel={
        choice
          ? `${step.title} · ${step.options.map((_, i) => shortcut(i)).join(", ")}`
          : step.title
      }
      placeholderText={en ? "Answer…" : "Réponse…"}
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
      nav={{
        isFocusedCountry: true,
        hideBack: true,
        icon: <Check aria-hidden="true" />,
        confirm: en ? "Confirm" : "Valider",
        disabled: !answer.trim(),
        onNavigateFocus: send,
      }}
    />
  );
}
