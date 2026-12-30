import { afterEach, beforeEach, expect, it, vi } from "vitest";

import {
  calculateUpdatedRecord,
  readCachedLocalProfile,
  syncGameRecordToSupabase,
  syncLocalProfileToDb,
  syncRecordsStep,
  syncRemoteProfileWithLocal,
  updateLocalScoresAndHistory,
} from "../hooks/userProfileSync";
import {
  saveProgress,
  submitLeaderboardScore,
  upsertProfile,
  upsertUserRecord,
} from "../services/supabaseClient";

vi.mock("../services/supabaseClient", () => ({
  upsertProfile: vi.fn(),
  saveProgress: vi.fn(),
  upsertUserRecord: vi.fn(),
  submitLeaderboardScore: vi.fn(),
}));

const userProfile = { id: "local", username: "Alice", avatarId: "owl", avatarColor: "blue" };
const setUserProfile = vi.fn();
const record = { maxScore: 8, bestTime: 12, gamesPlayed: 3, hardcore: true };

beforeEach(() => {
  vi.clearAllMocks();
  upsertProfile.mockResolvedValue({ data: null, error: null });
  upsertUserRecord.mockResolvedValue({ error: null });
  submitLeaderboardScore.mockResolvedValue({ error: null });
});
afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

it("recovers from invalid cache and adopts the signed-in identity only after upload", async () => {
  localStorage.setItem("tvrs-user-profile", "{");
  expect(readCachedLocalProfile()).toEqual({});
  await syncLocalProfileToDb({ userProfile, setUserProfile });
  expect(upsertProfile).toHaveBeenCalledWith("local", "Alice", "owl", "blue", 0, 1, []);
  expect(setUserProfile).not.toHaveBeenCalled();
  await syncLocalProfileToDb({ session: { user: { id: "remote" } }, userProfile, setUserProfile });
  expect(readCachedLocalProfile()).toEqual({ ...userProfile, id: "remote" });
  expect(setUserProfile).toHaveBeenCalledWith(readCachedLocalProfile());
  expect(userProfile.id).toBe("local");
});

it("keeps the larger XP and unlocked badges from both devices without demoting the player", async () => {
  await syncRemoteProfileWithLocal({
    userProfile,
    setUserProfile,
    localProfile: { xp: 75, username: "Local", avatarId: "hare", unlockedBadges: ["A", "B"] },
    dbProfile: { id: "remote", xp: 30, level: 25, username: "Remote", unlocked_badges: ["B", "C"] },
  });
  const result = readCachedLocalProfile();
  expect(result).toEqual({
    id: "remote",
    username: "Remote",
    avatarId: "hare",
    avatarColor: "blue",
    xp: 75,
    level: 25,
    unlockedBadges: ["B", "C", "A"],
  });
  expect(setUserProfile).toHaveBeenCalledWith(result);
  expect(upsertProfile).toHaveBeenCalledWith(
    "remote",
    "Remote",
    "hare",
    "blue",
    75,
    25,
    result.unlockedBadges
  );
});

it.each([
  [9, 20, true],
  [8, 11, true],
  [8, 12, false],
  [8, 16, false],
  [7, 3, false],
])("breaks score ties by time for %i points in %i seconds", (finalScore, timeSpent, wins) => {
  const result = calculateUpdatedRecord({
    currentRecord: record,
    finalScore,
    timeSpent,
    hardcore: false,
  });
  expect(result.isNewBestRun).toBe(wins);
  expect(result.updatedRecord).toEqual({
    maxScore: wins ? finalScore : 8,
    bestTime: wins ? timeSpent : 12,
    gamesPlayed: 4,
    hardcore: !wins,
  });
});

it.each([
  [9, 22, 9, 22],
  [8, 9, 8, 9],
  [8, null, 8, 12],
  [7, 1, 8, 12],
])(
  "merges the best score and time as a pair for %i and %s",
  async (score, time, maxScore, bestTime) => {
    const setLocalRecords = vi.fn();
    const localRecords = { world: record, unused: { maxScore: 0, gamesPlayed: 0, bestTime: null } };
    await syncRecordsStep({
      activeUserId: "remote",
      localRecords,
      setLocalRecords,
      dbRecords: [
        { game_mode: "world", max_score: score, best_time_seconds: time, games_played: 5 },
      ],
    });
    expect(upsertUserRecord).toHaveBeenCalledOnce();
    expect(upsertUserRecord).toHaveBeenCalledWith("remote", "world", maxScore, bestTime, 5);
    const merged = JSON.parse(localStorage.getItem("tvrs-local-records"));
    expect(merged.world).toMatchObject({ maxScore, bestTime, gamesPlayed: 5 });
    expect(setLocalRecords).toHaveBeenCalledWith(merged);
    expect(localRecords.world.gamesPlayed).toBe(3);
  }
);

it("retains the latest three scores per mode and exactly one hundred recent games", () => {
  const games = Array.from({ length: 100 }, (_, id) => ({ id }));
  const setLastScores = vi.fn();
  const setLocalGameHistory = vi.fn();
  updateLocalScoresAndHistory({
    activeUserId: "player",
    gameMode: "world",
    finalScore: 5,
    timeSpent: 42,
    hardcore: true,
    lastScores: { world: [1, 2, 3], cities: [6] },
    setLastScores,
    localGameHistory: games,
    setLocalGameHistory,
  });
  const scores = JSON.parse(localStorage.getItem("tvrs-last-scores"));
  expect(scores).toEqual({ world: [2, 3, 5], cities: [6] });
  expect(setLastScores).toHaveBeenCalledWith(scores);
  const history = JSON.parse(localStorage.getItem("tvrs-local-game-history"));
  expect(history).toHaveLength(100);
  expect(history[0]).toMatchObject({
    profile_id: "player",
    game_mode: "world",
    score: 5,
    time_spent_seconds: 42,
    hardcore: true,
  });
  expect(history.at(-1)).toEqual({ id: 98 });
  expect(setLocalGameHistory).toHaveBeenCalledWith(history);
});

it.each([0, 5])(
  "publishes only positive scores and preserves the best-run flag for %i",
  async (finalScore) => {
    saveProgress.mockResolvedValue({ data: { username: "Alice_2" } });
    await syncGameRecordToSupabase({
      activeUserId: "remote",
      gameMode: "world",
      finalScore,
      timeSpent: 12,
      hardcore: true,
      updatedProfile: { ...userProfile },
      setUserProfile,
      nextMaxScore: 5,
      nextBestTime: 12,
      nextGamesPlayed: 3,
      isNewBestRun: finalScore > 0,
    });
    expect(readCachedLocalProfile().username).toBe("Alice_2");
    expect(upsertUserRecord).toHaveBeenCalledWith(
      "remote",
      "world",
      5,
      12,
      3,
      finalScore > 0 ? true : null
    );
    if (finalScore > 0)
      expect(submitLeaderboardScore).toHaveBeenCalledWith("remote", "world", 5, 12, true);
    else expect(submitLeaderboardScore).not.toHaveBeenCalled();
  }
);
