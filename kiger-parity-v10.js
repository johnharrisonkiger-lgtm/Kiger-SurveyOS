(function () {
  if (window.__KIGER_PARITY_V10__) return;
  window.__KIGER_PARITY_V10__ = true;

  function num(el) {
    if (!el) return 0;
    const v = Number(String(el.textContent || el.value || "").replace(/[^0-9.-]/g, ""));
    return Number.isFinite(v) ? v : 0;
  }

  function reconcileMargins() {
    const basisEl = document.querySelector("#uw-basis, [data-uw-basis]");
    const exitEl = document.querySelector("#uw-exit, [data-uw-exit]");
    const marginEl = document.querySelector("#uw-margin, [data-uw-margin]");
    const memoMarginEl = document.querySelector("#memo-margin, [data-memo-margin]");

    const basis = num(basisEl);
    const exit = num(exitEl);
    if (basis > 0 && exit > 0) {
      const pct = (((exit - basis) / exit) * 100).toFixed(1) + "%";
      if (marginEl && marginEl.textContent.trim() !== pct) marginEl.textContent = pct;
      if (memoMarginEl && memoMarginEl.textContent.trim() !== pct) memoMarginEl.textContent = pct;
    }
  }

  if (window.KigerStoreV7 && typeof window.KigerStoreV7.subscribe === "function") {
    window.KigerStoreV7.subscribe(reconcileMargins);
  }
  document.addEventListener("DOMContentLoaded", reconcileMargins);
  window.addEventListener("hashchange", () => setTimeout(reconcileMargins, 120));
})();
