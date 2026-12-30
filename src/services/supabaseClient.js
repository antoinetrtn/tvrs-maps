const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || "";
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || "";

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
  supabaseAnonKey &&
  supabaseUrl !== "YOUR_SUPABASE_URL" &&
  supabaseAnonKey !== "YOUR_SUPABASE_ANON_KEY"
);

let supabasePromise = null;

/**
 * Lazily loads `@supabase/supabase-js` and returns the singleton client (or null
 * when Supabase env vars are not configured). Memoized so the SDK chunk is
 * fetched and instantiated at most once, off the initial-load critical path.
 */
export function getSupabase() {
  if (!isSupabaseConfigured) {
    return Promise.resolve(null);
  }
  if (!supabasePromise) {
    supabasePromise = import("@supabase/supabase-js")
      .then(({ createClient }) =>
        createClient(supabaseUrl, supabaseAnonKey, {
          auth: {
            flowType: globalThis.location?.hash?.includes("access_token=") ? "implicit" : "pkce",
          },
        })
      )
      .then((client) => {
        client.auth.onAuthStateChange?.((_event, session) => {
          if (!session || session.user.is_anonymous) return;
          const method = session.user.app_metadata?.provider;
          if (method === "google" || method === "email")
            localStorage.setItem("tvrs-last-used", method);
        });
        return client;
      })
      .catch((err) => {
        supabasePromise = null;
        throw err;
      });
  }
  return supabasePromise;
}

/**
 * Fetches user profile by ID.
 */
export async function getProfile(profileId) {
  if (!isSupabaseConfigured) return { data: null, error: new Error("Service non configuré") };
  try {
    const supabase = await getSupabase();
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", profileId)
      .single();
    return { data, error };
  } catch (err) {
    return { data: null, error: err.message };
  }
}

/**
 * Checks if a username is already taken by another profile.
 */
export async function isUsernameTaken(username, excludeProfileId = null) {
  if (!isSupabaseConfigured) return false;
  try {
    const supabase = await getSupabase();
    let query = supabase.from("profiles").select("id").eq("username", username);

    if (excludeProfileId) {
      query = query.filter("id", "neq", excludeProfileId);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data.length > 0;
  } catch (err) {
    console.error("Erreur lors de la vérification du pseudo :", err);
    return false;
  }
}

/**
 * Creates or updates the user profile.
 */
export async function upsertProfile(
  profileId,
  username,
  avatarId,
  avatarColor,
  xp = 0,
  level = 1,
  unlockedBadges = []
) {
  if (!isSupabaseConfigured) return { data: null, error: new Error("Service non configuré") };
  try {
    const supabase = await getSupabase();
    let activeUsername = username;
    const payload = {
      id: profileId,
      username: activeUsername,
      avatar_id: avatarId,
      avatar_color: avatarColor,
      xp,
      level,
      unlocked_badges: unlockedBadges,
      updated_at: new Date().toISOString(),
    };

    let { data, error } = await supabase.from("profiles").upsert(payload).select().single();

    // If username collision occurs (code 23505), append random suffix and retry
    if (
      error &&
      (error.code === "23505" ||
        /unique constraint|profiles_username_key/i.test(error.message || ""))
    ) {
      const suffix = globalThis.crypto.randomUUID().replaceAll("-", "").slice(0, 4);
      activeUsername = `${username}_${suffix}`;
      payload.username = activeUsername;
      const retryResult = await supabase.from("profiles").upsert(payload).select().single();
      data = retryResult.data;
      error = retryResult.error;
    }

    return { data, error };
  } catch (err) {
    return { data: null, error: err.message };
  }
}

// Une partie commencée avant un changement de pseudo ne doit pas l'annuler.
export async function saveProgress(id, profile) {
  const { username, avatarId, avatarColor, xp, level, unlockedBadges } = profile;
  try {
    const client = await getSupabase();
    const updated = await client
      .from("profiles")
      .update({ xp, level, unlocked_badges: unlockedBadges, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select()
      .maybeSingle();
    if (updated.data || updated.error) return updated;
    return upsertProfile(id, username, avatarId, avatarColor, xp, level, unlockedBadges);
  } catch (error) {
    return { data: null, error };
  }
}

/**
 * Submits a score entry to the global leaderboard.
 */
export async function submitLeaderboardScore(
  profileId,
  gameMode,
  score,
  timeSpentSeconds,
  hardcore = false
) {
  if (!isSupabaseConfigured) return { data: null, error: new Error("Service non configuré") };
  try {
    const supabase = await getSupabase();
    const insertRow = (row) => supabase.from("leaderboards").insert(row).select();
    const row = {
      profile_id: profileId,
      game_mode: gameMode,
      score,
      time_spent_seconds: timeSpentSeconds,
      hardcore,
    };
    let { data, error } = await insertRow(row);
    // Graceful fallback while the hardcore migration is not deployed yet.
    if (isMissingHardcoreColumn(error)) {
      const legacyRow = { ...row };
      delete legacyRow.hardcore;
      ({ data, error } = await insertRow(legacyRow));
    }

    return { data, error };
  } catch (err) {
    return { data: null, error: err.message };
  }
}

/**
 * Fetches global leaderboard scores for a given game mode.
 * Returns the top scores, including player profile info.
 */
/** True when the DB predates the hardcore migration (column not deployed yet). */
function isMissingHardcoreColumn(error) {
  return Boolean(error) && /hardcore/i.test(error.message || "");
}

export async function getLeaderboard(gameMode, limit = 50) {
  if (!isSupabaseConfigured) return { data: [], error: new Error("Service non configuré") };
  try {
    const supabase = await getSupabase();
    const fetchWith = (columns) =>
      supabase
        .from("user_records")
        .select(columns)
        .eq("game_mode", gameMode)
        .gt("max_score", 0)
        // Sort by max_score descending first, then best_time_seconds ascending (lower is better)
        .order("max_score", { ascending: false })
        .order("best_time_seconds", { ascending: true, nullsFirst: false })
        .limit(limit);

    const COLUMNS = `
        id,
        max_score,
        best_time_seconds,
        hardcore,
        profiles (
          id,
          username,
          avatar_id,
          avatar_color
        )
      `;
    let { data, error } = await fetchWith(COLUMNS);
    // Graceful fallback while the hardcore migration is not deployed yet.
    if (isMissingHardcoreColumn(error)) {
      ({ data, error } = await fetchWith(COLUMNS.replace("hardcore,", "")));
    }

    const mappedData = data
      ? data.map((row) => ({
          id: row.id,
          score: row.max_score,
          time_spent_seconds: row.best_time_seconds,
          hardcore: Boolean(row.hardcore),
          profiles: row.profiles || {
            id: row.profile_id,
            username: "Explorer_Guest",
            avatar_id: "invader_1",
            avatar_color: "cyan",
          },
        }))
      : [];

    return { data: mappedData, error };
  } catch (err) {
    return { data: [], error: err.message };
  }
}

/**
 * Fetches the game history (all games played) for a specific profile.
 */
export async function getUserHistory(profileId, gameMode = null, limit = 50) {
  if (!isSupabaseConfigured) return { data: [], error: new Error("Service non configuré") };
  try {
    const supabase = await getSupabase();
    const fetchWith = (columns) => {
      let query = supabase.from("leaderboards").select(columns).eq("profile_id", profileId);
      if (gameMode) {
        query = query.eq("game_mode", gameMode);
      }
      return query.order("created_at", { ascending: false }).limit(limit);
    };

    const COLUMNS = `
        id,
        score,
        time_spent_seconds,
        created_at,
        game_mode,
        hardcore
      `;
    let { data, error } = await fetchWith(COLUMNS);
    // Graceful fallback while the hardcore migration is not deployed yet.
    if (isMissingHardcoreColumn(error)) {
      ({ data, error } = await fetchWith(COLUMNS.replace(",\n        hardcore", "")));
    }

    return { data, error };
  } catch (err) {
    return { data: [], error: err.message };
  }
}

/**
 * Fetches the user records for a profile from database.
 */
export async function getUserRecords(profileId) {
  if (!isSupabaseConfigured) return { data: [], error: new Error("Service non configuré") };
  try {
    const supabase = await getSupabase();
    const { data, error } = await supabase
      .from("user_records")
      .select("*")
      .eq("profile_id", profileId);
    return { data, error };
  } catch (err) {
    return { data: [], error: err.message };
  }
}

/**
 * Synchronizes local stats to Supabase by upserting records.
 */
export async function upsertUserRecord(
  profileId,
  gameMode,
  maxScore,
  bestTimeSeconds,
  gamesPlayed,
  hardcore = null
) {
  if (!isSupabaseConfigured) return { data: null, error: new Error("Service non configuré") };
  try {
    const supabase = await getSupabase();
    const payload = {
      profile_id: profileId,
      game_mode: gameMode,
      max_score: maxScore,
      games_played: gamesPlayed,
      updated_at: new Date().toISOString(),
    };
    if (bestTimeSeconds !== null) {
      payload.best_time_seconds = bestTimeSeconds;
    }
    // Only stamped when the best run changed — null keeps the stored flag.
    if (hardcore !== null) {
      payload.hardcore = hardcore;
    }
    const upsertRow = (row) =>
      supabase
        .from("user_records")
        .upsert(row, { onConflict: "profile_id,game_mode" })
        .select()
        .single();
    let { data, error } = await upsertRow(payload);
    // Graceful fallback while the hardcore migration is not deployed yet.
    if (isMissingHardcoreColumn(error)) {
      const legacyPayload = { ...payload };
      delete legacyPayload.hardcore;
      ({ data, error } = await upsertRow(legacyPayload));
    }
    return { data, error };
  } catch (err) {
    return { data: null, error: err.message };
  }
}

/**
 * Supabase Auth Functions
 */

export async function signUpWithEmail(email, password) {
  if (!isSupabaseConfigured) return { data: null, error: new Error("Supabase non configuré") };
  try {
    const supabase = await getSupabase();
    const { data, error } = await supabase.auth.signUp({ email, password });
    return { data, error };
  } catch (err) {
    return { data: null, error: err };
  }
}

export async function signInWithEmail(email, password) {
  if (!isSupabaseConfigured) return { data: null, error: new Error("Supabase non configuré") };
  try {
    const supabase = await getSupabase();
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    return { data, error };
  } catch (err) {
    return { data: null, error: err };
  }
}

/**
 * OAuth return URL: the current deployment (origin + path, no query/hash), so
 * dev, previews and localhost come back to themselves. Supabase only honours
 * it if it matches the Auth "Redirect URLs" allowlist; otherwise it falls back
 * to the Site URL (production).
 */
export function getAuthRedirectUrl(location = window.location) {
  return `${location.origin}${location.pathname || "/"}`;
}

export async function signInWithGoogle() {
  if (!isSupabaseConfigured) return { data: null, error: new Error("Supabase non configuré") };
  try {
    const supabase = await getSupabase();
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: getAuthRedirectUrl(),
      },
    });
    return { data, error };
  } catch (err) {
    return { data: null, error: err };
  }
}

export async function signOut() {
  if (!isSupabaseConfigured) return { error: new Error("Supabase non configuré") };
  try {
    const supabase = await getSupabase();
    const { error } = await supabase.auth.signOut();
    return { error };
  } catch (err) {
    return { error: err };
  }
}
