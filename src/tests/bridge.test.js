import { afterEach, expect, it, vi } from "vitest";

import { getSupabase } from "../services/supabaseClient";

vi.mock("../services/supabaseClient", () => ({ getSupabase: vi.fn() }));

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
  signInWithOAuth: vi.fn(async () => ({ data: {} })),
};
const invoke = vi.fn(async () => ({ data: { ok: true } }));

afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.clear();
  localStorage.clear();
});

it("ne communique que les droits propres à l’origine et à l’action demandées", async () => {
  getSupabase.mockResolvedValue({ auth, rpc, functions: { invoke } });
  history.replaceState(null, "", `/?google=${encodeURIComponent(site)}`);
  await import("../services/account");
  history.replaceState(null, "", "/");
  expect(auth.signInWithOAuth).toHaveBeenCalledWith({
    provider: "google",
    options: { redirectTo: `${originMaps}/` },
  });
  expect(sessionStorage.getItem("tvrs-return")).toBe(site);
  const post = vi.spyOn(window, "postMessage").mockImplementation(() => {});
  function send(origin, action) {
    window.dispatchEvent(
      new MessageEvent("message", {
        source: window,
        origin,
        data: { type: "tvrs:request", action, id: "t", params: {} },
      })
    );
  }
  async function ask(origin, action, reply) {
    post.mockClear();
    send(origin, action);
    await vi.waitFor(
      () => expect(post).toHaveBeenCalledWith({ type: "tvrs:reply", id: "t", ...reply }, origin),
      { interval: 1 }
    );
  }
  send("https://tvrs.fr.example.invalid", "delete");
  expect(post).not.toHaveBeenCalled();
  await ask(site, "list", { failed: true });
  await ask("https://maison.tvrs.fr", "status", { failed: true });
  await ask("https://home.tvrs.fr", "pass", { value: "pass" });
  expect(rpc).toHaveBeenCalledWith("tvrs_pass", { app: "maison" });
  await ask("https://camera.tvrs.fr", "pass", { value: "pass" });
  expect(rpc).toHaveBeenCalledWith("tvrs_pass", { app: "aura" });
  await ask(site, "login", { value: true });
  await ask(site, "signup", { value: false });
  rpc.mockResolvedValueOnce({ data: { credits: 2 } });
  await ask(site, "status", { value: { account: { credits: 2 }, last: "google" } });
  await ask(admin, "list", { value: "pass" });
  await ask(admin, "delete", { value: { ok: true } });
  expect(invoke).toHaveBeenCalledTimes(1);
  await ask(admin, "other", { failed: true });
  rpc.mockResolvedValueOnce({ error: new Error("denied") });
  await ask(admin, "save", { failed: true });
  await ask(site, "logout", { value: undefined });
  expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" });
});
