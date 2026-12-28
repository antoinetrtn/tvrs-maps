import { useEffect, useMemo, useState } from "react";

import { pending } from "../solo";

// A single temporary action, only on explicit selection of an owned country.
export function useCountryAction(active, { rows, inCombo, globe }, run) {
  const [id, setId] = useState(null);
  const row = active && !inCombo && rows.find((item) => item.id === id);
  const perf = useMemo(() => ({ ...globe.perfProfile, maxLabels: 0 }), [globe.perfProfile]);
  useEffect(() => {
    setId(null);
  }, [active, run, inCombo, globe.selectedCountry]);
  useEffect(() => {
    if (!row) return;
    const timeout = setTimeout(() => setId(null), 5500);
    const close = (e) => {
      if (e.key === "Escape") setId(null);
    };
    document.addEventListener("keydown", close);
    return () => {
      clearTimeout(timeout);
      document.removeEventListener("keydown", close);
    };
  }, [row]);
  function open() {
    setId(null);
    if (row && pending(row) > 0) globe.onCountrySelect(row.id);
  }
  function select(key) {
    if (row && key === row.id) return open();
    if (!inCombo && rows.some((r) => r.id === key && pending(r) < 0)) {
      setId(key);
      return;
    }
    setId(null);
    globe.onCountrySelect(key);
  }
  return {
    row,
    open,
    globe: active
      ? {
          ...globe,
          selectedCountry: row ? row.id : globe.selectedCountry,
          perfProfile: row ? perf : globe.perfProfile,
          onCountrySelect: select,
        }
      : globe,
  };
}

export function useUpgradeOffer(latest, inCombo, run) {
  const [dismissed, dismiss] = useState(null);
  useEffect(() => {
    dismiss(null);
  }, [run]);
  useEffect(() => {
    if (inCombo) dismiss(latest);
  }, [inCombo, latest]);
  return latest && !inCombo && dismissed !== latest;
}
