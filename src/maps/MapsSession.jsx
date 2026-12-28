import React, { useContext, useEffect, useMemo } from "react";

import GameSessionView from "../components/GameSessionView";
import { sum } from "./play/progress";
import { CountryAction } from "./play/ProgressView";
import { useReport } from "./play/Report";
import { useCountryAction } from "./play/useCountryAction";
import { stageColor } from "./play/useInk";
import { useSolo } from "./play/useSolo";
import { RoundContext } from "./round";
import { targets } from "./solo";
import { useShowcase } from "./useShowcase";
const sampleRows = [];
export default function MapsSession(props) {
  const { mode, run, wrong, setGames } = useContext(RoundContext);
  const { globeProps: globe, hudProps: hud } = props;
  const world =
    props.screen === "game" && globe.mode === "countries" && !props.endScreenProps.isTraining;
  const { scene, demoLabel } = useShowcase(globe, mode);
  const game = useSolo(world, props, run);

  const report = useReport(game.rows, globe.lang, run, game.opponent, wrong);
  const finished = props.showEndScreen;
  useEffect(() => {
    if (!world || !finished) return;
    const score = sum(game.rows);
    const record = {
      run,
      score,
      count: game.rows.length,
      opponent: game.opponent,
      badges: targets(game.rows, score),
    };
    setGames((prev) => (prev.some((g) => g.run === run) ? prev : [...prev, record]));
  }, [run, game.rows, game.opponent, world, finished, setGames]);
  const painting = world && !finished;
  const action = useCountryAction(painting, game, run);
  const data = world ? action.globe : scene;
  const overlay = useMemo(() => {
    if (!painting) return null;
    const source = data.conquestOverlay;
    const colors = { ...source?.colors },
      strokes = { ...source?.strokes };
    for (const row of game.rows) {
      colors[row.id] = stageColor(row);
      strokes[row.id] = stageColor(row, true);
    }
    return { ...source, colors, strokes, quietFocusId: data.selectedCountry };
  }, [painting, data.conquestOverlay, data.selectedCountry, game.rows]);

  return (
    <>
      <GameSessionView
        {...props}
        globeProps={painting ? { ...data, foundList: sampleRows, conquestOverlay: overlay } : data}
        showHud={props.showHud}
        showEndScreen={finished}
        hudProps={world ? game.hud : hud}
        endScreenProps={
          world
            ? { ...props.endScreenProps, foundList: game.hud.foundList, progress: report.panel }
            : props.endScreenProps
        }
      />
      {demoLabel}
      {painting && action.row && (
        <CountryAction
          key={action.row.id}
          row={action.row}
          lang={globe.lang}
          onSelect={action.open}
        />
      )}
      {painting && game.controls}
      {world && finished && <React.Suspense fallback={null}>{report.dialog}</React.Suspense>}
    </>
  );
}
