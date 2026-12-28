import React, { useLayoutEffect, useRef } from "react";

import StampList from "../../components/StampList";
import Button from "../../components/ui/Button";
import Dialog, { DialogTitle } from "../../components/ui/Dialog";
import PanelCloseButton from "../../components/ui/PanelCloseButton";
import Pressable from "../../components/ui/Pressable";
import { countryDataMap } from "../../data/gameData";
import { Details } from "../Review";
import { level, nameOf } from "../solo";
import { masteryBonus, points, sum } from "./progress";
import { Steps } from "./ProgressView";

export function Album({ badges, close }) {
  return (
    <Dialog variant="sheet" className="lab-review" onClose={close}>
      <header className="tvrs-panel-head">
        <DialogTitle>Succès de la partie</DialogTitle>
        <PanelCloseButton label="Fermer" onClick={close} />
      </header>
      <StampList badges={badges} />
    </Dialog>
  );
}

export function Notebook({ rows, open, close, lang }) {
  return (
    <Dialog variant="sheet" className="lab-review" onClose={close}>
      <header className="tvrs-panel-head">
        <DialogTitle>
          {rows.length} pays · {sum(rows)} pts
        </DialogTitle>
        <PanelCloseButton label="Fermer" onClick={close} />
      </header>
      <p>Touche un pays trouvé pour le compléter.</p>
      <span className="tvrs-meta">Pays +10 · Défi +1 · Maîtrise +2</span>
      {rows.map((r) => (
        <Button variant="ghost" key={r.id} onClick={() => open(r.id)}>
          <Steps row={r} /> {nameOf(r.id, lang)} · {level(r)}/{r.steps.length}
        </Button>
      ))}
    </Dialog>
  );
}

function Record({ id, row, lang, select }) {
  const flag = countryDataMap[id]?.iso2;
  return (
    <Pressable className="maps-record" onClick={() => select(id)}>
      <span>
        {flag && <img loading="lazy" alt="" width="26" src={`/flags/${flag.toLowerCase()}.svg`} />}
      </span>
      <span>
        {nameOf(id, lang)}
        <small>
          {row ? points(row) : 0} {row ? "pts" : "pt"}
        </small>
      </span>
      {row ? <Steps row={row} /> : null}
    </Pressable>
  );
}

export function RecordList({
  selected,
  select,
  wrong,
  ids,
  missing,
  position,
  reviewCountries,
  lang,
  byId,
  setReview,
}) {
  const row = byId.get(selected);
  const items = [...ids, ...missing];
  const list = useRef(null);
  useLayoutEffect(() => {
    if (selected) return;
    const node = list.current;
    node.scrollTop = position.current;
    return () => {
      position.current = node.scrollTop;
    };
  }, [selected, position]);
  const entry = countryDataMap[selected];

  return (
    <div ref={list} className="print-list maps-records">
      {selected ? (
        <>
          {!row && (
            <div className="maps-missing">
              <img alt="" width="62" src={`/flags/${entry.iso2.toLowerCase()}.svg`} />
              <div>
                Non trouvé · 0 pt<small>{entry.capital_fr || entry.capital}</small>
              </div>
            </div>
          )}
          {wrong[selected] && <p>Ta réponse · {wrong[selected]}</p>}
          {row && <Details row={row} bonus={masteryBonus} retry={(step) => setReview([step])} />}
          {row && wrong[selected] && (
            <Button variant="ghost" onClick={() => reviewCountries([selected])}>
              Revoir ce pays
            </Button>
          )}
        </>
      ) : (
        <>
          {items.map((id) => (
            <Record key={id} {...{ id, lang, select }} row={byId.get(id)} />
          ))}
        </>
      )}
    </div>
  );
}
