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
