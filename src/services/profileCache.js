export function readCachedLocalProfile() {
  try {
    const cached = localStorage.getItem("tvrs-user-profile");
    if (cached) return JSON.parse(cached);
  } catch {}
  return {};
}
