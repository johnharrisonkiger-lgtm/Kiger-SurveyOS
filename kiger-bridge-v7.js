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
  const JUNK_RE = /^(active deal|no parcel boundary.*|needs audit|no notes\.|no estimates\.|no draws\.|no sales\.|in progress|\d[\d,]*(\.\d+)?)$/i;

  function syncDealSelects() {
    const activeDeals = window.KigerStoreV7.list().filter((d) => d && d.status !== "archived");
    const sel = document.getElementById("v8DealSelect");
    if (sel) {
      Array.from(sel.options).forEach((opt) => {
        const t = (opt.textContent || "").trim();
        if (!t || JUNK_RE.test(t) || COUNTIES.has(t.toLowerCase())) opt.remove();
      });
      activeDeals.forEach((d) => {
        if (!Array.from(sel.options).some((o) => o.value === d.name || o.value === d.id)) {
          const opt = document.createElement("option");
          opt.value = d.name;
          opt.textContent = d.name;
          sel.appendChild(opt);
        }
      });
    }
    if (!Array.isArray(window.currentDeals)) window.currentDeals = [];
    const gSel = document.getElementById("global-deal");
    activeDeals.forEach((d) => {
      if (!window.currentDeals.some((x) => x.project_id === d.id)) {
        window.currentDeals.push({
          project_id: d.id,
          id: d.id,
          name: d.name,
          county: d.county || "Forsyth",
          acres: Number(d.scout?.acres) || 0,
          lots: Number(d.geometry?.lots) || 0,
          desktop_land_bid: Number(d.scout?.landBid) || 0,
          ltc_pct: Number(d.capital?.ltcPct) || 65,
          debt_ir_pct: Number(d.capital?.ratePct) || 7.0,
          hold_months: 18
        });
      }
      if (gSel && !Array.from(gSel.options).some((o) => o.value === d.id)) {
        const opt = document.createElement("option");
        opt.value = d.id;
        opt.textContent = d.name;
        gSel.appendChild(opt);
      }
    });
  }

  function enforceZeroDataAndLeverageGuard() {
    const verdict = document.getElementById("uw-verdict") || document.querySelector("[data-uw-verdict]");
    const basisEl = document.getElementById("uw-basis");
    const basisVal = basisEl ? Number(String(basisEl.textContent || "").replace(/[^0-9.]/g, "")) : 0;
    if (verdict && basisVal <= 0 && /great deal|good deal/i.test(verdict.textContent || "")) {
      verdict.textContent = "UNVERIFIED (0 BASIS / COMPS)";
    }
  }

  document.addEventListener("DOMContentLoaded", () => { syncDealSelects(); enforceZeroDataAndLeverageGuard(); });
  window.addEventListener("hashchange", () => setTimeout(() => { syncDealSelects(); enforceZeroDataAndLeverageGuard(); }, 100));
})();
