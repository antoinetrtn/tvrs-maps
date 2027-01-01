import { describe, expect, it } from "vitest";

import { conquestCursorStore } from "../multiplayer/conquestCursors";
import { createConquestPreview, resolvePreviewCountry } from "../multiplayer/conquestDevPreview";
import { getPaletteEntry } from "../multiplayer/conquestLogic";

describe("Conquête dev preview", () => {
  it("maps French and English names to canonical ids", () => {
    expect(resolvePreviewCountry("Belgique")).toBe("Belgium");
    expect(resolvePreviewCountry("maroc")).toBe("Morocco");
    expect(resolvePreviewCountry("Brésil")).toBe("Brazil");
    expect(resolvePreviewCountry("bresil")).toBe("Brazil");
    expect(resolvePreviewCountry("Brazil")).toBe("Brazil");
    expect(resolvePreviewCountry("Atlantide")).toBe(null);
  });

  it("claims Brazil (not French Guiana) and shows the opponent cursor", async () => {
    const ctrl = createConquestPreview({ phase: "live", loc: { search: "" } });
    const res = await ctrl.getSnapshot().claim("Brésil");
    expect(res).toEqual({ ok: true, country_id: "Brazil" });
    expect(ctrl.getSnapshot().claims.some((c) => c.country_id === "Brazil")).toBe(true);
    expect(conquestCursorStore.visible().map((c) => c.userId)).toContain("opp");
    await ctrl.getSnapshot().leave?.();
  });
});

it("previews ten distinct colours through the match and the unrated result", async () => {
  const ctrl = createConquestPreview({ phase: "lobby", loc: { search: "?full=1" } });
  const lobby = ctrl.getSnapshot();
  expect(lobby.players).toHaveLength(10);
  expect(lobby.match.max_players).toBe(10);
  await lobby.start();
  expect(new Set(ctrl.getSnapshot().players.map((p) => getPaletteEntry(p.color).hex)).size).toBe(
    10
  );
  ctrl.setPhase("finished");
  expect(ctrl.getSnapshot().match.result.elo).toBeUndefined();
  ctrl.getSnapshot().leave();
});
