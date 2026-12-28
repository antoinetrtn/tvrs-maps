import React, { useContext, useMemo } from "react";

import AccountTools from "../components/AccountTools";
import HomeScreen from "../components/HomeScreen";
import HomeScreenCategoryCarousel from "../components/HomeScreenCategoryCarousel";
import { geo, modes } from "./modes";
import { modeList, RoundContext } from "./round";

export default function MapsHome(props) {
  const { mode, setMode, best } = useContext(RoundContext);
  const { lang, userProfile, onOpenConquest, setHomeMode, onStartGame } = props;
  const multi = Boolean(onOpenConquest);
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
      renderTools={(actions) => <AccountTools {...{ actions, lang, userProfile }} />}
    >
      <div data-globe-frame="wide" className="maps-viewfinder" aria-hidden="true" />
      <div className="home-stage-container tvrs-fade">
        <HomeScreenCategoryCarousel
          {...props}
          items={items}
          homeMode={mode}
          setHomeMode={choose}
          onOpenConquest={onOpenConquest}
          onStartGame={play}
        />
      </div>
    </HomeScreen>
  );
}
