import "./review.css";
import "../multiplayer/ConquestHud.css";

import React, { useState } from "react";

import Button from "../components/ui/Button";
import Dialog, { DialogTitle } from "../components/ui/Dialog";
import PanelCloseButton from "../components/ui/PanelCloseButton";
import { countryDataMap } from "../data/gameData";
import ConquestStealPanel from "../multiplayer/ConquestStealPanel";
import { conquestText } from "../multiplayer/conquestText";
import { accepts, describe, mastered, nameOf } from "./solo";
function Challenge({ step, lang, onAnswer, onCancel, cancel = "Passer" }) {
  return (
    <ConquestStealPanel
      challenge={step}
      countryName={(id) => nameOf(id, lang)}
      t={{
        ...conquestText(lang),
        stealOffer: lang === "fr" ? "Valider" : "Submit",
        stealCancel: cancel,
      }}
      lang={lang}
      onAnswer={onAnswer}
      onCancel={onCancel}
    />
  );
}

function Flag({ id }) {
  return (
    <img
      alt=""
      width="34"
      height="24"
      src={`/flags/${countryDataMap[id].iso2.toLowerCase()}.svg`}
    />
  );
}

export function Details({ row, retry, bonus = 15 }) {
  return (
    <div className="lab-details">
      {row.steps.map((step, i) => {
        const a = row.attempts[i];
        return (
          <div key={i}>
            <div className="lab-between">
              <strong>{step.title}</strong>
              <span className="tvrs-meta">
                {a?.ok ? `+${a.points} pts` : a ? "À revoir" : "À découvrir"}
              </span>
            </div>
            {step.prompt && <p>{step.prompt}</p>}
            {a && !a.ok && <p>Ta réponse · {describe(step, a.value)}</p>}
            <div className="lab-between">
              <span>
                {step.kind === "flag" ? <Flag id={row.id} /> : describe(step, step.answer)}
              </span>
              {i > 0 && (
                <Button size="sm" onClick={() => retry(step)}>
                  Retenter
                </Button>
              )}
            </div>
            {step.sourceUrl && (
              <a href={step.sourceUrl} target="_blank" rel="noreferrer">
                Source ↗
              </a>
            )}
          </div>
        );
      })}
      {mastered(row) && <p>✦ Maîtrise · +{bonus} pts</p>}
    </div>
  );
}

export function Review({ steps, close, lang }) {
  const [index, setIndex] = useState(0);
  const [value, setValue] = useState(null);
  const [solved, setSolved] = useState(0);
  const step = steps[index];
  return (
    <Dialog variant="sheet" className="lab-review" onClose={close}>
      <header className="tvrs-panel-head">
        <DialogTitle>
          Révision · {index + 1}/{steps.length}
        </DialogTitle>
        <PanelCloseButton label="Fermer" onClick={close} />
      </header>
      {value === null ? (
        <Challenge
          key={index}
          lang={lang}
          step={step}
          onCancel={close}
          cancel="Quitter"
          onAnswer={(v) => {
            if (accepts(step, v)) setSolved((n) => n + 1);
            setValue(v);
          }}
        />
      ) : (
        <>
          <h3 className="tvrs-title">{accepts(step, value) ? "Bien joué !" : "À retenir"}</h3>
          <p>
            {nameOf(step.country_id, lang)} · {step.title}
          </p>
          {step.prompt && <p>{step.prompt}</p>}
          <strong>
            {step.kind === "flag" ? <Flag id={step.country_id} /> : describe(step, step.answer)}
          </strong>
          <p>
            {solved} / {index + 1} en révision
          </p>
          <Button
            variant="primary"
            onClick={() => {
              if (index + 1 === steps.length) close();
              else {
                setIndex(index + 1);
                setValue(null);
              }
            }}
          >
            {index + 1 === steps.length ? "Retour au bilan" : "Question suivante"}
          </Button>
        </>
      )}
    </Dialog>
  );
}
