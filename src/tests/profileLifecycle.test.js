import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { useUserProfile } from "../hooks/useUserProfile";
import * as db from "../services/supabaseClient";

vi.mock("../services/supabaseClient", () => ({
  getProfile: vi.fn(),
  getSupabase: vi.fn(),
  getUserRecords: vi.fn(),
  upsertProfile: vi.fn(),
  saveProgress: vi.fn(),
  upsertUserRecord: vi.fn(),
  submitLeaderboardScore: vi.fn(),
  isSupabaseConfigured: true,
}));

const guestId = "486c359a-a190-4318-8ff3-5ecee360a066";
let unsubscribe;
let onAuth;

beforeEach(() => {
  vi.resetAllMocks();
  unsubscribe = vi.fn();
  onAuth = vi.fn(() => ({ data: { subscription: { unsubscribe } } }));
  db.getSupabase.mockResolvedValue({
    auth: { onAuthStateChange: onAuth, getSession: async () => ({ data: { session: null } }) },
  });
  db.getProfile.mockResolvedValue({ data: null });
  db.getUserRecords.mockResolvedValue({ data: [] });
  db.upsertProfile.mockResolvedValue({});
  db.saveProgress.mockResolvedValue({});
  db.upsertUserRecord.mockResolvedValue({});
  db.submitLeaderboardScore.mockResolvedValue({});
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

it("recovers a playable guest profile when persisted state is corrupted", async () => {
  for (const key of [
    "tvrs-user-profile",
    "tvrs-local-records",
    "tvrs-last-scores",
    "tvrs-local-game-history",
  ])
    localStorage.setItem(key, "{");
  const { result, unmount } = renderHook(() => useUserProfile());
  await waitFor(() => expect(db.getUserRecords).toHaveBeenCalledOnce());
  const { userProfile, localRecords, lastScores, localGameHistory } = result.current;
  expect(userProfile.username).toMatch(/^Explorer_\d+$/);
  expect(JSON.parse(localStorage.getItem("tvrs-user-profile"))).toEqual(userProfile);
  expect(localRecords.countries).toEqual({ maxScore: 0, bestTime: null, gamesPlayed: 0 });
  expect(lastScores.countries).toEqual([]);
  expect(localGameHistory).toEqual([]);
  unmount();
  expect(unsubscribe).toHaveBeenCalledOnce();
});

it("ignores an anonymous multiplayer login, then merges records for a real account", async () => {
  localStorage.setItem(
    "tvrs-user-profile",
    JSON.stringify({ id: guestId, username: "Local", xp: 25 })
  );
  const { result } = renderHook(() => useUserProfile());
  await waitFor(() => expect(db.getUserRecords).toHaveBeenCalledWith(guestId));
  const emit = onAuth.mock.calls[0][0];
  act(() => emit("SIGNED_IN", { user: { id: "temporary", is_anonymous: true } }));
  expect(result.current.session).toBeNull();
  expect(result.current.userProfile.id).toBe(guestId);
  db.getProfile.mockResolvedValue({ data: { id: "cloud", username: "Cloud", xp: 50 } });
  db.getUserRecords.mockResolvedValue({
    data: [{ game_mode: "capitals", max_score: 8, best_time_seconds: 23, games_played: 2 }],
  });
  act(() => emit("SIGNED_IN", { user: { id: "cloud" } }));
  await waitFor(() => expect(result.current.localRecords.capitals.maxScore).toBe(8));
  expect(result.current.userProfile).toMatchObject({ id: "cloud", username: "Cloud", xp: 50 });
  expect(db.getUserRecords).not.toHaveBeenCalledWith("temporary");
});

it("saves XP, records and recent scores across a remount after a completed game", async () => {
  localStorage.setItem(
    "tvrs-user-profile",
    JSON.stringify({ id: guestId, username: "Player", xp: 12 })
  );
  const first = renderHook(() => useUserProfile());
  await waitFor(() => expect(db.getUserRecords).toHaveBeenCalledWith(guestId));
  let reward;
  await act(async () => {
    reward = await first.result.current.updateGameRecord("countries", 12, 45, 20, 90, [], true);
  });
  expect(reward.oldXp).toBe(12);
  expect(reward.gainedXp).toBeGreaterThan(0);
  expect(db.submitLeaderboardScore).toHaveBeenCalledWith(guestId, "countries", 12, 45, true);
  first.unmount();
  const next = renderHook(() => useUserProfile());
  await waitFor(() => expect(onAuth).toHaveBeenCalledTimes(2));
  expect(next.result.current.userProfile.xp).toBe(12 + reward.gainedXp);
  expect(next.result.current.localRecords.countries).toEqual({
    maxScore: 12,
    bestTime: 45,
    gamesPlayed: 1,
    hardcore: true,
  });
  expect(next.result.current.lastScores.countries).toEqual([12]);
  expect(next.result.current.localGameHistory[0]).toMatchObject({
    score: 12,
    profile_id: guestId,
    hardcore: true,
  });
});

it("discards a delayed profile response after unmount", async () => {
  const request = Promise.withResolvers();
  db.getProfile.mockReturnValue(request.promise);
  const { unmount } = renderHook(() => useUserProfile());
  unmount();
  await act(async () => {
    request.resolve({ data: { id: "stale", username: "Stale" } });
    await request.promise;
  });
  expect(db.upsertProfile).not.toHaveBeenCalled();
  expect(db.getUserRecords).not.toHaveBeenCalled();
  expect(onAuth).not.toHaveBeenCalled();
});

it("synchronise le pseudo TVRS de la session active sans écraser sa progression", async () => {
  const { result } = renderHook(() => useUserProfile());
  await waitFor(() => expect(db.getUserRecords).toHaveBeenCalled());
  act(() => onAuth.mock.calls[0][0]("SIGNED_IN", { user: { id: "cloud" } }));
  await waitFor(() => expect(result.current.userProfile.id).toBe("cloud"));
  db.getProfile.mockResolvedValue({ data: { id: "cloud", username: "Léa", xp: 9999 } });
  await act(async () => {
    window.dispatchEvent(
      new StorageEvent("storage", { key: "tvrs-profile-changed", newValue: "Bob" })
    );
  });
  expect(db.getProfile).toHaveBeenLastCalledWith("cloud");
  expect(result.current.userProfile).toMatchObject({ username: "Léa", xp: 0 });
});
