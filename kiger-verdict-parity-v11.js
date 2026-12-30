(function () {
  if (window.__KIGER_VERDICT_PARITY_V11_CLEAN__) return;
  window.__KIGER_VERDICT_PARITY_V11_CLEAN__ = true;

  function num(s) {
    const n = Number(String(s || "").replace(/[^0-9.-]/g, ""));
    return Number.isFinite(n) ? n : 0;
  }

  function fixMathAndBadges() {
    document.querySelectorAll("*").forEach((el) => {
      if (el.children.length > 0) return;
      const t = (el.textContent || "").trim();

      const m = t.match(/Total Dev:\s*\$([0-9,]+)\s*\|\s*Total Exit:\s*\$([0-9,]+)\s*\|\s*Net:\s*-?\$[0-9,]+/i);
      if (m) {
        const dev = num(m[1]);
        const exit = num(m[2]);
        const net = exit - dev;
        const fmt = (net < 0 ? "-$" : "$") + Math.abs(Math.round(net)).toLocaleString();
        const next = t.replace(/Net:\s*-?\$[0-9,]+/i, "Net: " + fmt);
        if (next !== t) el.textContent = next;
      }

      if (/\bPASS\b/i.test(t)) {
        const host = el.closest(".card, section, tr, .memo-banner, [data-uw-panel]") || document.body;
        const blob = host.textContent || "";
        if (/-\$[0-9,]+|-\d+(\.\d+)?%/.test(blob)) {
          el.textContent = t.replace(/\bPASS\b/gi, "FAIL / HOLD");
          el.style.background = "#7f1d1d";
          el.style.color = "#ffffff";
        }
      }
    });
  }

  document.addEventListener("DOMContentLoaded", fixMathAndBadges);
  window.addEventListener("hashchange", () => setTimeout(fixMathAndBadges, 140));
  setTimeout(fixMathAndBadges, 500);
})();
