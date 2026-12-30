import { expect, it, vi } from "vitest";

import { finishLogin } from "../services/accountReturn";
import { getSupabase } from "../services/supabaseClient";

vi.mock("../services/supabaseClient", () => ({ getSupabase: vi.fn() }));

it("refuse un retour hors TVRS même en présence d'un code", async () => {
  sessionStorage.setItem("tvrs-return", "https://admin.tvrs.fr.example.invalid");
  history.replaceState(null, "", "/?code=fixture");
  await finishLogin();
  expect(getSupabase).not.toHaveBeenCalled();
  history.replaceState(null, "", "/");
  sessionStorage.removeItem("tvrs-return");
});

it("rend la main à TVRS après l’échange de code", async () => {
  const replace = vi.fn();
  const target = "https://tvrs.fr";
  sessionStorage.setItem("tvrs-return", target);
  vi.stubGlobal("location", { search: "?code=ok", hash: "", replace });
  getSupabase.mockResolvedValue({
    auth: { getSession: async () => ({ data: { session: { user: {} } } }) },
  });
  try {
    await finishLogin();
    expect(replace).toHaveBeenCalledWith(`${target}/?connexion=ok`);
    expect(sessionStorage.getItem("tvrs-return")).toBeNull();
  } finally {
    vi.unstubAllGlobals();
  }
});
