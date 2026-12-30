import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import React, { Suspense, useRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import ResultAtlas from "../components/atlas/ResultAtlas";
import { useAtlasTrail } from "../components/atlas/useAtlasTrail";
import { countryDataMap } from "../data/gameData";
import { Notebook } from "../maps/play/GameSheets";
import { advance, startCountry } from "../maps/play/progress";
import { useReport } from "../maps/play/Report";

// JSDOM has no painted polygons. Keep the actual atlas, history, grading and
// dialogs, replacing only the renderer's answer to a hit test.
const pick = vi.hoisted(() => vi.fn());
vi.mock("../components/atlas/usePrint", () => ({ usePrint: () => ({ pick }) }));

const country = (id) => startCountry(id, "fr");
const france = country("France");
const mastered = france.steps.slice(1).reduce((row, step) => advance(row, step.answer), france);
const missedFlag = france.steps[2].options.find((flag) => flag !== "FR");
const mistakes = ["Lyon", missedFlag, "Manet"].reduce(advance, france);
const globe = { mode: "countries", countriesData: [] };
const count = Object.keys(countryDataMap).length;
const initialState = history.state;

function Report({ rows, wrong = {}, opponent, run = 1, onReplay }) {
  const { panel, dialog } = useReport(rows, "fr", run, opponent, wrong);
  const seen = useRef(true);
  return (
    <Suspense fallback={null}>
      <ResultAtlas
        lang="fr"
        foundList={rows.map((row) => row.id)}
        totalCountries={count}
        gameDuration={900}
        timeLeft={0}
        globe={globe}
        activeDataMap={countryDataMap}
        seen={seen}
        progress={panel}
        onReplay={onReplay}
      />
      {dialog}
    </Suspense>
  );
}

const click = (name) => fireEvent.click(screen.getByRole("button", { name }));
const escape = () => fireEvent.keyDown(document, { key: "Escape" });
const sheet = () => document.querySelector(".maps-records");
const records = () => Array.from(sheet().querySelectorAll(".maps-record"));
async function list() {
  click(/Détail par pays/);
  await waitFor(() => expect(sheet()).toBeTruthy());
}
function pickCountry(key) {
  pick.mockReturnValueOnce(key ? { key } : undefined);
  fireEvent.pointerUp(document.querySelector(".print-slot"));
}
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  pick.mockReset();
  history.replaceState(initialState, "");
});

describe("Bilan Solo", () => {
  it("affiche les niveaux du carnet en cours de jeu et permet de reprendre un pays", () => {
    const open = vi.fn();
    const close = vi.fn();
    render(<Notebook rows={[mastered, country("Japan")]} lang="fr" open={open} close={close} />);
    const notebook = screen.getByRole("dialog", { name: "2 pays · 25 pts" });
    expect(within(notebook).getByText(/France · 4\/4/)).toBeTruthy();
    expect(within(notebook).getByText(/Maîtrise \+2/)).toBeTruthy();
    click(/Japon · 1\/4/);
    expect(open).toHaveBeenCalledWith("Japan");
    click("Fermer");
    expect(close).toHaveBeenCalledOnce();
  });

  it("distingue le score, l’adversaire et les timbres puis réinitialise l’album à la partie suivante", async () => {
    const { rerender } = render(
      <Report rows={[mastered]} opponent={{ name: "Noor", score: 24 }} />
    );
    expect(screen.getByText("15 pts")).toBeTruthy();
    expect(screen.getByText("Noor · 24 pts")).toBeTruthy();
    click(/2\/6 succès/);
    const album = await screen.findByRole("dialog", { name: "Succès de la partie" });
    expect(within(album).getAllByText("✓")).toHaveLength(2);
    expect(within(album).getByText("15/100")).toBeTruthy();
    click("Fermer");
    expect(screen.queryByRole("dialog")).toBeNull();
    click(/2\/6 succès/);
    rerender(<Report rows={[]} run={2} />);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("0 pts")).toBeTruthy();
    expect(screen.getByText(/0\/6 succès/)).toBeTruthy();
    expect(screen.queryByText(/Noor/)).toBeNull();
  });

  it("trie par points puis par nom, conserve la position et revient de la fiche à la liste puis au score", async () => {
    history.replaceState({ from: "maps" }, "");
    const url = location.href;
    render(
      <Report
        rows={[country("Italy"), mastered, country("Germany")]}
        wrong={{ Germany: "Autriche" }}
      />
    );
    await list();
    expect(records()).toHaveLength(count);
    expect(
      records()
        .slice(0, 3)
        .map((record) => record.textContent)
    ).toEqual(["France15 pts", "Allemagne10 pts", "Italie10 pts"]);
    expect(
      records()
        .slice(3)
        .every((record) => record.textContent.endsWith("0 pt"))
    ).toBe(true);
    sheet().scrollTop = 218;
    fireEvent.click(records()[0]);
    expect(screen.getByRole("heading", { name: "France" })).toBeTruthy();
    expect(screen.getByText(/Maîtrise · \+2 pts/)).toBeTruthy();
    expect(screen.getByText("Monet")).toBeTruthy();
    expect(history.state).toMatchObject({ from: "maps", mapsAtlas: { id: "France" } });
    const depth = history.length;
    pickCountry("Germany");
    expect(history.length).toBe(depth);
    expect(location.href).toBe(url);
    expect(screen.getByText("Ta réponse · Autriche")).toBeTruthy();
    expect(screen.getAllByText("À découvrir")).toHaveLength(3);
    click("Revoir ce pays");
    expect(screen.getByText("Quel pays ?")).toBeTruthy();
    escape();
    expect(screen.getByRole("heading", { name: "Allemagne" })).toBeTruthy();
    click(/← Liste/);
    await waitFor(() => expect(sheet()?.scrollTop).toBe(218));
    expect(screen.getByRole("heading", { name: "Détail par pays" })).toBeTruthy();
    history.back();
    await waitFor(() => expect(sheet()).toBeNull());
    expect(screen.getByText("35 pts")).toBeTruthy();
    expect(history.state).toEqual({ from: "maps" });
  });

  it("ouvre un pays absent depuis le planisphère, montre sa capitale et le propose seul en révision", async () => {
    render(<Report rows={[france]} wrong={{ Japan: "Chine", inconnu: "ignoré" }} />);
    expect(screen.getByText(new RegExp(`${count - 1} à réviser`))).toBeTruthy();
    pickCountry("Japan");
    await screen.findByText("Non trouvé · 0 pt");
    expect(screen.getByRole("heading", { name: "Japon" })).toBeTruthy();
    expect(screen.getByText("Tokyo")).toBeTruthy();
    expect(screen.getByText("Ta réponse · Chine")).toBeTruthy();
    expect(sheet().querySelector("img").getAttribute("src")).toBe("/flags/jp.svg");
    click(/Réviser ce pays/);
    expect(screen.getByText(/1 \/ 1/)).toBeTruthy();
    click(/Japon/);
    expect(screen.getByText("Bien vu !")).toBeTruthy();
    escape();
    pickCountry(null);
    await waitFor(() => expect(records()).toHaveLength(count));
    click(/Réviser mes erreurs/);
    expect(screen.getByText(/1 \/ 1/)).toBeTruthy();
    click(/Passer/);
    expect(screen.getByText("Tokyo")).toBeTruthy();
  });

  it("révise les erreurs de capitale, de drapeau et de culture sans changer le score initial", async () => {
    render(<Report rows={[mistakes]} />);
    await list();
    // Wait for the real lazy modules before querying their accessible controls.
    await act(async () => {
      click(/Réviser mes erreurs/);
      await import("../maps/Review");
    });
    await screen.findByRole("dialog", { name: /Révision · 1\/3/ });
    fireEvent.change(screen.getByRole("textbox"), { target: { value: " pÁris " } });
    click("Valider");
    expect(screen.getByText("Bien joué !")).toBeTruthy();
    expect(screen.getByText("1 / 1 en révision")).toBeTruthy();
    click("Question suivante");
    const dialog = screen.getByRole("dialog");
    const flags = within(dialog).getAllByRole("radio");
    const choice = flags[france.steps[2].options.indexOf(missedFlag)];
    fireEvent.click(choice);
    expect(choice.getAttribute("aria-checked")).toBe("true");
    click("Valider");
    expect(screen.getByText("À retenir")).toBeTruthy();
    expect(dialog.querySelector("img").getAttribute("src")).toBe("/flags/fr.svg");
    await act(async () => {
      click("Question suivante");
      await import("../multiplayer/knowledge/ConquestKnowledgeAnswer.jsx");
    });
    fireEvent.click(await screen.findByRole("radio", { name: "Monet" }));
    click("Valider");
    expect(screen.getByText(france.steps[3].prompt)).toBeTruthy();
    expect(screen.getByText("2 / 3 en révision")).toBeTruthy();
    click("Retour au bilan");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(records()[0].textContent).toBe("France10 pts");
    fireEvent.click(records()[0]);
    expect(screen.getAllByText("À revoir")).toHaveLength(3);
    expect(screen.getByText("Ta réponse · Lyon")).toBeTruthy();
    expect(screen.getByText("Ta réponse · Manet")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Retenter" })[0]);
    expect(screen.getByRole("dialog", { name: "Révision · 1/1" })).toBeTruthy();
    escape();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("heading", { name: "France" })).toBeTruthy();
  });

  it("ne confond pas les pays jamais tentés, les erreurs de saisie et les étapes non jouées", async () => {
    const { rerender } = render(<Report rows={[france]} />);
    await list();
    click(/Réviser ces pays/);
    expect(screen.getByText(new RegExp(`1 / ${count - 1}`))).toBeTruthy();
    escape();
    fireEvent.click(records()[0]);
    const replay = vi.fn();
    rerender(<Report rows={[france]} onReplay={replay} />);
    click(/Rejouer/);
    expect(replay).toHaveBeenCalledOnce();
    rerender(<Report rows={[country("Japan")]} run={2} />);
    expect(screen.queryByRole("heading", { name: "France" })).toBeNull();
    expect(records()[0].textContent).toBe("Japon10 pts");
  });
});

it("retombe sur la navigation locale quand une fiche n’a pas d’historique de planisphère", () => {
  const select = vi.fn();
  const run = { view: "groups", setView: vi.fn(), back: vi.fn() };
  const { result, rerender, unmount } = renderHook(
    (selected) => useAtlasTrail(run, { select, selected }),
    { initialProps: "France" }
  );
  act(() => result.current.back());
  expect(select).toHaveBeenCalledWith(null);
  rerender(null);
  act(() => result.current.back());
  expect(run.back).toHaveBeenCalledOnce();
  select.mockClear();
  window.dispatchEvent(new PopStateEvent("popstate"));
  expect(select).not.toHaveBeenCalled();
  unmount();
});
