export function actions(run, props, t, atlas) {
  const { view, setView, quiz, missed, review, advance, retry } = run;
  const {
    lang,
    globe: { mode },
  } = props;
  const fr = lang === "fr";
  if (props.progress && view === "score")
    return [fr ? "Détail par pays" : "Country list", () => setView("groups")];
  if (props.progress && view === "groups") {
    const { errors, retry, missing, selected } = props.progress;
    const target = selected && atlas.items.find((c) => c.key === selected);
    if (target && missing.includes(selected))
      return [fr ? "Réviser ce pays" : "Study country", () => review([target])];
    if (!selected && !errors.length && !props.progress.wrong.length && missing.length)
      return [fr ? "Réviser ces pays" : "Study countries", () => review(atlas.missed)];
    if (errors.length) return [fr ? "Réviser mes erreurs" : "Review mistakes", retry];
    if (props.progress.wrong.length)
      return [
        fr ? "Réviser mes erreurs" : "Review mistakes",
        () =>
          review(
            props.progress.wrong.map((id) => atlas.items.find((c) => c.key === id)).filter(Boolean)
          ),
      ];
    return [t("play_again"), props.onReplay];
  }
  if (view === "score") {
    const regional = mode === "departments" || mode === "us_states";
    return [regional ? (fr ? "Détail" : "Details") : "Continents", () => setView("groups")];
  }
  if (view === "groups") {
    if (!missed.length) return [t("play_again"), props.onReplay];
    return [(fr ? "Revoir · " : "Review · ") + missed.length, () => review(missed)];
  }
  if (view === "finish") {
    const perfect = quiz.solved.size === quiz.list.length;
    if (perfect) return [t("play_again"), props.onReplay];
    return [fr ? "Revoir les erreurs" : "Retry mistakes", retry];
  }
  const last = quiz.index + 1 === quiz.list.length;
  const next = last ? t("back_to_results") : t("next");
  return [quiz.answer ? next : fr ? "Passer" : "Skip", advance];
}
