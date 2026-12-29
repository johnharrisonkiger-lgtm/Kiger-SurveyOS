(function () {
  if (window.__KIGER_BRIDGE_V7__ || !window.KigerStoreV7) return;
  window.__KIGER_BRIDGE_V7__ = true;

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

  function syncDealSelects() {
    const allDeals = window.KigerStoreV7.list();
    const activeDeals = allDeals.filter((d) => d && d.status !== "archived");
    const archivedIds = new Set(allDeals.filter((d) => d && d.status === "archived").map((d) => d.id));
    const archivedNames = new Set(allDeals.filter((d) => d && d.status === "archived").map((d) => String(d.name || "").toLowerCase()));

    const sel = document.getElementById("v8DealSelect");
    if (sel) {
      const prev = sel.value;
      Array.from(sel.options).forEach((opt) => {
        const t = (opt.textContent || "").trim();
        if (!t || JUNK_RE.test(t) || COUNTIES.has(t.toLowerCase()) || archivedNames.has(t.toLowerCase())) opt.remove();
      });
      const seen = new Set();
      activeDeals.forEach((d) => {
        const key = String(d.name || "").toLowerCase();
        if (!key || seen.has(key)) return;
        seen.add(key);
        if (!Array.from(sel.options).some((o) => o.value === d.name)) {
          const opt = document.createElement("option");
          opt.value = d.name;
          opt.textContent = d.name;
          sel.appendChild(opt);
        }
      });
      if (prev && Array.from(sel.options).some((o) => o.value === prev)) sel.value = prev;
    }

    if (!Array.isArray(window.currentDeals)) window.currentDeals = [];
    window.currentDeals = window.currentDeals.filter((x) => !archivedIds.has(x.project_id) && !archivedNames.has(String(x.name || "").toLowerCase()));

    const gSel = document.getElementById("global-deal");
    if (gSel) {
      Array.from(gSel.options).forEach((o) => {
        if (archivedIds.has(o.value) || archivedNames.has((o.textContent || "").trim().toLowerCase())) o.remove();
      });
    }

    activeDeals.forEach((d) => {
      const hydrated = {
        project_id: d.id,
        id: d.id,
        name: d.name,
        county: d.county || "Forsyth",
        acres: Number(d.scout?.acres) || 0,
        lots: Number(d.geometry?.lots) || 0,
        desktop_land_bid: Number(d.scout?.landBid) || 0,
        ltc_pct: Number(d.capital?.ltcPct) || 65,
        debt_ir_pct: Number(d.capital?.ratePct) || 7.0,
        hold_months: Number(d.capital?.holdMonths) || 18,
        source_type: "kiger_v7"
      };
      const idx = window.currentDeals.findIndex((x) => x.project_id === d.id || String(x.name || "").toLowerCase() === String(d.name || "").toLowerCase());
      if (idx >= 0) window.currentDeals[idx] = Object.assign({}, window.currentDeals[idx], hydrated);
      else window.currentDeals.push(hydrated);

      if (gSel && !Array.from(gSel.options).some((o) => o.value === d.id)) {
        const opt = document.createElement("option");
        opt.value = d.id;
        opt.textContent = d.name;
        gSel.appendChild(opt);
      }
    });
  }

  function parseNum(idOrEl) {
    const el = typeof idOrEl === "string" ? document.getElementById(idOrEl) : idOrEl;
    if (!el) return 0;
    const n = Number(String(el.textContent || el.value || "").replace(/[^0-9.-]/g, ""));
    return Number.isFinite(n) ? n : 0;
  }

  function enforceZeroDataAndLeverageGuard() {
    const verdict = document.getElementById("uw-verdict") || document.querySelector("[data-uw-verdict]");
    const basisVal = parseNum("uw-basis");
    const exitVal = parseNum("uw-exit");
    const unlevIrr = parseNum("uw-unlev-irr");
    const levIrr = parseNum("uw-lev-irr");
    const roc = parseNum("uw-roc");
    const debtIr = parseNum("uw-debt-ir");

    if (verdict && (basisVal <= 0 || exitVal <= 0) && /great deal|good deal|pass|go/i.test(verdict.textContent || "")) {
      verdict.textContent = "UNVERIFIED (0 BASIS / EXIT / COMPS)";
    }

    const negLev = (unlevIrr > 0 && levIrr > 0 && levIrr < unlevIrr) || (roc > 0 && debtIr > 0 && roc < debtIr);
    let badge = document.getElementById("kigerNegLevBadgeV7");
    if (negLev && verdict && verdict.parentElement) {
      if (!badge) {
        badge = document.createElement("span");
        badge.id = "kigerNegLevBadgeV7";
        badge.style.cssText = "margin-left:8px;padding:3px 8px;border-radius:6px;background:#7f1d1d;color:#fff;font-size:11px;font-weight:700;";
        badge.textContent = "NEGATIVE LEVERAGE";
        verdict.parentElement.appendChild(badge);
      }
    } else if (badge) {
      badge.remove();
    }
  }

  function refreshAll() {
    syncDealSelects();
    enforceZeroDataAndLeverageGuard();
  }

  window.KigerStoreV7.subscribe(refreshAll);
  document.addEventListener("DOMContentLoaded", refreshAll);
  window.addEventListener("hashchange", () => setTimeout(refreshAll, 100));
})();
