import React from "react";

import GlobeMap from "../globe/GlobeMapHost.jsx";
import useDesktopDock from "../hooks/useDesktopDock";
import GameHUD from "./GameHUD.jsx";

const EndScreen = React.lazy(() => import("./EndScreen.jsx"));
const ResultAtlas = React.lazy(() => import("./atlas/ResultAtlas.jsx"));
const GameDataPanel = React.lazy(() => import("./GameDataPanel.jsx"));

const GameSessionView = ({
  showEndScreen,
  gameDuration,
  award,
  dismissAward,
  onReplay,
  showHud,
  hudProps,
  globeProps,
  endScreenProps,
  gamePanelOpen,
  isMobileViewport,
  closePanel,
  panelProps,
}) => {
  const dock = useDesktopDock();
  const sceneRef = React.useRef(null);
  const seen = React.useRef(false);
  const [exploring, setExploring] = React.useState(false);
  const printing = showEndScreen && !endScreenProps?.isTraining && !exploring;
  React.useEffect(() => {
    if (!hudProps.isGameOver) {
      seen.current = false;
      setExploring(false);
    }
  }, [hudProps.isGameOver]);
  return (
    <>
      {showHud && <GameHUD {...hudProps} />}
      <GlobeMap
        {...globeProps}
        sceneRef={sceneRef}
        printing={printing}
        globeLightingEnabled
        isPanelOpen={gamePanelOpen}
      />
      {showEndScreen && (
        <React.Suspense fallback={null}>
          {endScreenProps.isTraining ? (
            <EndScreen {...endScreenProps} />
          ) : (
            <ResultAtlas
              {...endScreenProps}
              dock={dock}
              award={award}
              dismissAward={dismissAward}
              sceneRef={sceneRef}
              globe={globeProps}
              seen={seen}
              exploring={exploring}
              setExploring={setExploring}
              onReplay={onReplay}
              gameDuration={gameDuration}
              timeLeft={hudProps.timeLeft}
            />
          )}
        </React.Suspense>
      )}
      {gamePanelOpen && (
        <>
          {(isMobileViewport || panelProps?.variant === "overlay") && (
            <div
              className="tvrs-scrim panel-overlay open game-panel-overlay"
              onClick={closePanel}
              aria-hidden="true"
            />
          )}
          <React.Suspense fallback={null}>
            <GameDataPanel {...panelProps} />
          </React.Suspense>
        </>
      )}
    </>
  );
};

export default React.memo(GameSessionView);
