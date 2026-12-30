import { readCachedLocalProfile } from "./profileCache";
import { getUserHistory, getUserRecords } from "./supabaseClient";

// Seuls les champs de jeu utiles à la fiche TVRS quittent le domaine Maps.
export async function readPlayer(client, id) {
  const { data, error } = await client
    .from("profiles")
    .select("username,level,xp,unlocked_badges")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return {
    username: data?.username ?? "",
    level: data?.level ?? 1,
    xp: data?.xp ?? 0,
    badges: data?.unlocked_badges?.length ?? 0,
  };
}

async function changeName(client, id, input) {
  const username = typeof input === "string" ? input.trim() : "";
  if (!username || username.length > 20 || /[\r\n]/.test(username)) return { error: "invalid" };
  // Ne pas utiliser l'upsert complet du jeu : il réinitialiserait les scores et
  // ajouterait un suffixe en cas de doublon.
  const { error } = await client
    .from("profiles")
    .upsert({ id, username, updated_at: new Date().toISOString() });
  if (error?.code === "23505") return { error: "taken" };
  if (error) throw error;
  try {
    const cached = readCachedLocalProfile();
    if (cached?.id === id) {
      localStorage.setItem("tvrs-user-profile", JSON.stringify({ ...cached, username }));
    }
  } catch {
    /* Le profil distant est déjà enregistré. */
  }
  return { username };
}

export async function playerRequest(client, action, params) {
  const { data, error } = await client.rpc("tvrs_me");
  // L'identifiant fourni sert uniquement à détecter un changement de session.
  if (error || !data?.id || data.id !== params.id) throw new Error("Session expirée");
  if (action === "rename") return changeName(client, data.id, params.username);
  const [scores, history] = await Promise.all([
    getUserRecords(data.id),
    getUserHistory(data.id, null, 5),
  ]);
  if (scores.error || history.error) throw new Error("Scores indisponibles");
  return {
    records: scores.data.map(({ game_mode, max_score, best_time_seconds, games_played }) => ({
      mode: game_mode,
      score: max_score,
      time: best_time_seconds,
      games: games_played,
    })),
    recent: history.data.map(({ game_mode, score, time_spent_seconds, created_at }) => ({
      mode: game_mode,
      score,
      time: time_spent_seconds,
      date: created_at,
    })),
  };
}
