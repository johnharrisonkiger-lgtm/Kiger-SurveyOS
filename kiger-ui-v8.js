(function () {
  if (window.__KIGER_UI_V8__) return;
  window.__KIGER_UI_V8__ = true;

  const LABELS = {
    scout: "Scout",
    sandbox: "Site Builder",
    desk: "Underwrite",
    costs: "Costs & Bids",
    capital: "Capital",
    report: "Memo",
    assumptions: "Assumptions",
    settings: "Settings"
  };

  function parseMoney(txt) {
    const n = Number(String(txt || "").replace(/[^0-9.-]/g, ""));
    return Number.isFinite(n) ? n : 0;
  }

  function normalizeNav() {
    document.querySelectorAll("nav.topnav button[data-tab], #topnav button[data-tab]").forEach((btn) => {
      const key = btn.getAttribute("data-tab");
      if (LABELS[key] && btn.textContent.trim() !== LABELS[key]) {
        btn.textContent = LABELS[key];
      }
    });
  }

  function guardVerdicts() {
    document.querySelectorAll("*").forEach((el) => {
      if (el.children.length > 0) return;
      const t = (el.textContent || "").trim();
      if (/^PASS$/i.test(t)) {
        const card = el.closest(".card, section, tr, .memo-banner");
        const blob = card ? card.textContent || "" : "";
        if (/-\d+(\.\d+)?%/.test(blob) || /-\$[0-9,]+/.test(blob)) {
          el.textContent = "FAIL / HOLD";
          el.style.color = "#b91c1c";
          el.style.fontWeight = "800";
        }
      }
    });
  }

  function fixSandboxHeaderMath() {
    const bar = document.getElementById("kigerSandboxHeader") || document.querySelector("[data-sandbox-totals]");
    if (!bar) return;
    const dev = parseMoney(bar.dataset.dev);
    const exit = parseMoney(bar.dataset.exit);
    if (dev > 0 && exit > 0) {
      bar.dataset.net = String(exit - dev);
    }
  }

  function scrubSelectors() {
    const storeDeals = window.KigerStoreV7 && typeof window.KigerStoreV7.list === "function"
      ? window.KigerStoreV7.list().filter((d) => d && d.status !== "archived").map((d) => d.name)
      : [];
    if (window.KigerEngineV8) {
      window.KigerEngineV8.scrubSelect(document.getElementById("v8DealSelect"), storeDeals);
    }
  }

  function run() {
    normalizeNav();
    guardVerdicts();
    fixSandboxHeaderMath();
    scrubSelectors();
  }

  if (window.KigerStoreV7 && typeof window.KigerStoreV7.subscribe === "function") {
    window.KigerStoreV7.subscribe(run);
  }
  document.addEventListener("DOMContentLoaded", run);
  window.addEventListener("hashchange", () => setTimeout(run, 120));
})();
