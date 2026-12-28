import { describe, expect, it } from "vitest";

import { countryDataMap } from "../data/gameData";
import { advance, catalog, mistakes, points, startCountry, sum } from "../maps/play/progress";
import { pending } from "../maps/solo";

describe("Maps · Solo et Conquête", () => {
  it("donne la priorité aux pays et garde les erreurs pour le bilan", () => {
    let jp = startCountry("Japan", "fr");
    const missed = advance(jp, "Osaka");
    const list = catalog(["Japan", "France"], { Japan: missed }, "fr");
    expect(sum(list)).toBe(20);
    expect(mistakes(list)).toEqual([jp.steps[1]]);
    while (pending(jp) > 0) jp = advance(jp, jp.steps[pending(jp)].answer);
    expect(points(jp)).toBe(15);
    expect(advance(jp, "Tokyo")).toBe(jp);
  });
  it("propose un seul défi culturel validé par territoire, sans inventer de capitale", () => {
    for (const [id, data] of Object.entries(countryDataMap)) {
      for (let n = 0; n < 3; n++) {
        let row = startCountry(id, "fr", n);
        expect(row.steps.map((s) => s.kind)).toEqual(
          data.capital
            ? ["country", "capital", "flag", "knowledge"]
            : ["country", "flag", "knowledge"]
        );
        const fact = row.steps.at(-1);
        expect(fact.options, id).toContain(fact.answer);
        expect(new Set(fact.options).size, id).toBe(3);
        expect(fact.options.every(Boolean), id).toBe(true);
        for (const step of row.steps.slice(1)) row = advance(row, step.answer);
        expect(points(row), id).toBe(data.capital ? 15 : 14);
      }
    }
  });
});
