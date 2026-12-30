(function () {
  if (window.__KIGER_PARITY_V10__) return;
  window.__KIGER_PARITY_V10__ = true;

  function num(id) {
    const el = document.getElementById(id);
    if (!el) return 0;
    const v = Number(String(el.textContent || el.value || "").replace(/[^0-9.-]/g, ""));
    return Number.isFinite(v) ? v : 0;
  }

  function reconcileParity() {
    const basis = num("a-sum-total") || num("a-sum-dev");
    const uwCard = document.getElementById("uw-card");
    if (!uwCard || basis <= 0) return;
    uwCard.dataset.kigerLedgerBasis = String(Math.round(basis));
  }

  if (window.KigerStoreV7 && typeof window.KigerStoreV7.subscribe === "function") {
    window.KigerStoreV7.subscribe(reconcileParity);
  }
  document.addEventListener("DOMContentLoaded", reconcileParity);
  window.addEventListener("hashchange", () => setTimeout(reconcileParity, 120));
})();
