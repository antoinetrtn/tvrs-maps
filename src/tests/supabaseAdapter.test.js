import { afterEach, beforeEach, expect, it, vi } from "vitest";

const createClient = vi.hoisted(() => vi.fn());
vi.mock("@supabase/supabase-js", () => ({ createClient }));

function query(data, error = null) {
  return {
    data,
    error,
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    gt: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    filter: vi.fn().mockReturnThis(),
    upsert: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    single: vi.fn().mockReturnThis(),
  };
}

let api;
let from;
let auth;
const missing = { message: "Column hardcore missing" };

beforeEach(async () => {
  vi.resetModules();
  vi.stubEnv("VITE_SUPABASE_URL", "https://example.invalid");
  vi.stubEnv("VITE_SUPABASE_ANON_KEY", "test-only");
  from = vi.fn();
  auth = {
    signUp: vi.fn(),
    signInWithPassword: vi.fn(),
    signInWithOAuth: vi.fn(),
    signOut: vi.fn(),
  };
  createClient.mockReset().mockReturnValue({ from, auth });
  api = await import("../services/supabaseClient");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

it("shares a single pending connection and recovers after an initialization failure", async () => {
  createClient.mockImplementationOnce(() => {
    throw new Error("offline");
  });
  const pending = api.getSupabase();
  expect(api.getSupabase()).toBe(pending);
  await expect(pending).rejects.toThrow("offline");
  expect(await api.getSupabase()).toEqual({ from, auth });
  expect(createClient).toHaveBeenCalledTimes(2);
});

it("does not start the SDK without the public configuration", async () => {
  vi.stubEnv("VITE_SUPABASE_URL", "");
  vi.resetModules();
  const local = await import("../services/supabaseClient");
  expect(await local.getSupabase()).toBeNull();
  expect(await local.isUsernameTaken("player")).toBe(false);
  expect(await local.getLeaderboard("countries")).toEqual({ data: [], error: expect.any(Error) });
  expect(await local.getProfile("id")).toEqual({ data: null, error: expect.any(Error) });
  expect(createClient).not.toHaveBeenCalled();
});

it("looks up the requested profile and excludes its own username", async () => {
  const profile = query({ username: "Alice" });
  const lookup = query([]);
  from
    .mockReturnValueOnce(profile)
    .mockReturnValueOnce(lookup)
    .mockReturnValueOnce(query([{ id: "other" }]));
  expect((await api.getProfile("id")).data).toEqual({ username: "Alice" });
  expect(profile.eq).toHaveBeenCalledWith("id", "id");
  expect(await api.isUsernameTaken("Alice", "id")).toBe(false);
  expect(lookup.filter).toHaveBeenCalledWith("id", "neq", "id");
  expect(await api.isUsernameTaken("Bob")).toBe(true);
});

it("retries a duplicate username once without losing progress", async () => {
  const conflict = query(null, { code: "23505" });
  const retry = query({ id: "p" });
  from.mockReturnValueOnce(conflict).mockReturnValueOnce(retry);
  const result = await api.upsertProfile("p", "Alice", "owl", "blue", 30, 3, ["first"]);
  expect(result).toEqual({ data: { id: "p" }, error: null });
  expect(retry.upsert).toHaveBeenCalledWith(
    expect.objectContaining({
      username: expect.stringMatching(/^Alice_[a-f0-9]{4}$/),
      xp: 30,
      level: 3,
      unlocked_badges: ["first"],
    })
  );
  expect(from).toHaveBeenCalledTimes(2);
});

it("does not retry unrelated database errors", async () => {
  const error = { message: "offline" };
  from.mockReturnValue(query(null, error));
  expect((await api.upsertProfile("p", "Alice", "owl", "blue")).error).toBe(error);
  expect((await api.submitLeaderboardScore("p", "world", 3, 14)).error).toBe(error);
  expect(from).toHaveBeenCalledTimes(2);
});

it("ranks positive records by score then time and supplies a guest when the profile is missing", async () => {
  const rows = query([
    { id: 1, max_score: 8, best_time_seconds: 12, profiles: { username: "Alice" }, hardcore: true },
    { id: 2, max_score: 6, best_time_seconds: 10, profile_id: "p" },
  ]);
  from.mockReturnValue(rows);
  const result = await api.getLeaderboard("world", 2);
  expect(from).toHaveBeenCalledWith("user_records");
  expect(rows.eq).toHaveBeenCalledWith("game_mode", "world");
  expect(rows.gt).toHaveBeenCalledWith("max_score", 0);
  expect(rows.order.mock.calls).toEqual([
    ["max_score", { ascending: false }],
    ["best_time_seconds", { ascending: true, nullsFirst: false }],
  ]);
  expect(rows.limit).toHaveBeenCalledWith(2);
  expect(result.data).toMatchObject([
    { score: 8, time_spent_seconds: 12, profiles: { username: "Alice" }, hardcore: true },
    { score: 6, profiles: { id: "p", username: "Explorer_Guest" }, hardcore: false },
  ]);
});

it("keeps history filters when reading a legacy schema", async () => {
  const history = query([{ score: 4 }]);
  const leaders = query([]);
  from
    .mockReturnValueOnce(query(null, missing))
    .mockReturnValueOnce(history)
    .mockReturnValueOnce(query(null, missing))
    .mockReturnValueOnce(leaders);
  expect((await api.getUserHistory("p", "world", 8)).data).toEqual([{ score: 4 }]);
  expect(history.eq.mock.calls).toEqual([
    ["profile_id", "p"],
    ["game_mode", "world"],
  ]);
  expect(history.order).toHaveBeenCalledWith("created_at", { ascending: false });
  expect(history.limit).toHaveBeenCalledWith(8);
  expect((await api.getLeaderboard("world")).data).toEqual([]);
  for (const q of [history, leaders]) expect(q.select.mock.calls[0][0]).not.toContain("hardcore");
});

it("retries legacy inserts without the unsupported field and does not erase existing best times", async () => {
  const insert = query(null, missing);
  const retry = query([]);
  const record = query({ id: 3 });
  const unchanged = query({ id: 3 });
  from
    .mockReturnValueOnce(insert)
    .mockReturnValueOnce(retry)
    .mockReturnValueOnce(query(null, missing))
    .mockReturnValueOnce(record)
    .mockReturnValueOnce(unchanged);
  await api.submitLeaderboardScore("p", "world", 6, 15, true);
  expect(insert.insert.mock.calls[0][0].hardcore).toBe(true);
  expect(retry.insert).toHaveBeenCalledWith({
    profile_id: "p",
    game_mode: "world",
    score: 6,
    time_spent_seconds: 15,
  });
  await api.upsertUserRecord("p", "world", 6, 15, 2, true);
  expect(record.upsert.mock.calls[0][0]).not.toHaveProperty("hardcore");
  expect(record.upsert.mock.calls[0][0].best_time_seconds).toBe(15);
  await api.upsertUserRecord("p", "world", 6, null, 3);
  const [row, options] = unchanged.upsert.mock.calls[0];
  expect(row).not.toHaveProperty("best_time_seconds");
  expect(row).not.toHaveProperty("hardcore");
  expect(options.onConflict).toBe("profile_id,game_mode");
});

it("scopes records to one player and returns safe empty results on connection errors", async () => {
  const records = query([{ max_score: 8 }]);
  from.mockReturnValueOnce(records).mockImplementation(() => {
    throw new Error("offline");
  });
  expect((await api.getUserRecords("p")).data).toEqual(records.data);
  expect(records.eq).toHaveBeenCalledWith("profile_id", "p");
  for (const read of [api.getUserRecords, api.getUserHistory, api.getLeaderboard]) {
    expect(await read("p")).toEqual({ data: [], error: "offline" });
  }
  expect(await api.getProfile("p")).toEqual({ data: null, error: "offline" });
});

it("routes authentication through the SDK and keeps provider failures available to the caller", async () => {
  const email = "player@example.invalid";
  const result = { data: { user: { id: "p" } }, error: null };
  const err = new Error("offline");
  auth.signUp.mockResolvedValueOnce(result);
  auth.signInWithPassword.mockResolvedValueOnce(result);
  auth.signInWithOAuth.mockResolvedValueOnce(result);
  auth.signOut.mockResolvedValueOnce({ error: null });
  expect(await api.signUpWithEmail(email, "fixture")).toEqual(result);
  expect(await api.signInWithEmail(email, "fixture")).toEqual(result);
  expect(auth.signInWithPassword).toHaveBeenCalledWith({ email, password: "fixture" });
  expect(await api.signInWithGoogle()).toEqual(result);
  expect(auth.signInWithOAuth).toHaveBeenCalledWith({
    provider: "google",
    options: { redirectTo: api.getAuthRedirectUrl() },
  });
  expect(await api.signOut()).toEqual({ error: null });
  for (const request of Object.values(auth)) request.mockRejectedValueOnce(err);
  for (const call of [
    api.signUpWithEmail,
    api.signInWithEmail,
    api.signInWithGoogle,
    api.signOut,
  ]) {
    expect((await call(email, "fixture")).error).toBe(err);
  }
});

it("préserve le nouveau pseudo pendant une partie lancée sur un autre appareil", async () => {
  const profile = {
    ...query({ username: "Nouveau" }),
    update: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockReturnThis(),
  };
  from.mockReturnValueOnce(profile);
  const result = await api.saveProgress("p", {
    username: "Ancien",
    avatarId: "owl",
    avatarColor: "blue",
    xp: 30,
    level: 3,
    unlockedBadges: [],
  });
  expect(result.data.username).toBe("Nouveau");
  expect(profile.update).toHaveBeenCalledWith({
    xp: 30,
    level: 3,
    unlocked_badges: [],
    updated_at: expect.any(String),
  });
  expect(profile.upsert).not.toHaveBeenCalled();
});
