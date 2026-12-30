import { playerRequest, readPlayer } from "./accountProfile";
import { getSupabase } from "./supabaseClient";

const home = "https://tvrs.fr";
const admin = "https://admin.tvrs.fr";
const camera = "https://camera.tvrs.fr";
const houses = ["https://home.tvrs.fr", "https://maison.tvrs.fr"];
const origins = new Set([home, "https://www.tvrs.fr", admin, camera, ...houses]);

async function result(request) {
  const { data, error } = await request;
  if (error) throw error;
  return data;
}

async function status(client) {
  const { session } = await result(client.auth.getSession());
  let account = null;
  if (session && !session.user.is_anonymous) {
    account = await result(client.rpc("tvrs_me"));
    if (account) {
      const [assurance, player] = await Promise.all([
        result(client.auth.mfa.getAuthenticatorAssuranceLevel()),
        readPlayer(client, account.id).catch(() => null),
      ]);
      account.player = player;
      account.since = session.user.created_at;
      // Ne garder ni adresse ni jeton dans le rappel.
      const oauth = assurance.currentAuthenticationMethods.some((item) => item.method === "oauth");
      localStorage.setItem("tvrs-last-used", oauth ? "google" : "email");
    }
  }
  return { account, last: localStorage.getItem("tvrs-last-used") };
}

async function request(origin, action, params) {
  const client = await getSupabase();
  if (houses.includes(origin) || origin === camera) {
    if (action !== "pass") throw new Error("Action refusée");
    return result(client.rpc("tvrs_pass", { app: origin === camera ? "aura" : "maison" }));
  }
  switch (action) {
    // Le navigateur part directement chez le fournisseur. Les trois chemins
    // de retour redirigent en HTTP, sans jamais démarrer le jeu Maps.
    case "google": {
      const route = origin === admin ? "admin" : origin === home ? "tvrs" : "www";
      const { url } = await result(
        client.auth.signInWithOAuth({
          provider: "google",
          options: {
            redirectTo: `${location.origin}/connexion/${route}`,
            skipBrowserRedirect: true,
          },
        })
      );
      return url;
    }
    case "exchange":
      await result(client.auth.exchangeCodeForSession(params.code));
      return true;
    case "rename":
    case "scores":
      return playerRequest(client, action, params);
    case "status":
      return status(client);
    case "logout":
      return result(client.auth.signOut({ scope: "local" }));
    case "login":
    case "signup": {
      const method = action === "login" ? "signInWithPassword" : "signUp";
      const { session } = await result(
        client.auth[method]({ email: params.email, password: params.password })
      );
      return Boolean(session);
    }
    default:
      if (origin !== admin) throw new Error("Action refusée");
      if (action === "delete")
        return result(client.functions.invoke("tvrs-delete", { body: params }));
      if (!["list", "save", "revoke"].includes(action)) throw new Error("Action refusée");
      return result(client.rpc("tvrs_admin", { op: action, args: params }));
  }
}

window.addEventListener("message", async ({ origin, source, data }) => {
  if (source !== window.parent || !origins.has(origin) || data?.type !== "tvrs:request") return;
  const reply = { type: "tvrs:reply", id: data.id };
  try {
    const value = await request(origin, data.action, data.params);
    source.postMessage({ ...reply, value }, origin);
  } catch {
    source.postMessage({ ...reply, failed: true }, origin);
  }
});

const destination = new URLSearchParams(location.search).get("google");
if (window === window.top && [home, admin, "https://www.tvrs.fr"].includes(destination)) {
  sessionStorage.setItem("tvrs-return", destination);
  const client = await getSupabase();
  const response = await client.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${location.origin}/` },
  });
  if (response.error) location.replace(`${destination}/?connexion=erreur`);
}
