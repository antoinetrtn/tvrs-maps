import { fireEvent, render, screen, within } from "@testing-library/react";
import React from "react";
import { afterEach, expect, it, vi } from "vitest";

import GameHUD from "../components/GameHUD";
import { countryDataMap } from "../data/gameData";
import { advance, startCountry } from "../maps/play/progress";
import { CountryAction } from "../maps/play/ProgressView";
import Quiz, { Upgrade } from "../maps/play/Quiz";
import { dockViewport } from "./dockViewport";

dockViewport(false);

const viewport = { width: 384, height: 420, top: 0 };
const france = startCountry("France", "fr");
const flags = ["FR", "GB", "JP", "CN", "AR", "DE"];
const names = ["Paris", "Madrid", "Berlin", "Rome", "Dublin", "Lima"];
function attempt(step, lang = "fr") {
  const callbacks = { onAnswer: vi.fn(), onCancel: vi.fn() };
  render(
    <Quiz row={france} step={step} lang={lang} viewport={viewport} isKeyboardMode {...callbacks} />
  );
  return callbacks;
}
afterEach(() => vi.unstubAllGlobals());

it.each([2, 3, 4, 5, 6])("validates only the chosen answer among %i options", (count) => {
  const options = names.slice(0, count);
  const { onAnswer } = attempt({
    ...france.steps[3],
    title: "Culture G",
    prompt: "Quelle ville ?",
    answer_type: "choice",
    options,
  });
  const buttons = within(screen.getByRole("group", { name: "Culture G" })).getAllByRole("button");
  expect(buttons).toHaveLength(count);
  expect(screen.getByRole("button", { name: "Valider" }).disabled).toBe(true);
  const last = buttons.at(-1);
  const letter = "ABCDEF"[count - 1];
  fireEvent.keyDown(document, { key: letter, ctrlKey: true });
  fireEvent.keyDown(document, { key: letter, isComposing: true });
  expect(last.getAttribute("aria-pressed")).toBe("false");
  fireEvent.keyDown(document, { key: letter.toLowerCase() });
  expect(last.getAttribute("aria-pressed")).toBe("true");
  fireEvent.keyDown(document, { key: "1" });
  expect(last.getAttribute("aria-pressed")).toBe("false");
  expect(buttons[0].getAttribute("aria-pressed")).toBe("true");
  fireEvent.mouseDown(last);
  fireEvent.click(last);
  expect(onAnswer).not.toHaveBeenCalled();
  fireEvent.keyDown(document, { key: "Enter" });
  expect(onAnswer).toHaveBeenCalledExactlyOnceWith(options.at(-1));
});

it("accepts a sixth flag by mobile text input without revealing its name", () => {
  const { onAnswer, onCancel } = attempt(
    { ...france.steps[2], title: "Flag", mode: "steal", options: flags },
    "en"
  );
  const group = screen.getByRole("group", { name: "Flag" });
  expect(
    within(group)
      .getAllByRole("img")
      .map((img) => img.alt)
  ).toEqual(flags.map((_, i) => `Flag ${i + 1}`));
  const input = screen.getByRole("textbox", { name: "Flag · A, B, C, D, E, F" });
  fireEvent.change(input, { target: { value: "f" } });
  expect(within(group).getByRole("button", { name: "Flag 6", pressed: true })).toBeTruthy();
  fireEvent.change(input, { target: { value: "5" } });
  expect(within(group).getByRole("button", { name: "Flag 5", pressed: true })).toBeTruthy();
  expect(screen.getByText("Steal · France")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
  expect(onAnswer).toHaveBeenCalledExactlyOnceWith("AR");
  fireEvent.keyDown(document, { key: "Escape" });
  expect(onCancel).toHaveBeenCalledOnce();
});

it("submits a typed culture answer only when nonempty", () => {
  const { onAnswer } = attempt({
    ...france.steps[3],
    prompt: "Qui a peint les Nymphéas ?",
    answer_type: "text",
    title: "Culture G",
  });
  const field = screen.getByRole("textbox", { name: "Culture G" });
  fireEvent.submit(field.form);
  expect(onAnswer).not.toHaveBeenCalled();
  fireEvent.change(field, { target: { value: " Monet " } });
  fireEvent.submit(field.form);
  expect(onAnswer).toHaveBeenCalledExactlyOnceWith("Monet");
});

it("leaves composition alone and accepts a capital by keyboard or validation button", () => {
  const { onAnswer, onCancel } = attempt(france.steps[1]);
  const field = screen.getByRole("combobox", { name: "Capitale" });
  fireEvent.change(field, { target: { value: "Paris" } });
  fireEvent.keyDown(field, { key: "Enter", isComposing: true });
  expect(onAnswer).not.toHaveBeenCalled();
  fireEvent.keyDown(field, { key: "Enter" });
  expect(onAnswer).toHaveBeenCalledExactlyOnceWith("Paris");
  const next = screen.getByRole("button", { name: "Pays suivant" });
  fireEvent.mouseDown(next);
  fireEvent.click(next);
  expect(onCancel).toHaveBeenCalledOnce();
});

it("keeps country navigation until an answer is typed and hides the upgrade while writing", () => {
  const onEnter = vi.fn().mockReturnValue(true);
  const onNavigateFocus = vi.fn(),
    open = vi.fn();
  const props = {
    viewport,
    mode: "countries",
    lang: "fr",
    score: 1,
    totalPossible: 236,
    timeLeft: 620,
    foundList: ["France"],
    selectedCountry: "Belgium",
    isFocusedCountry: true,
    countryDataMap,
    onEnter,
    onNavigateFocus,
    confirmAnswer: <span>✓</span>,
    countryPrompt: <Upgrade row={france} lang="fr" open={open} />,
  };
  const view = render(<GameHUD {...props} />);
  const offer = screen.getByRole("button", { name: "Monter France" });
  fireEvent.mouseDown(offer);
  fireEvent.click(offer);
  expect(open).toHaveBeenCalledExactlyOnceWith("France");
  fireEvent.click(view.container.querySelector(".next-btn"));
  expect(onNavigateFocus).toHaveBeenCalledExactlyOnceWith("next");
  const field = screen.getByRole("combobox");
  expect(fireEvent.submit(field.form)).toBe(false);
  expect(onEnter).not.toHaveBeenCalled();
  fireEvent.change(field, { target: { value: "Belgique" } });
  expect(screen.queryByText("Monter France")).toBeNull();
  expect(screen.getByRole("option", { name: "Belgique", selected: false })).toBeTruthy();
  const confirm = screen.getByRole("button", { name: "Valider" });
  expect(fireEvent.mouseDown(confirm)).toBe(false);
  fireEvent.click(confirm);
  expect(onEnter).toHaveBeenCalledExactlyOnceWith("Belgique");
  expect(screen.queryByRole("listbox")).toBeNull();
  view.rerender(
    <GameHUD
      {...props}
      score={2}
      lang="en"
      countryPrompt={<Upgrade row={france} lang="en" open={open} />}
    />
  );
  expect(screen.getByRole("button", { name: "Level up France" })).toBeTruthy();
  fireEvent.change(field, { target: { value: "Belgium" } });
  expect(screen.getByRole("button", { name: "Confirm" })).toBeTruthy();
  expect(fireEvent.submit(field.form)).toBe(false);
  expect(onEnter).toHaveBeenLastCalledWith("Belgium");
});

it("shows earned stickers on completion only and supports returning from a country marker", () => {
  let row = france;
  for (const step of france.steps.slice(1)) row = advance(row, step.answer);
  const onCancel = vi.fn();
  const root = render(<Quiz row={row} lang="fr" viewport={viewport} onCancel={onCancel} />);
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(screen.getAllByRole("img")).toHaveLength(4);
  expect(screen.getByText("15 pts")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Pays suivant" }));
  expect(onCancel).toHaveBeenCalledOnce();
  root.rerender(<Upgrade row={row} lang="fr" open={vi.fn()} />);
  expect(screen.queryByRole("button")).toBeNull();
  const onSelect = vi.fn();
  const globe = {
    camera: () => ({ position: { x: 0, y: 300, z: 200 } }),
    renderer: () => ({ domElement: document.body }),
    getScreenCoords: () => ({ x: 128, y: 205 }),
  };
  vi.stubGlobal("__TVRS_GLOBE_EL__", globe);
  root.rerender(<CountryAction row={row} lang="fr" onSelect={onSelect} />);
  const pin = screen.getByRole("button", { name: "France · 15 pts" });
  expect(pin.style.transform).toContain("128px");
  fireEvent.mouseDown(pin);
  fireEvent.click(pin);
  expect(onSelect).toHaveBeenCalledOnce();
});
