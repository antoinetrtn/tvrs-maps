import { getSupabase } from "./supabaseClient";

export async function finishLogin() {
  const target = sessionStorage.getItem("tvrs-return");
  if (!["https://tvrs.fr", "https://www.tvrs.fr", "https://admin.tvrs.fr"].includes(target)) return;
  sessionStorage.removeItem("tvrs-return");
  if (
    !location.search.includes("code=") &&
    !location.hash.includes("access_token=") &&
    !location.hash.includes("error=")
  )
    return;
  const client = await getSupabase();
  const { data, error } = await client.auth.getSession();
  const ok = !error && data.session && !data.session.user.is_anonymous;
  location.replace(target + (ok ? "/?connexion=ok" : "/?connexion=erreur"));
}
