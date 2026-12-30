(function () {
  if (window.__KIGER_VERDICT_PARITY_V11__) return;
  window.__KIGER_VERDICT_PARITY_V11__ = true;

  function parseNum(txt) {
    const n = Number(String(txt || "").replace(/[^0-9.-]/g, ""));
    return Number.isFinite(n) ? n : 0;
  }

  function enforceVerdicts() {
    document.querySelectorAll("*").forEach((el) => {
      if (el.children.length > 0) return;
      const t = (el.textContent || "").trim();
      if (/^(PASS|GREAT DEAL|GOOD DEAL)$/i.test(t) || /^VERDICT:\s*PASS\b/i.test(t)) {
        const host = el.closest(".card, section, tr, .memo-banner, [data-uw-panel]") || document.body;
        const txt = host.textContent || "";
        if (/-\$[0-9,]+|-\d+(\.\d+)?%|\$0\b/.test(txt)) {
          el.textContent = t.startsWith("VERDICT:") ? txt.replace(/PASS/i, "FAIL / HOLD") : "FAIL / HOLD";
          el.style.background = "#7f1d1d";
          el.style.color = "#ffffff";
          el.style.padding = "2px 6px";
          el.style.borderRadius = "5px";
        }
      }
    });
  }

  function reconcileHeaderMath() {
    document.querySelectorAll("*").forEach((el) => {
      if (el.children.length > 0) return;
      const t = el.textContent || "";
      const m = t.match(/Total Dev:\s*\$([0-9,]+)\s*\|\s*Total Exit:\s*\$([0-9,]+)\s*\|\s*Net:\s*-?\$([0-9,]+)/i);
      if (!m) return;
      const dev = parseNum(m[1]);
      const exit = parseNum(m[2]);
      const net = exit - dev;
      const fmt = (net < 0 ? "-$" : "$") + Math.abs(Math.round(net)).toLocaleString();
      const next = t.replace(/Net:\s*-?\$[0-9,]+/i, "Net: " + fmt);
      if (next !== t) el.textContent = next;
    });
  }

  function run() {
    enforceVerdicts();
    reconcileHeaderMath();
  }

  if (window.KigerStoreV7 && typeof window.KigerStoreV7.subscribe === "function") {
    window.KigerStoreV7.subscribe(run);
  }
  document.addEventListener("DOMContentLoaded", run);
  window.addEventListener("hashchange", () => setTimeout(run, 140));
})();
