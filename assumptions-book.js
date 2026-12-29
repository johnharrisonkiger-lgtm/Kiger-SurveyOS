(function () {
  const STORAGE_KEY = "kiger_assumptions_v1";
  const FALLBACK = {
    version: "2026.12-v1",
    inflationIndex: 1.0,
    roadRowFt: 50,
    roadRatePerLf: 115,
    utilPerLot: 9200,
    softCostPct: 0.16,
    defaultCompPerAc: 185000,
    compPresets: {
      forsyth_dev: { label: "Forsyth / Triad Dev", compPerAc: 185000 },
      davie_dev: { label": "Davie / Bermuda Run", "compPerAc: 225000 },
      commercial_pad: { "label": "Commercial Pad", "compPerAc": 310000 },
      raw_buffer: { "label": "Raw / Buffer Land", "compPerAc": 65000 }
    }
  };

  function readLocal() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "null"); }
    catch (_) { return null; }
  }

  let current = Object.assign({}, FALLBACK, readLocal() || {});

  fetch("kiger-assumptions.json", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : null))
    .then((json) => {
      if (!json) return;
      const saved = readLocal();
      current = Object.assign({}, FALLBACK, json, saved && saved._override ? saved : {});
      window.dispatchEvent(new CustomEvent("kiger:assumptions-updated", { detail: current }));
    })
    .catch(() => {});

  window.KigerAssumptions = {
    get() { return Object.assign({}, current); },
    effective() {
      const idx = Number(current.inflationIndex) || 1.0;
      return {
        version: current.version,
        inflationIndex: idx,
        roadRowFt: Number(current.roadRowFt) || 50,
        roadRatePerLf: Math.round((Number(current.roadRatePerLf) || 115) * idx),
        utilPerLot: Math.round((Number(current.utilPerLot) || 9200) * idx),
        softCostPct: Number(current.softCostPct) || 0.16,
        compPerAc: Math.round((Number(current.defaultCompPerAc) || 185000) * idx),
        compPresets: current.compPresets || FALLBACK.compPresets
      };
    },
    set(patch, persistOverride = true) {
      current = Object.assign({}, current, patch, { _override: persistOverride });
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(current)); } catch (_) {}
      window.dispatchEvent(new CustomEvent("kiger:assumptions-updated", { detail: current }));
      return this.effective();
    },
    resetToFile() {
      try { localStorage.removeItem(STORAGE_KEY); } catch (_) {}
      current = Object.assign({}, FALLBACK, { _override: false });
      window.dispatchEvent(new CustomEvent("kiger:assumptions-updated", { detail: current }));
    }
  };
})();
