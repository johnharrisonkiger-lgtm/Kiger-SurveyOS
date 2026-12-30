(function () {
  if (window.__KIGER_FINAL_GUARD_V12__) return;
  window.__KIGER_FINAL_GUARD_V12__ = true;

  const COUNTIES = new Set([
    "alamance","alexander","alleghany","anson","ashe","avery","beaufort","bertie","bladen","brunswick",
    "buncombe","burke","cabarrus","caldwell","camden","carteret","caswell","catawba","chatham","cherokee",
    "chowan","clay","cleveland","columbus","craven","cumberland","currituck","dare","davidson","davie",
    "duplin","durham","edgecombe","forsyth","franklin","gaston","gates","graham","granville","greene",
    "guilford","halifax","harnett","haywood","henderson","hertford","hoke","hyde","iredell","jackson",
    "johnston","jones","lee","lenoir","lincoln","macon","madison","martin","mcdowell","mecklenburg",
    "mitchell","montgomery","moore","nash","new hanover","northampton","onslow","orange","pamlico",
    "pasquotank","pender","perquimans","person","pitt","polk","randolph","richmond","robeson","rockingham",
    "rowan","rutherford","sampson","scotland","stanly","stokes","surry","swain","transylvania","tyrrell",
    "union","vance","wake","warren","washington","watauga","wayne","wilkes","wilson","yadkin","yancey"
  ]);

  function num(s) {
    const n = Number(String(s || "").replace(/[^0-9.-]/g, ""));
    return Number.isFinite(n) ? n : 0;
  }

  function dedupeStoreOnce() {
    if (!window.KigerStoreV7 || typeof window.KigerStoreV7.list !== "function") return;
    const deals = window.KigerStoreV7.list();
    const byNorm = new Map();
    deals.forEach((d) => {
      if (!d || d.status === "archived") return;
      const norm = String(d.name || d.id || "").replace(/^\d+\s+/, "").trim().toLowerCase();
      if (!norm) return;
      const existing = byNorm.get(norm);
      if (!existing) {
        byNorm.set(norm, d);
        return;
      }
      const keepExisting = !/^\d+\s+/.test(String(existing.name || ""));
      const loser = keepExisting ? d : existing;
      const winner = keepExisting ? existing : d;
      byNorm.set(norm, winner);
      if (typeof window.KigerStoreV7.archive === "function") {
        window.KigerStoreV7.archive(loser.id, "Auto-merged prefix duplicate into " + winner.id);
      }
    });
  }

  function scrubDealSelector() {
    const sel = document.getElementById("v8DealSelect");
    if (!sel) return;
    const seen = new Set();
    const prev = sel.value;
    Array.from(sel.options).forEach((opt) => {
      const txt = (opt.textContent || "").trim();
      const low = txt.toLowerCase();
      const isJunk = !txt || /^[0-9,.\s]+$/.test(txt) || COUNTIES.has(low) || /^(no estimates|needs audit|in progress|active deal)\.?$/i.test(txt);
      if (isJunk || seen.has(low)) opt.remove();
      else seen.add(low);
    });
    if (prev && Array.from(sel.options).some((o) => o.value === prev)) sel.value = prev;
  }

  function fixVerdictsAndNet() {
    document.querySelectorAll("*").forEach((el) => {
      if (el.children.length > 0) return;
      const t = (el.textContent || "").trim();
      if (!t) return;

      const hdr = t.match(/Total Dev:\s*\$([0-9,]+)\s*\|\s*Total Exit:\s*\$([0-9,]+)\s*\|\s*Net:\s*-?\$[0-9,]+/i);
      if (hdr) {
        const net = num(hdr[2]) - num(hdr[1]);
        const fmt = (net < 0 ? "-$" : "$") + Math.abs(Math.round(net)).toLocaleString();
        const next = t.replace(/Net:\s*-?\$[0-9,]+/i, "Net: " + fmt);
        if (next !== t) el.textContent = next;
      }

      if (/\bPASS\b/i.test(t)) {
        const host = el.closest(".card, section, tr, .memo-banner, [data-uw-panel], article") || document.body;
        const blob = host.textContent || "";
        if (/-\$[0-9,]+|-\d+(\.\d+)?%|\bALL-IN BASIS\s*\$0\b/i.test(blob)) {
          el.textContent = t.replace(/\bPASS\b/gi, "FAIL / HOLD");
          el.style.background = "#7f1d1d";
          el.style.color = "#ffffff";
          el.style.padding = "2px 6px";
          el.style.borderRadius = "5px";
        }
      }
    });
  }

  function run() {
    dedupeStoreOnce();
    scrubDealSelector();
    fixVerdictsAndNet();
  }

  if (window.KigerStoreV7 && typeof window.KigerStoreV7.subscribe === "function") {
    window.KigerStoreV7.subscribe(run);
  }
  document.addEventListener("DOMContentLoaded", run);
  window.addEventListener("hashchange", () => setTimeout(run, 140));
  setTimeout(run, 400);
})();
