import { useEffect, useRef } from "react";

// Keep the game URL intact. Moving between two countries replaces the current
// sheet, so both the browser and the visible Back control lead to the list.
export function useAtlasTrail({ view, setView, back }, progress) {
  const key = useRef(null);
  const select = progress?.select;
  useEffect(() => {
    if (!select) return;
    function pop(e) {
      if (!key.current) return;
      const state = e.state?.mapsAtlas;
      const inList = state?.key === key.current;
      select(inList ? state.id : null);
      setView(inList ? "groups" : "score");
    }
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, [select, setView]);
  function open(id) {
    key.current ??= Date.now();
    const entry = (value) => ({ ...history.state, mapsAtlas: { key: key.current, id: value } });
    if (view === "score") history.pushState(entry(null), "");
    if (id) {
      if (progress.selected) history.replaceState(entry(id), "");
      else history.pushState(entry(id), "");
    }
    select(id);
    setView("groups");
  }
  function previous() {
    if (!select || view !== "groups") return back();
    if (key.current && history.state?.mapsAtlas?.key === key.current) return history.back();
    if (progress.selected) select(null);
    else back();
  }
  return { open, back: previous };
}
