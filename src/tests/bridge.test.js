import { afterEach, expect, it, vi } from "vitest";

import { getSupabase, getUserHistory, getUserRecords } from "../services/supabaseClient";

vi.mock("../services/supabaseClient", () => ({
  getSupabase: vi.fn(),
  getUserRecords: vi.fn(),
  getUserHistory: vi.fn(),
}));

const admin = "https://admin.tvrs.fr";
const site = "https://tvrs.fr";
const originMaps = location.origin;
const rpc = vi.fn(async () => ({ data: "pass" }));
const auth = {
  getSession: vi.fn(async () => ({ data: { session: { user: { is_anonymous: false } } } })),
  mfa: {
    getAuthenticatorAssuranceLevel: async () => ({
      data: { currentAuthenticationMethods: [{ method: "oauth" }] },
    }),
  },
  signInWithPassword: vi.fn(async () => ({ data: { session: {} } })),
  signUp: vi.fn(async () => ({ data: { session: null } })),
  signOut: vi.fn(async () => ({})),
  signInWithOAuth: vi.fn(async () => ({ data: { url: "supabase" } })),
  exchangeCodeForSession: vi.fn(async () => ({ data: { session: "private" } })),
};
const invoke = vi.fn(async () => ({ data: { ok: true } }));

afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.clear();
  localStorage.clear();
});

it("ne communique que les droits propres à l’origine et à l’action demandées", async () => {
  const player = { username: "Alix", level: 3, xp: 650, unlocked_badges: ["first"] };
  const query = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data: player }),
    upsert: vi.fn().mockResolvedValue({}),
  };
  getSupabase.mockResolvedValue({ auth, rpc, functions: { invoke }, from: () => query });
  history.replaceState(null, "", `/?google=${encodeURIComponent(site)}`);
  await import("../services/account");
  history.replaceState(null, "", "/");
  expect(auth.signInWithOAuth).toHaveBeenCalledWith({
    provider: "google",
    options: { redirectTo: `${originMaps}/` },
  });
  expect(sessionStorage.getItem("tvrs-return")).toBe(site);
  const post = vi.spyOn(window, "postMessage").mockImplementation(() => {});
  function send(origin, action, params) {
    window.dispatchEvent(
      new MessageEvent("message", {
        source: window,
        origin,
        data: { type: "tvrs:request", action, id: "t", params },
      })
    );
  }
  async function ask(origin, action, reply, params = {}) {
    post.mockClear();
    send(origin, action, params);
    await vi.waitFor(
      () => expect(post).toHaveBeenCalledWith({ type: "tvrs:reply", id: "t", ...reply }, origin),
      { interval: 1 }
    );
  }
  send("https://tvrs.fr.example.invalid", "delete");
  expect(post).not.toHaveBeenCalled();
  for (const [origin, route] of [
    [site, "tvrs"],
    [admin, "admin"],
    ["https://www.tvrs.fr", "www"],
  ]) {
    await ask(origin, "google", { value: "supabase" });
    expect(auth.signInWithOAuth).toHaveBeenLastCalledWith({
      provider: "google",
      options: { skipBrowserRedirect: true, redirectTo: `${originMaps}/connexion/${route}` },
    });
  }
  await ask("https://camera.tvrs.fr", "google", { failed: true });
  await ask(site, "exchange", { value: true }, { code: "fixture" });
  expect(auth.exchangeCodeForSession).toHaveBeenCalledWith("fixture");
  await ask(site, "list", { failed: true });
  await ask("https://maison.tvrs.fr", "status", { failed: true });
  await ask("https://home.tvrs.fr", "pass", { value: "pass" });
  expect(rpc).toHaveBeenCalledWith("tvrs_pass", { app: "maison" });
  await ask("https://camera.tvrs.fr", "pass", { value: "pass" });
  expect(rpc).toHaveBeenCalledWith("tvrs_pass", { app: "aura" });
  await ask(site, "login", { value: true });
  await ask(site, "signup", { value: false });
  const me = { id: "me", credits: 2 };
  const asMe = () => rpc.mockResolvedValueOnce({ data: { ...me } });
  asMe();
  await ask(site, "status", {
    value: {
      account: { ...me, player: { username: "Alix", level: 3, xp: 650, badges: 1 } },
      last: "google",
    },
  });
  expect(query.eq).toHaveBeenCalledWith("id", "me");
  asMe();
  query.maybeSingle.mockResolvedValueOnce({ data: null });
  await ask(site, "status", {
    value: {
      account: { ...me, player: { username: "", level: 1, xp: 0, badges: 0 } },
      last: "google",
    },
  });
  asMe();
  query.maybeSingle.mockResolvedValueOnce({ error: new Error() });
  await ask(site, "status", { value: { account: { ...me, player: null }, last: "google" } });
  await ask("https://maison.tvrs.fr", "scores", { failed: true });
  asMe();
  await ask(site, "rename", { failed: true }, { id: "other", username: "No" });
  asMe();
  await ask(site, "rename", { value: { error: "invalid" } }, { id: "me", username: " " });
  expect(query.upsert).not.toHaveBeenCalled();
  localStorage.setItem("tvrs-user-profile", JSON.stringify({ ...me, xp: 650 }));
  asMe();
  await ask(
    site,
    "rename",
    { value: { username: "Léa" } },
    { id: "me", username: " Léa ", xp: 99 }
  );
  expect(query.upsert).toHaveBeenCalledWith({
    id: "me",
    username: "Léa",
    updated_at: expect.any(String),
  });
  expect(JSON.parse(localStorage.getItem("tvrs-user-profile"))).toEqual({ ...me, xp: 650 });
  expect(localStorage.getItem("tvrs-profile-changed")).toMatch(/^\d+$/);
  asMe();
  query.upsert.mockResolvedValueOnce({ error: { code: "23505" } });
  await ask(site, "rename", { value: { error: "taken" } }, { id: "me", username: "Sam" });
  getUserRecords.mockResolvedValue({
    data: [{ game_mode: "countries", games_played: 5, max_score: 27, best_time_seconds: 61 }],
  });
  getUserHistory.mockResolvedValue({
    data: [{ game_mode: "capitals", score: 8, time_spent_seconds: 20, created_at: "today" }],
  });
  asMe();
  await ask(
    site,
    "scores",
    {
      value: {
        records: [{ mode: "countries", score: 27, time: 61, games: 5 }],
        recent: [{ mode: "capitals", score: 8, time: 20, date: "today" }],
      },
    },
    { id: "me" }
  );
  expect(getUserHistory).toHaveBeenCalledWith("me", null, 5);
  asMe();
  getUserRecords.mockResolvedValueOnce({ error: new Error() });
  await ask(site, "scores", { failed: true }, { id: "me" });
  await ask(admin, "list", { value: "pass" });
  await ask(admin, "delete", { value: { ok: true } });
  expect(invoke).toHaveBeenCalledTimes(1);
  await ask(admin, "other", { failed: true });
  rpc.mockResolvedValueOnce({ error: new Error("denied") });
  await ask(admin, "save", { failed: true });
  await ask(site, "logout", { value: undefined });
  expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" });
});
