import React, { useEffect, useMemo, useRef, useState } from "react";

import Button from "../../components/ui/Button";
import { countryDataMap } from "../../data/gameData";
import { nameOf, targets } from "../solo";
import { mistakes, points, sum } from "./progress";
import { Album, RecordList, Review } from "./sheets";

export function useReport(rows, lang, run, opponent, wrong) {
  const [selected, select] = useState(null);
  const position = useRef(0);
  const [album, setAlbum] = useState(false);
  const [review, setReview] = useState(null);
  useEffect(() => {
    select(null);
    setReview(null);
    setAlbum(false);
    position.current = 0;
  }, [run]);
  const byId = useMemo(() => new Map(rows.map((r) => [r.id, r])), [rows]);

  const countries = Object.keys(wrong).filter((id) => countryDataMap[id]);
  const ids = [...byId.keys()].sort(
    (a, b) =>
      points(byId.get(b)) - points(byId.get(a)) ||
      nameOf(a, lang).localeCompare(nameOf(b, lang), lang)
  );
  const missing = useMemo(
    () =>
      Object.keys(countryDataMap)
        .filter((id) => !byId.has(id))
        .sort((a, b) => nameOf(a, lang).localeCompare(nameOf(b, lang), lang)),
    [byId, lang]
  );
  const errors = mistakes(rows);
  const score = sum(rows);
  const badges = targets(rows, score);
  const earned = badges.filter(({ count, goal }) => count >= goal).length;
  return {
    panel: {
      selected,
      select,
      errors,
      wrong: countries,
      has: (id) => Boolean(countryDataMap[id]),
      missing,
      retry: () => setReview(errors),
      title: selected ? nameOf(selected, lang) : "Détail par pays",
      summary: (
        <>
          <strong>{score} pts</strong>
          {opponent && (
            <span>
              {opponent.name} · {opponent.score} pts
            </span>
          )}
          {badges.length > 0 && (
            <Button variant="ghost" onClick={() => setAlbum(true)}>
              ✦ {earned}/{badges.length} succès
            </Button>
          )}
        </>
      ),
      list: (reviewCountries, open) => (
        <RecordList
          key={selected || "list"}
          {...{
            selected,
            select: open,
            position,
            wrong,
            ids,
            missing,
            reviewCountries,
            lang,
            byId,
            setReview,
          }}
        />
      ),
    },
    dialog: album ? (
      <Album badges={badges} close={() => setAlbum(false)} />
    ) : (
      review && <Review steps={review} lang={lang} close={() => setReview(null)} />
    ),
  };
}
