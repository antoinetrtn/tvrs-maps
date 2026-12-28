import React from "react";

import Quiz from "../maps/play/Quiz";

// Orders and number ranges keep their server-defined slider / ordering controls.
export function LiveQuiz({ hud, lang, challenge, onAnswer, onCancel }) {
  const titles =
    lang === "en"
      ? { capital: "Capital", flag: "Flag", knowledge: "General knowledge" }
      : { capital: "Capitale", flag: "Drapeau", knowledge: "Culture G" };
  const step = { ...challenge, title: titles[challenge.kind] };
  const row = { id: challenge.country_id, steps: [step], attempts: [] };
  return (
    <Quiz
      {...{ lang, step, row, onAnswer, onCancel }}
      viewport={hud.viewport}
      isKeyboardMode={hud.isKeyboardMode}
    />
  );
}
