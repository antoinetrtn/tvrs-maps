import { STORAGE_KEYS } from "../config/gameConstants";
import { isGuestLaunch } from "../multiplayer/conquestLink";
import { isSupabaseConfigured } from "../services/supabaseClient";

export function readInitialPeacefulMode() {
  try {
    const p = localStorage.getItem(STORAGE_KEYS.peacefulMode);
    if (p !== null) {
      return p === "true";
    }
    const h = localStorage.getItem(STORAGE_KEYS.hardcoreMode);
    if (h !== null) {
      return h === "false";
    }
  } catch {}
  return false;
}

export function tryFocusGameInput(input) {
  if (!input || document.activeElement === input) {
    return;
  }
  try {
    input.focus({ preventScroll: true });
  } catch {
    input.focus();
  }
}

export function shouldShowInitialAuthModal(session) {
  if (isSupabaseConfigured && session === null) {
    return !isGuestLaunch();
  }
  return false;
}
