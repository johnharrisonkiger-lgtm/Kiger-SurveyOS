(function () {
  const BUS_KEY = "kiger_active_deal_bus_v1";
  const V8_DB_KEY = "kiger_v8_deals_db";

  function readV8Db() {
    try { return JSON.parse(localStorage.getItem(V8_DB_KEY) || "{}"); }
    catch (_) { return {}; }
  }

  function getActiveDealName() {
    const v8Sel = document.getElementById("v8DealSelect");
    if (v8Sel && v8Sel.value) return v8Sel.value.trim();
    const bus = readBus();
    if (bus && bus.dealName) return bus.dealName;
    const db = readV8Db();
    return Object.keys(db)[0] || "BINGHAM & PARKS";
  }

  function readBus() {
    try { return JSON.parse(localStorage.getItem(BUS_KEY) || "null"); }
    catch (_) { return null; }
  }

  function writeBus(payload) {
    try { localStorage.setItem(BUS_KEY, JSON.stringify(payload)); } catch (_) {}
    window.dispatchEvent(new CustomEvent("kiger:deal-bus-updated", { detail: payload }));
  }

  function buildPayloadFromSandbox() {
    const dealName = getActiveDealName();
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

    const roadBase = Math.round(roadLf * roadRate);
    const utilTotal = Math.round(parcels.length * utilRate);
    const hardTotal = roadBase + utilTotal;
    const softTotal = Math.round(hardTotal * 0.16);
    const exitTotal = parcels.reduce((s, p) => {
      const explicit = Number(p.exitPrice);
      if (p.exitLocked && explicit > 0) return s + explicit;
      const ac = Number(p.acres) || 0;
      return s + (explicit > 0 ? explicit : Math.round(ac * compPerAc));
    }, 0);

    return {
      dealName,
      parcelCount: parcels.length,
      totalAcres: Number(totalAcres.toFixed(2)),
      roadLf: Math.round(roadLf),
      roadRate,
      utilRate,
      compPerAc,
      purchase,
      roadBase,
      utilTotal,
      hardTotal,
      softTotal,
      allInBasis: purchase + hardTotal + softTotal,
      exitTotal,
      netSketch: exitTotal - (purchase + hardTotal + softTotal),
      updatedAt: new Date().toISOString()
    };
  }

  function applyBusToTabs(targetTab) {
    const snap = buildPayloadFromSandbox();
    writeBus(snap);

    // Sync deal selectors across Stage 2, 3, 4, 5
    const ids = ["activeDealSelect", "dealSelect", "deskDealSelect", "costsDealSelect", "capitalDealSelect", "reportDealSelect"];
    ids.forEach((id) => {
      const sel = document.getElementById(id);
      if (!sel) return;
      let opt = Array.from(sel.options).find((o) => (o.textContent || "").trim().toLowerCase() === snap.dealName.toLowerCase());
      if (!opt && snap.dealName) {
        opt = document.createElement("option");
        opt.value = snap.dealName;
        opt.textContent = snap.dealName;
        sel.appendChild(opt);
      }
      if (opt) {
        sel.value = opt.value;
        sel.dispatchEvent(new Event("change", { bubbles: true }));
      }
    });

    // Hydrate Stage 3 cost fields if present
    const setField = (selectors, val) => {
      if (!(val > 0)) return;
      for (const s of selectors) {
        const el = document.querySelector(s);
        if (el) {
          el.value = val;
          el.dispatchEvent(new Event("input", { bubbles: true }));
          el.dispatchEvent(new Event("change", { bubbles: true }));
          break;
        }
      }
    };
    setField(['input[data-cost="land"]', '#costLandBid', '#d-land'], snap.purchase);
    setField(['input[data-cost="road"]', '#costRoadBase', '#d-hard'], snap.roadBase);
    setField(['input[data-cost="util"]', '#costUtilities', '#d-util'], snap.utilTotal);

    // Update visible zero-state cards if native router left them at $0
    document.querySelectorAll("section:not([style*='display: none']) .kpi-card, section:not([style*='display: none']) [data-kpi]").forEach((card) => {
      const txt = (card.textContent || "").toLowerCase();
      const valEl = card.querySelector("strong, .kpi-val, .value, h3, h4") || card;
      if (!valEl || !/^\$0(\.00)?$/.test((valEl.textContent || "").trim())) return;
      if (txt.includes("land")) valEl.textContent = "$" + snap.purchase.toLocaleString();
      else if (txt.includes("soft")) valEl.textContent = "$" + snap.softTotal.toLocaleString();
      else if (txt.includes("hard")) valEl.textContent = "$" + snap.hardTotal.toLocaleString();
      else if (txt.includes("basis") || txt.includes("all-in")) valEl.textContent = "$" + snap.allInBasis.toLocaleString();
      else if (txt.includes("exit")) valEl.textContent = "$" + snap.exitTotal.toLocaleString();
      else if (txt.includes("profit") || txt.includes("net")) valEl.textContent = "$" + snap.netSketch.toLocaleString();
    });

    if (typeof window.renderDeals === "function") window.renderDeals();
    if (typeof window.updateAutoYield === "function") window.updateAutoYield();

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
        box-shadow: 0 1px 3px rgba(15, 23, 42, 0.12) !important;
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
      <div id="ksbMetrics" style="display:flex;flex-wrap:wrap;gap:14px;align-items:center;">Loading deal bus...</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" id="ksbSyncCosts" style="padding:7px 12px;border-radius:7px;font-weight:700;cursor:pointer;">Sync &amp; Open 3. Costs &amp; Bids →</button>
        <button type="button" id="ksbSyncDesk" style="padding:7px 12px;border-radius:7px;font-weight:700;cursor:pointer;">Sync &amp; Open 2. Underwrite →</button>
      </div>
    `;
    sandbox.appendChild(bar);
    document.getElementById("ksbSyncCosts").addEventListener("click", () => applyBusToTabs("costs"));
    document.getElementById("ksbSyncDesk").addEventListener("click", () => applyBusToTabs("desk"));
  }

  function tick() {
    injectCohesiveStyles();
    ensureBottomBar();
    const snap = buildPayloadFromSandbox();
    writeBus(snap);
    const m = document.getElementById("ksbMetrics");
    if (m) {
      m.innerHTML = `
        <span>Deal: <strong>${snap.dealName}</strong></span>
        <span>Parcels: <strong>${snap.parcelCount}</strong> (${snap.totalAcres} ac)</span>
        <span>Road: <strong>$${snap.roadBase.toLocaleString()}</strong></span>
        <span>Sketch Exit: <strong>$${snap.exitTotal.toLocaleString()}</strong></span>
        <span>Pre-Bid Spread: <strong>$${snap.netSketch.toLocaleString()}</strong></span>
      `;
    }
    if (location.hash && !location.hash.includes("/sandbox")) {
      applyBusToTabs(null);
    }
  }

  window.kigerPushSandboxToCostsAndDesk = applyBusToTabs;
  window.kigerGetDealBus = readBus;
  window.addEventListener("hashchange", () => setTimeout(() => applyBusToTabs(null), 120));
  setInterval(tick, 500);
})();
