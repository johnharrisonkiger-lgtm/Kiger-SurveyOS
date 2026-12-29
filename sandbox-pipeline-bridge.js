(function () {
  const V8_DB_KEY = "kiger_v8_deals_db";

  function readV8Db() {
    try { return JSON.parse(localStorage.getItem(V8_DB_KEY) || "{}"); }
    catch (_) { return {}; }
  }

  function getSandboxDealName() {
    const v8Sel = document.getElementById("v8DealSelect");
    if (v8Sel && v8Sel.value) return v8Sel.value.trim();
    const gSel = document.getElementById("global-deal");
    if (gSel && gSel.selectedOptions && gSel.selectedOptions[0]) {
      return gSel.selectedOptions[0].textContent.trim();
    }
    const db = readV8Db();
    return Object.keys(db)[0] || "";
  }

  function buildSnapshot() {
    const dealName = getSandboxDealName();
    const db = readV8Db();
    const rec = db[dealName] || Object.values(db)[0] || {};
    const parcels = Array.isArray(rec.parcels) ? rec.parcels : [];
    const roads = Array.isArray(rec.roadCorridors) ? rec.roadCorridors : [];

    const totalAcres = parcels.reduce((s, p) => s + (Number(p.acres) || 0), 0);
    const roadLf = roads.reduce((s, r) => s + (Number(r.lf) || 0), 0);
    const roadRate = Number(document.getElementById("v8RoadRate")?.value || rec.roadRate || 115) || 115;
    const utilRate = Number(document.getElementById("v8UtilRate")?.value || rec.utilRate || 4500) || 4500;
    const compPerAc = Number(document.getElementById("v8CompPerAc")?.value || rec.compPerAc || 0) || 0;
    const purchase = Number(
      document.getElementById("klbPurchase")?.value ||
      document.getElementById("v8PurchasePrice")?.value ||
      rec.acqCost || 0
    ) || 0;

    const roadTotal = Math.round(roadLf * roadRate);
    const utilTotal = Math.round(parcels.length * utilRate);
    const exitTotal = parcels.reduce((s, p) => {
      const explicit = Number(p.exitPrice);
      if (p.exitLocked && explicit > 0) return s + explicit;
      const ac = Number(p.acres) || 0;
      return s + (explicit > 0 ? explicit : Math.round(ac * compPerAc));
    }, 0);

    return {
      dealName,
      lots: parcels.length,
      acres: Number(totalAcres.toFixed(2)),
      roadLf: Math.round(roadLf),
      roadTotal,
      utilTotal,
      purchase,
      exitTotal,
      netSketch: exitTotal - (purchase + roadTotal + utilTotal)
    };
  }

  function syncToRealDealDesk(targetTab) {
    const snap = buildSnapshot();

    // 1. Sync the REAL #global-deal selector by matching deal name
    const gSel = document.getElementById("global-deal");
    if (gSel && snap.dealName) {
      const match = Array.from(gSel.options).find((o) =>
        (o.textContent || "").trim().toLowerCase().includes(snap.dealName.toLowerCase()) ||
        snap.dealName.toLowerCase().includes((o.textContent || "").trim().toLowerCase())
      );
      if (match && gSel.value !== match.value) {
        gSel.value = match.value;
        gSel.dispatchEvent(new Event("change", { bubbles: true }));
      }
    }

    // 2. Write directly into REAL Stage 1 / Stage 3 DOM inputs in deal-desk.html
    const setId = (id, val) => {
      const el = document.getElementById(id);
      if (el && val > 0) {
        el.value = val;
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
      }
    };
    setId("d-acres", snap.acres);
    setId("d-lots", snap.lots);
    setId("a-land", snap.purchase);
    setId("a-road", snap.roadTotal);
    setId("a-util", snap.utilTotal);

    // 3. Call the REAL deal-desk.html render & save functions
    try { if (typeof updateAutoYield === "function") updateAutoYield(); } catch (_) {}
    try { if (typeof renderCostSheet === "function") renderCostSheet(); } catch (_) {}
    try { if (typeof saveCostSheet === "function") saveCostSheet(); } catch (_) {}
    try { if (typeof renderUnderwriting === "function") renderUnderwriting(); } catch (_) {}
    try { if (typeof renderWaterfall === "function") renderWaterfall(); } catch (_) {}
    try { if (typeof renderEarnings === "function") renderEarnings(); } catch (_) {}
    try { if (typeof renderReport === "function") renderReport(); } catch (_) {}

    if (targetTab) {
      const btn = document.querySelector(`nav.topnav button[data-tab="${targetTab}"]`);
      if (btn) btn.click();
    }
  }

  function injectCohesiveStyles() {
    if (document.getElementById("kigerCohesiveTheme")) return;
    const style = document.createElement("style");
    style.id = "kigerCohesiveTheme";
    style.textContent = `
      #kigerLiveDealBar, #kigerSandboxBottomBar {
        background: #0f2342 !important;
        color: #f8fafc !important;
        border: 1px solid #1e3a8a !important;
        border-radius: 10px !important;
      }
      #kigerLiveDealBar label, #kigerLiveDealBar span { color: #e2e8f0 !important; }
      #kigerLiveDealBar input, #kigerLiveDealBar select {
        background: #ffffff !important;
        color: #0f172a !important;
        border: 1px solid #94a3b8 !important;
      }
      #kigerSandboxBottomBar button, #kigerLiveDealBar button {
        background: #1d4ed8 !important;
        color: #ffffff !important;
        border: 1px solid #60a5fa !important;
      }
    `;
    document.head.appendChild(style);
  }

  function ensureBottomBar() {
    const sandbox = document.getElementById("kigerV8Sandbox");
    if (!sandbox || document.getElementById("kigerSandboxBottomBar")) return;
    const bar = document.createElement("div");
    bar.id = "kigerSandboxBottomBar";
    bar.style.cssText = "display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;padding:12px 16px;margin-top:14px;font-size:12px;";
    bar.innerHTML = `
      <div id="ksbMetrics" style="display:flex;flex-wrap:wrap;gap:14px;align-items:center;"></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" id="ksbSyncCosts" style="padding:7px 12px;border-radius:7px;font-weight:700;cursor:pointer;">Sync to 3. Costs &amp; Bids →</button>
        <button type="button" id="ksbSyncDesk" style="padding:7px 12px;border-radius:7px;font-weight:700;cursor:pointer;">Sync to 2. Underwrite →</button>
      </div>
    `;
    sandbox.appendChild(bar);
    document.getElementById("ksbSyncCosts").addEventListener("click", () => syncToRealDealDesk("costs"));
    document.getElementById("ksbSyncDesk").addEventListener("click", () => syncToRealDealDesk("desk"));
  }

  function tick() {
    injectCohesiveStyles();
    ensureBottomBar();
    const m = document.getElementById("ksbMetrics");
    if (!m) return;
    const s = buildSnapshot();
    m.innerHTML = `
      <span>Deal: <strong>${s.dealName || "None"}</strong></span>
      <span>Parcels: <strong>${s.lots}</strong> (${s.acres} ac)</span>
      <span>Purchase: <strong>$${s.purchase.toLocaleString()}</strong></span>
      <span>Road: <strong>$${s.roadTotal.toLocaleString()}</strong></span>
      <span>Utils: <strong>$${s.utilTotal.toLocaleString()}</strong></span>
      <span>Sketch Exit: <strong>$${s.exitTotal.toLocaleString()}</strong></span>
    `;
  }

  window.kigerPushSandboxToCostsAndDesk = syncToRealDealDesk;
  setInterval(tick, 500);
})();

// VIDEO_BUGFIXES_V1
(function () {
  const BAD_OPTION_RE = /^(no estimates.|no draws.|in progress|needs audit|all|none|loading...|d[d,]*(.d+)?)$/i;
  const NC_COUNTIES = new Set(["alamance","alexander","alleghany","anson","ashe","avery","beaufort","bertie","bladen","brunswick","buncombe","burke","cabarrus","caldwell","camden","carteret","caswell","catawba","chatham","cherokee","chowan","clay","cleveland","columbus","craven","cumberland","currituck","dare","davidson","davie","duplin","durham","edgecombe","forsyth","franklin","gaston","gates","graham","granville","greene","guilford","halifax","harnett","haywood","henderson","hertford","hoke","hyde","iredell","jackson","johnston","jones","lee","lenoir","lincoln","macon","madison","martin","mcdowell","mecklenburg","mitchell","montgomery","moore","nash","new hanover","northampton","onslow","orange","pamlico","pasquotank","pender","perquimans","person","pitt","polk","randolph","richmond","robeson","rockingham","rowan","rutherford","sampson","scotland","stanly","stokes","surry","swain","transylvania","tyrrell","union","vance","wake","warren","washington","watauga","wayne","wilkes","wilson","yadkin","yancey"]);

  function cleanDealSelect() {
    const sel = document.getElementById("v8DealSelect");
    if (!sel) return;
    Array.from(sel.options).forEach((opt) => {
      const t = (opt.textContent || "").trim();
      if (!t) return;
      if (BAD_OPTION_RE.test(t) || NC_COUNTIES.has(t.toLowerCase())) {
        opt.remove();
      }
    });
  }

  function syncActiveNavTab() {
    const h = (location.hash || "").toLowerCase();
    let target = "scout";
    if (h.includes("/sandbox")) target = "sandbox";
    else if (h.includes("/desk")) target = "desk";
    else if (h.includes("/costs")) target = "costs";
    else if (h.includes("/capital")) target = "capital";
    else if (h.includes("/report")) target = "report";
    else if (h.includes("/assumptions")) target = "assumptions";
    else if (h.includes("/settings")) target = "settings";

    document.querySelectorAll("nav.topnav button[data-tab]").forEach((b) => {
      const isMatch = b.getAttribute("data-tab") === target;
      b.classList.toggle("active", isMatch);
    });
  }

  setInterval(() => {
    cleanDealSelect();
    syncActiveNavTab();
  }, 500);
})();
