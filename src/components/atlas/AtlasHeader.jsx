import React from "react";

import Logo from "../Logo";
import { ModeIllustration } from "../ModeIllustration";
import ReplayButton from "../ReplayButton";
import Button from "../ui/Button";
import IconButton from "../ui/IconButton";
import MapsDock from "../ui/MapsDock";
import { MapsBack } from "../ui/Navigation";
import NavigationIcon from "../ui/NavigationIcon";

export default function AtlasHeader({
  stamp,
  opening,
  onReady,
  fr,
  t,
  score,
  backLabel,
  dock,
  onRestart,
  onExplore,
  onBack,
}) {
  const skip = fr ? "Passer" : "Skip";
  const action = opening ? skip : t("explore_globe");
  if (dock)
    return (
      <>
        <MapsDock className="maps-game-dock" aria-label="Maps">
          <MapsBack dock label={t("home")} onClick={onRestart} />
          <IconButton
            className="tvrs-dock-item"
            variant="ghost"
            title={null}
            label={action}
            data-tip={action}
            onClick={opening ? onReady : onExplore}
          >
            {opening ? <NavigationIcon name="forward" /> : <ModeIllustration modeKey="countries" />}
          </IconButton>
          {!opening && score && <ReplayButton dock label={backLabel} fr={fr} onClick={onBack} />}
          {!opening && !score && (
            <IconButton
              className="tvrs-dock-item"
              variant="ghost"
              title={null}
              label={backLabel}
              data-tip={backLabel}
              onClick={onBack}
            >
              <NavigationIcon name="previous" />
            </IconButton>
          )}
        </MapsDock>
        <small className="print-time">{stamp}</small>
      </>
    );
  return (
    <div className="print-head end-screen-actions">
      <Button className="print-brand" aria-label={t("home")} variant="primary" onClick={onRestart}>
        <Logo size="small" />
        Maps
      </Button>
      <small>{stamp}</small>
      {opening ? (
        <Button variant="ghost" onClick={onReady}>
          {skip}
        </Button>
      ) : (
        <Button variant="secondary" title={action} onClick={onExplore}>
          Globe ↗
        </Button>
      )}
    </div>
  );
}
