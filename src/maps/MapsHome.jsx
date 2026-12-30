import React, { useContext, useMemo } from "react";

import AccountTools from "../components/AccountTools";
import HomeScreen from "../components/HomeScreen";
import HomeScreenCategoryCarousel from "../components/HomeScreenCategoryCarousel";
import useDesktopDock from "../hooks/useDesktopDock";
import { geo, modes } from "./modes";
import { modeList, RoundContext } from "./round";

export default function MapsHome(props) {
  const { mode, setMode, best } = useContext(RoundContext);
  const { lang, userProfile, onOpenConquest, setHomeMode, onStartGame } = props;
  const multi = Boolean(onOpenConquest);
  const dock = useDesktopDock();
  const items = useMemo(() => modeList(modes, lang, multi), [lang, multi]);
  function choose(next) {
    setMode(next);
    setHomeMode(geo(next));
  }
  function play() {
    if (mode === "learn") onStartGame("learn", "countries");
    else onStartGame(geo(mode));
  }
  return (
    <HomeScreen
      {...props}
      progressBadges={best}
      dock={dock}
      renderTools={(actions) => <AccountTools {...{ actions, lang, userProfile, dock }} />}
    >
      {(dockTools) => (
        <>
          <div data-globe-frame="wide" className="maps-viewfinder" aria-hidden="true" />
          <div className={`home-stage-container ${dock ? "maps-launch" : "tvrs-fade"}`}>
            <HomeScreenCategoryCarousel
              {...props}
              items={items}
              homeMode={mode}
              setHomeMode={choose}
              onOpenConquest={onOpenConquest}
              onStartGame={play}
              dockTools={dockTools}
            />
          </div>
        </>
      )}
    </HomeScreen>
  );
}
