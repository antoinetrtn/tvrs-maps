import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import AuthModal from "../components/AuthModal";
import ProfilePanel from "../components/ProfilePanel";
import * as api from "../services/supabaseClient";

vi.mock("../services/supabaseClient", () => ({
  isSupabaseConfigured: true,
  signInWithEmail: vi.fn(),
  signInWithGoogle: vi.fn(),
  signUpWithEmail: vi.fn(),
  isUsernameTaken: vi.fn(),
  upsertProfile: vi.fn(),
  signOut: vi.fn(),
}));
beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.resetAllMocks();
  localStorage.clear();
});
const button = (name) => screen.getByRole("button", { name });
const click = async (name) =>
  act(async () => {
    fireEvent.click(button(name));
  });
const change = (label, value) =>
  fireEvent.change(screen.getByLabelText(label, { selector: "input" }), { target: { value } });
const waitMs = (ms) => act(() => vi.advanceTimersByTime(ms));
const email = "lea@example.invalid";
function openDialog() {
  const props = { isOpen: true, onClose: vi.fn(), onGuest: vi.fn() };
  return { ...render(<AuthModal {...props} />), props };
}
async function enterCredentials() {
  const { props } = openDialog();
  await click("Compte TVRS");
  change(/Adresse e-mail/, email);
  await click("Continuer");
  change(/Mot de passe/, "simulation");
  return props;
}

describe("connexion avec service simulé", () => {
  it("propose encore le mode invité après un échec du fournisseur et une réouverture", async () => {
    api.signInWithGoogle.mockResolvedValue({ error: new Error("Connexion annulée") });
    const { props, rerender } = openDialog();
    await click(/Google/);
    expect(screen.getByText("Connexion annulée")).toBeTruthy();
    await click("Compte TVRS");
    rerender(<AuthModal {...props} isOpen={false} />);
    expect(screen.queryByRole("dialog")).toBeNull();
    rerender(<AuthModal {...props} />);
    await click(/invité/);
    expect(props.onGuest).toHaveBeenCalledOnce();
    expect(screen.queryByText("Connexion annulée")).toBeNull();
  });
  it("ouvre une session existante sans inscription et ferme le dialogue après confirmation", async () => {
    api.signInWithEmail.mockResolvedValue({});
    const { onClose } = await enterCredentials();
    await click("Continuer");
    expect(api.signInWithEmail).toHaveBeenCalledWith(email, "simulation");
    expect(api.signUpWithEmail).not.toHaveBeenCalled();
    expect(screen.getByText(/Authentification réussie/)).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
    waitMs(1000);
    expect(onClose).toHaveBeenCalledOnce();
  });
  it.each([
    [{ id: "session" }, false, 1, /Authentification réussie/],
    [null, false, 2, /Authentification réussie/],
    [null, true, 2, /Compte créé/],
  ])(
    "distingue l'inscription avec session %j et la confirmation différée %s",
    async (session, pending, calls, message) => {
      const failure = { error: { message: "Confirmation requise" } };
      api.signInWithEmail.mockResolvedValueOnce(failure).mockResolvedValue(pending ? failure : {});
      api.signUpWithEmail.mockResolvedValue({ data: { session } });
      const { onClose } = await enterCredentials();
      await click("Continuer");
      expect(api.signUpWithEmail).toHaveBeenCalledOnce();
      expect(api.signInWithEmail).toHaveBeenCalledTimes(calls);
      expect(screen.getByText(message)).toBeTruthy();
      waitMs(1500);
      expect(onClose).toHaveBeenCalledOnce();
    }
  );
  it("attend avant une nouvelle tentative et ne réinscrit pas un compte identifié", async () => {
    api.signInWithEmail.mockResolvedValue({ error: { message: "Connexion refusée" } });
    api.signUpWithEmail.mockResolvedValue({ error: { message: "User already registered" } });
    await enterCredentials();
    await click("Continuer");
    expect(screen.getByText(/existe déjà/)).toBeTruthy();
    expect(button(/Attendez/).disabled).toBe(true);
    waitMs(8000);
    await click("Se connecter");
    expect(api.signUpWithEmail).toHaveBeenCalledOnce();
    expect(screen.getByText("Connexion refusée")).toBeTruthy();
  });
  it("présente la temporisation en cas de limitation du service", async () => {
    api.signInWithEmail.mockRejectedValue(new Error("429"));
    await enterCredentials();
    await click("Continuer");
    expect(screen.getByText(/Trop de tentatives/)).toBeTruthy();
    expect(api.signUpWithEmail).not.toHaveBeenCalled();
    waitMs(8000);
    expect(button("Continuer").disabled).toBe(false);
  });
});

function profile(options = {}) {
  const props = {
    isOpen: true,
    session: { user: { id: "local" } },
    userProfile: { username: "Leo", xp: 30, level: 1, unlockedBadges: ["ch_gen_play_10"] },
    setUserProfile: vi.fn(),
    onOpenAuth: vi.fn(),
    onClose: vi.fn(),
    localRecords: { countries: { gamesPlayed: 8 }, capitals: { gamesPlayed: 4 } },
    ...options,
  };
  render(<ProfilePanel {...props} />);
  return props;
}
describe("gestion du profil", () => {
  it("demande une connexion à l'invité avant personnalisation", async () => {
    const { onOpenAuth } = profile({ session: null });
    expect(screen.queryByRole("textbox")).toBeNull();
    await click("Se connecter");
    expect(onOpenAuth).toHaveBeenCalledOnce();
  });
  it("ne remplace pas le profil en cas de conflit ou d'erreur d'enregistrement", async () => {
    const { setUserProfile } = profile();
    api.isUsernameTaken.mockResolvedValueOnce(true).mockResolvedValue(false);
    api.upsertProfile.mockRejectedValue(new Error("Hors ligne"));
    change(/Pseudo/, "Léa");
    await click("Enregistrer");
    expect(screen.getByText(/déjà pris/)).toBeTruthy();
    expect(api.upsertProfile).not.toHaveBeenCalled();
    change(/Pseudo/, "Léa2");
    await click("Enregistrer");
    expect(screen.getByText("Hors ligne")).toBeTruthy();
    expect(setUserProfile).not.toHaveBeenCalled();
  });
  it("enregistre l'avatar débloqué en conservant progression et badges", async () => {
    const { setUserProfile, userProfile } = profile();
    api.upsertProfile.mockResolvedValue({});
    const avatars = document.querySelectorAll(".avatar-option");
    expect(avatars[2].disabled).toBe(true);
    fireEvent.click(avatars[1]);
    await click("Enregistrer");
    expect(api.isUsernameTaken).not.toHaveBeenCalled();
    expect(api.upsertProfile).toHaveBeenCalledWith(
      "local",
      "Leo",
      "invader_2",
      "purple",
      30,
      1,
      userProfile.unlockedBadges
    );
    expect(setUserProfile).toHaveBeenCalledWith({
      ...userProfile,
      avatarId: "invader_2",
      avatarColor: "purple",
    });
    expect(button(/Profil enregistré/)).toBeTruthy();
    waitMs(2000);
    expect(button("Enregistrer")).toBeTruthy();
  });
  it("filtre les missions et indique la progression du défi choisi", () => {
    profile();
    fireEvent.click(screen.getByRole("tab", { name: /Succès/ }));
    fireEvent.click(document.querySelector(".badge-tile.unlocked"));
    expect(screen.getByText(/Débloqué/)).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Continents" }));
    fireEvent.click(document.querySelector(".badge-tile.locked"));
    expect(screen.getByText("Verrouillé")).toBeTruthy();
    expect(document.querySelector(".badge-tile.unlocked")).toBeNull();
  });
  it("réinitialise le profil local uniquement après une déconnexion réussie", async () => {
    const { setUserProfile } = profile();
    api.signOut.mockRejectedValueOnce(new Error("Indisponible")).mockResolvedValue({});
    await click("Se déconnecter");
    expect(screen.getByText("Indisponible")).toBeTruthy();
    expect(setUserProfile).not.toHaveBeenCalled();
    await click("Se déconnecter");
    const stored = JSON.parse(localStorage.getItem("tvrs-user-profile"));
    expect(stored).toMatchObject({ id: "guest", xp: 0, unlockedBadges: [] });
    expect(setUserProfile).toHaveBeenCalledWith(stored);
  });
});
