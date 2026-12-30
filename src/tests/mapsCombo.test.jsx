import { fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { expect, it, vi } from "vitest";

import { useSolo } from "../maps/play/useSolo";

it("enchaîne la capitale et le drapeau sans avancer avant validation, puis reprend le pays", () => {
  const hudProps = {
    foundList: [],
    lang: "fr",
    timeLeft: 600,
    viewport: { width: 360, height: 720 },
    extInputRef: { current: null },
  };
  const globeProps = { selectedCountry: "Belgium", onCountrySelect: vi.fn() };
  let view;
  function Round() {
    view = useSolo(true, { hudProps, globeProps }, 1);
    return (
      <>
        {view.controls}
        <button type="button" onClick={() => view.globe.onCountrySelect("France")}>
          Reprendre
        </button>
      </>
    );
  }
  const root = render(<Round />);
  hudProps.foundList = ["France"];
  root.rerender(<Round />);
  expect(view.globe.selectedCountry).toBe("Belgium");
  expect(view.inCombo).toBe(false);
  expect(view.hud.countryPrompt.props.row.id).toBe("France");
  fireEvent.click(screen.getByText("Reprendre"));
  expect(view.globe.selectedCountry).toBe("France");
  const capital = screen.getByRole("combobox", { name: "Capitale" });
  expect(screen.getByText("Capitale").textContent).toBe("Capitale");
  expect(root.container.querySelectorAll(".maps-question .maps-steps > span")).toHaveLength(1);
  fireEvent.change(capital, { target: { value: "Parsi" } });
  expect(screen.getByRole("option", { name: "Paris" })).toBeTruthy();
  fireEvent.change(capital, { target: { value: "Paris" } });
  expect(screen.getByRole("option", { name: "Paris", selected: false })).toBeTruthy();
  fireEvent.keyDown(capital, { key: "ArrowDown" });
  expect(screen.getByRole("option", { name: "Paris" }).getAttribute("aria-selected")).toBe("true");
  fireEvent.keyDown(capital, { key: "Enter" });
  expect(document.activeElement).toBe(capital);
  const flags = screen.getByRole("group", { name: "Drapeau" }).querySelectorAll("button");
  fireEvent.click(flags[0]);
  fireEvent.click(flags[1]);
  expect(flags[0].getAttribute("aria-pressed")).toBe("false");
  expect(flags[1].getAttribute("aria-pressed")).toBe("true");
  expect(view.rows[0].attempts).toHaveLength(2);
  fireEvent.click(screen.getByText("Pays suivant"));
  expect(view.globe.selectedCountry).toBe("Belgium");
  expect(view.inCombo).toBe(false);
  expect(view.hud.countryPrompt).toBeFalsy();
  fireEvent.click(screen.getByText("Reprendre"));
  expect(screen.getByRole("group", { name: "Drapeau" })).toBeTruthy();
  fireEvent.click(screen.getByRole("img", { name: "Drapeau 1" }));
  fireEvent.click(screen.getByRole("button", { name: "Valider" }));
  expect(view.rows[0].attempts).toHaveLength(3);
  expect(view.globe.selectedCountry).toBe("France");
  expect(root.container.querySelector(".maps-question .quiz-fact").textContent).toBe(
    view.rows[0].steps[3].prompt
  );
  root.unmount();
});
