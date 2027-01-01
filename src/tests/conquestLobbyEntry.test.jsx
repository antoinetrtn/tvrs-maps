import { fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { describe, expect, it, vi } from "vitest";

import ConquestLobby from "../multiplayer/ConquestLobby.jsx";

const conquest = { match: null, players: [], userId: "u1", online: [], busy: false, error: null };

describe("carte de création Conquête", () => {
  it("n'a plus d'onglet Classement ni de bouton Règles encadré, le lien Règles ouvre la feuille", () => {
    const onRules = vi.fn();
    render(<ConquestLobby lang="fr" conquest={conquest} onBack={() => {}} onRules={onRules} />);
    expect(screen.queryByRole("tab", { name: /Classement/ })).toBeNull();
    expect(screen.queryByRole("tablist")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Règles" }));
    expect(onRules).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: /Créer/ })).toBeTruthy();
  });
});

it("requires every player in a ten-seat room to be ready", () => {
  const players = Array.from({ length: 10 }, (_, i) => ({
    user_id: `u${i}`,
    display_name: `Player ${i}`,
    ready: i !== 9,
    color: "sky",
  }));
  const game = {
    ...conquest,
    match: { code: "ABC123", host_id: "u1", max_players: 10 },
    players,
    start: vi.fn(),
  };
  const view = render(<ConquestLobby lang="fr" conquest={game} />);
  expect(screen.getByText("Joueurs · 10/10")).toBeTruthy();
  const start = screen.getByRole("button", { name: "Lancer" });
  expect(start.disabled).toBe(true);
  view.rerender(
    <ConquestLobby
      lang="fr"
      conquest={{ ...game, players: players.map((p) => ({ ...p, ready: true })) }}
    />
  );
  fireEvent.click(start);
  expect(game.start).toHaveBeenCalledOnce();
});
