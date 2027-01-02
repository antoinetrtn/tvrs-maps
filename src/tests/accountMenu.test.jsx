import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import AccountTools from "../components/AccountTools";
import ProfilePanel from "../components/ProfilePanel";
import SettingsPanel from "../components/SettingsPanel";
import * as api from "../services/supabaseClient";

vi.mock("../services/supabaseClient", () => ({
  isSupabaseConfigured: true,
  getLeaderboard: vi.fn(),
  getUserHistory: vi.fn(),
  isUsernameTaken: vi.fn(),
  upsertProfile: vi.fn(),
  signOut: vi.fn(),
}));
vi.mock("../multiplayer/conquestApi", () => ({ getConquestLeaderboard: vi.fn() }));

const badges = [
  { label: "Premier drapeau", description: "Reconnaître un drapeau", count: 1, goal: 1 },
  { label: "Explorateur", description: "Nommer dix pays", count: 2, goal: 10 },
];
const tab = (name) => screen.getByRole("tab", { name });
const open = (name) => fireEvent.click(tab(name));
const button = (name) => screen.getByRole("button", { name });
const player = { username: "Lou", xp: 100, unlockedBadges: ["ch_gen_play_1"] };
const props = {
  onClose: vi.fn(),
  setUserProfile: vi.fn(),
  userProfile: player,
  session: { user: { id: "local" } },
  progressBadges: badges,
};
const game = {
  id: 1,
  score: 123,
  game_mode: "countries",
  created_at: "2026-03-19T13:00:00Z",
  time_spent_seconds: 100,
};
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  localStorage.clear();
});

describe("Commandes du haut", () => {
  it("ouvre les deux menus depuis le lien et le sticker, sans troisième commande", () => {
    const actions = { profile: vi.fn(), settings: vi.fn() };
    render(<AccountTools actions={actions} userProfile={player} lang="fr" />);
    expect(screen.getAllByRole("button")).toHaveLength(2);
    expect(button("Profil").getAttribute("aria-haspopup")).toBe("dialog");
    expect(
      button("Profil").querySelector(
        '[data-tvrs-sticker="icon"][data-badge="cobalt"] .invader-avatar'
      )
    ).toBeTruthy();
    fireEvent.click(button("Profil"));
    fireEvent.click(button("Réglages"));
    expect(actions.profile).toHaveBeenCalledOnce();
    expect(actions.settings).toHaveBeenCalledOnce();
  });

  it("préserve les conversions en minutes et la navigation au clavier entre les langues", () => {
    const setGameDuration = vi.fn();
    const setLang = vi.fn();
    const setPeacefulMode = vi.fn();
    render(
      <SettingsPanel
        open
        gameDuration={900}
        {...{ setGameDuration, setPeacefulMode, setLang }}
        lang="en"
      />
    );
    expect(screen.getByText("Language")).toBeTruthy();
    fireEvent.change(screen.getByRole("slider"), { target: { value: "9" } });
    expect(setGameDuration).toHaveBeenCalledWith(540);
    fireEvent.click(screen.getByRole("switch", { name: "Peaceful mode" }));
    expect(setPeacefulMode).toHaveBeenCalledWith(true);
    fireEvent.keyDown(screen.getByRole("radio", { name: "English" }), { key: "ArrowLeft" });
    expect(setLang).toHaveBeenCalledWith("fr");
  });
});

describe("Profil, succès et classements", () => {
  it("propose d’abord les timbres Solo, conserve les collections et rouvre sur le profil", () => {
    const { rerender } = render(<ProfilePanel {...props} isOpen lang="en" />);
    fireEvent.keyDown(tab("Profile"), { key: "ArrowRight" });
    expect(tab("Badges").getAttribute("aria-selected")).toBe("true");
    expect(tab("Solo").getAttribute("aria-selected")).toBe("true");
    expect(screen.getByText("First flag")).toBeTruthy();
    expect(screen.getByText("✓")).toBeTruthy();
    expect(screen.getByText("Name ten countries")).toBeTruthy();
    expect(screen.getByText("2/10")).toBeTruthy();
    open("All");
    expect(screen.getByText("Unlocked")).toBeTruthy();
    open("Continents");
    expect(screen.getByText("Locked")).toBeTruthy();
    rerender(<ProfilePanel {...props} isOpen={false} lang="en" />);
    expect(screen.queryByRole("dialog")).toBeNull();
    rerender(<ProfilePanel {...props} isOpen lang="en" />);
    expect(tab("Profile").getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("textbox").value).toBe("Lou");
  });

  it("préserve les séries en ligne et fusionne l’historique sans ouvrir un deuxième dialogue", async () => {
    api.getLeaderboard
      .mockResolvedValueOnce({
        data: [{ ...game, profiles: { id: "local", username: "Lou" } }],
      })
      .mockResolvedValueOnce({ error: new Error("Hors ligne") });
    api.getUserHistory.mockResolvedValue({ data: [game] });
    const history = [
      { ...game, score: 4 },
      { ...game, id: 2, score: 82, created_at: "2026-03-18T12:00:00Z" },
      { ...game, id: 3, score: 99, game_mode: "capitals" },
    ];
    render(<ProfilePanel {...props} isOpen localGameHistory={history} />);
    expect(api.getLeaderboard).not.toHaveBeenCalled();
    open("Classements");
    expect(await screen.findByText("Lou")).toBeTruthy();
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    expect(api.getLeaderboard).toHaveBeenCalledWith("countries");
    expect(tab("Solo (pays)").getAttribute("aria-selected")).toBe("true");
    open("Capitales (archives)");
    expect(await screen.findByText("Hors ligne")).toBeTruthy();
    expect(api.getLeaderboard).toHaveBeenLastCalledWith("capitals");
    open("Solo (pays)");
    expect(await screen.findByText("Lou")).toBeTruthy();
    expect(api.getLeaderboard).toHaveBeenCalledTimes(2);
    open("Historique");
    expect(await screen.findByText("Évolution")).toBeTruthy();
    expect(api.getUserHistory).toHaveBeenCalledWith("local", "countries");
    const rows = screen.getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByText("123")).toBeTruthy();
    expect(within(rows[1]).getByText("82")).toBeTruthy();
    open("Profil");
    expect(screen.getByRole("textbox").value).toBe("Lou");
  });
});
