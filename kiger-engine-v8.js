(function () {
  if (window.__KIGER_ENGINE_V8__) return;
  window.__KIGER_ENGINE_V8__ = true;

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

  const JUNK_RE = /^(active deal|no parcel boundary.*|needs audit|no notes\.|no estimates\.|no draws\.|no sales\.|no comps.*|in progress|draft|pending|tbd|lot [a-z0-9]+|\d[\d,]*(\.\d+)?)$/i;

  function isJunkLabel(label) {
    const t = String(label || "").trim();
    if (!t) return true;
    if (JUNK_RE.test(t)) return true;
    if (COUNTIES.has(t.toLowerCase())) return true;
    return false;
  }

  function computeRollup(deal) {
    const d = deal || {};
    const basis = Number(d.basis ?? d.totalDev ?? 0) || 0;
    const exit = Number(d.exit ?? d.totalExit ?? 0) || 0;
    const unlev = Number(d.unlevReturnPct ?? 0) || 0;
    const lev = Number(d.levReturnPct ?? 0) || 0;
    const net = exit - basis;
    const marginPct = exit > 0 ? (net / exit) * 100 : 0;
    const negativeLeverage = lev < unlev;

    let verdict = "UNVERIFIED";
    if (basis <= 0 || exit <= 0) {
      verdict = "UNVERIFIED (MISSING BASIS/EXIT)";
    } else if (net < 0 || marginPct < 15 || negativeLeverage) {
      verdict = negativeLeverage ? "FAIL (NEGATIVE LEVERAGE)" : "FAIL / HOLD";
    } else if (marginPct >= 22) {
      verdict = "STRONG PASS";
    } else {
      verdict = "PASS (WATCH)";
    }

    return { basis, exit, net, marginPct, negativeLeverage, verdict };
  }

  function scrubSelect(selectEl, validNames) {
    if (!selectEl) return;
    const allowed = new Set((validNames || []).map((n) => String(n).trim().toLowerCase()));
    const prev = selectEl.value;
    Array.from(selectEl.options).forEach((opt) => {
      const txt = (opt.textContent || "").trim();
      if (isJunkLabel(txt) || (allowed.size && !allowed.has(txt.toLowerCase()))) {
        opt.remove();
      }
    });
    if (prev && Array.from(selectEl.options).some((o) => o.value === prev)) {
      selectEl.value = prev;
    }
  }

  window.KigerEngineV8 = { isJunkLabel, computeRollup, scrubSelect };
})();
