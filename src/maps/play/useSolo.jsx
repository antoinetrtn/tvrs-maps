import { Check } from "pixelarticons/react";
import React, { useEffect, useLayoutEffect, useMemo, useState } from "react";

import { showToast } from "../../components/ui/Toast";
import { level, mastered, nameOf, pending } from "../solo";
import { advance, catalog } from "./progress";
import Quiz, { Upgrade } from "./Quiz";
import { Notebook } from "./sheets";
import { useUpgradeOffer } from "./useCountryAction";

export function useSolo(active, { globeProps: globe, hudProps: hud }, run) {
  const [progress, setProgress] = useState({});
  const [current, select] = useState(null);

  const [list, setList] = useState(false);
  const { foundList, lang } = hud;
  const rows = useMemo(
    () => (active ? catalog(foundList, progress, lang, run - 1) : []),
    [active, foundList, progress, lang, run]
  );
  const selected = rows.find((r) => r.id === current);
  const i = selected ? pending(selected) : -1;
  const challenge = Boolean(selected);
  useEffect(() => {
    setProgress({});
    select(null);
    setList(false);
  }, [run, active]);
  const latest = foundList.at(-1);
  const offer = useUpgradeOffer(latest, challenge, run);

  useLayoutEffect(() => {
    if (active && !challenge && latest && !list)
      hud.extInputRef.current?.focus({ preventScroll: true });
  }, [active, challenge, latest, list, hud.extInputRef]);
  function open(id) {
    setList(false);
    const row = rows.find((r) => r.id === id);
    if (!row) {
      select(null);
      globe.onCountrySelect(id);
      return;
    }

    select(id);
  }
  const answer = (value) => {
    if (hud.isGameOver || hud.timeLeft <= 0) return;

    const next = advance(selected, value);
    setProgress((prev) => ({ ...prev, [current]: next }));
    const ok = next.attempts[i].ok;
    if (!ok || pending(next) < 0)
      showToast({
        message: ok
          ? mastered(next)
            ? "Pays maîtrisé · +3 pts"
            : `${nameOf(current, lang)} · ${level(next)}/${next.steps.length}`
          : "À revoir au bilan",
        tone: ok ? "success" : "error",
        duration: 1600,
      });
  };
  const perf = useMemo(() => ({ ...globe.perfProfile, maxLabels: 0 }), [globe.perfProfile]);
  return {
    rows,
    inCombo: challenge,
    hud: {
      ...hud,
      modeTitle: "Solo",
      countryPrompt: offer && <Upgrade key={latest} row={rows.at(-1)} lang={lang} open={open} />,
      confirmAnswer: <Check aria-hidden="true" />,
      hideAnswer: challenge,
      onInfo: () => setList(true),
    },
    globe: {
      ...globe,
      selectedCountry: challenge ? current : globe.selectedCountry,
      onCountrySelect: open,
      perfProfile: challenge ? perf : globe.perfProfile,
    },
    controls: (
      <>
        {list && (
          <React.Suspense fallback={null}>
            <Notebook {...{ rows, lang, open }} close={() => setList(false)} />
          </React.Suspense>
        )}
        {challenge && (
          <Quiz
            key={current}
            row={selected}
            step={selected.steps[i]}
            lang={lang}
            viewport={hud.viewport}
            isKeyboardMode={hud.isKeyboardMode}
            onCancel={() => select(null)}
            onAnswer={answer}
          />
        )}
      </>
    ),
  };
}
