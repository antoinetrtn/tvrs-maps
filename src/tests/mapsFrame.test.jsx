import { act, cleanup, fireEvent, render, renderHook } from "@testing-library/react";
import React, { useContext } from "react";
import { afterEach, expect, it, vi } from "vitest";

import MapsFrame from "../maps/MapsFrame";
import MapsSession from "../maps/MapsSession";
import { advance, startCountry } from "../maps/play/progress";
import { useCountryAction } from "../maps/play/useCountryAction";
import { stageColor } from "../maps/play/useInk";
import { RoundContext } from "../maps/round";

const capture = vi.hoisted(() => vi.fn());
vi.mock("../components/GameSessionView", () => ({
  default: (props) => {
    capture(props);
    return null;
  },
}));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  localStorage.clear();
});
it("peint uniquement en Solo et enregistre chaque fin de partie une seule fois", () => {
  const globeProps = {
    lang: "fr",
    mode: "countries",
    selectedCountry: "Belgium",
    onCountrySelect: vi.fn(),
  };
  const hudProps = { foundList: ["France", "Canada"], lang: "fr", extInputRef: { current: null } };
  let round;
  function Session({ done, training }) {
    round = useContext(RoundContext);
    return (
      <MapsSession
        screen="game"
        globeProps={globeProps}
        hudProps={hudProps}
        endScreenProps={{ isTraining: training }}
        showEndScreen={done}
      />
    );
  }
  const view = render(
    <MapsFrame profileId="a">
      <Session />
    </MapsFrame>
  );
  const latest = () => capture.mock.lastCall[0];
  act(() => round.begin());
  expect(latest().globeProps.conquestOverlay.colors.France).toBe(
    stageColor(startCountry("France", "fr"))
  );
  expect(latest().globeProps.conquestOverlay.quietFocusId).toBe("Belgium");
  expect(latest().hudProps.countryPrompt.props.row.id).toBe("Canada");
  act(() => round.onWrong("Spain", "Brésil"));
  view.rerender(
    <MapsFrame profileId="a">
      <Session done />
    </MapsFrame>
  );
  expect(latest().endScreenProps.progress.wrong).toEqual(["Spain"]);
  expect(round.games.map((g) => g.score)).toEqual([20]);
  view.rerender(
    <MapsFrame profileId="a">
      <Session done />
    </MapsFrame>
  );
  expect(round.games).toHaveLength(1);
  expect(JSON.parse(localStorage.getItem("tvrs-maps-stamps:a"))[1]).toBe(2);
  view.rerender(
    <MapsFrame profileId="a">
      <Session training />
    </MapsFrame>
  );
  act(() => round.begin());
  expect(round.wrong).toEqual({});
  expect(latest().globeProps).toBe(globeProps);
  expect(latest().endScreenProps.progress).toBeUndefined();
  view.unmount();
  render(
    <MapsFrame profileId="a">
      <Session training />
    </MapsFrame>
  );
  expect(round.best[1].count).toBe(2);
});
it("ouvre le défi au toucher et retire le bilan compact après Échap, second toucher ou expiration", () => {
  vi.useFakeTimers();
  let done = startCountry("Japan", "fr");
  for (const step of done.steps.slice(1)) done = advance(done, step.answer);
  const rows = [done, startCountry("France", "fr")];
  const globe = { onCountrySelect: vi.fn(), perfProfile: { maxLabels: 12 } };
  const hook = renderHook(() => useCountryAction(true, { rows, inCombo: false, globe }, 1));
  const tap = (id) => act(() => hook.result.current.globe.onCountrySelect(id));
  tap("France");
  expect(globe.onCountrySelect).toHaveBeenCalledWith("France");
  tap("Japan");
  expect(hook.result.current.row).toBe(done);
  expect(hook.result.current.globe.perfProfile.maxLabels).toBe(0);
  fireEvent.keyDown(document, { key: "Escape" });
  expect(hook.result.current.row).toBeFalsy();
  tap("Japan");
  tap("Japan");
  expect(hook.result.current.row).toBeFalsy();
  tap("Japan");
  act(() => vi.advanceTimersByTime(5500));
  expect(hook.result.current.globe.perfProfile).toBe(globe.perfProfile);
  expect(globe.onCountrySelect).toHaveBeenCalledTimes(1);
});
