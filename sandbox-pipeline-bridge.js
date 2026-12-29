(function () {
  const BRIDGE_KEY = "kiger_sandbox_to_deal_bridge_v1";

  function readSandboxState() {
    const dealSelect = document.getElementById("v8DealSelect");
    const dealName = (dealSelect && dealSelect.value ? dealSelect.value : "").trim() || "Active Deal";
    const dbKey = "kiger_v8_deals_db";
    let rec = {};
    try {
      const db = JSON.parse(localStorage.getItem(dbKey) || "{}");
      rec = db[dealName] || Object.values(db)[0] || {};
    } catch (_) {}

    const rows = Array.from(document.querySelectorAll("#v8SheetBody tr"));
    let totalAcres = 0, totalCost = 0, totalExit = 0, totalProfit = 0, parcelCount = 0;

    rows.forEach((tr) => {
      const acInp = tr.querySelector("[data-p-acres]");
      const exitInp = tr.querySelector("[data-p-exit]");
      if (!acInp && !exitInp) return;
      parcelCount += 1;
      const ac = Number(acInp && acInp.value) || 0;
      const cells = Array.from(tr.children).map((td) => (td.textContent || "").replace(/[^0-9.-]/g, ""));
      const costText = cells.find((c, idx) => idx >= 4 && c !== "") || "0";
      const costVal = Number(costText) || 0;
      const exitVal = Number(exitInp && exitInp.value) || 0;
      totalAcres += ac;
      totalCost += costVal;
      totalExit += exitVal;
      totalProfit += (exitVal - costVal);
    });

    const purchase = Number(
      document.getElementById("klbPurchase")?.value ||
      document.getElementById("v8PurchasePrice")?.value ||
      rec.acqCost || 0
    ) || 0;

    const roadLf = (rec.roadCorridors || []).reduce((s, r) => s + (Number(r.lf) || 0), 0);
    const roadRate = Number(document.getElementById("v8RoadRate")?.value || rec.roadRate || 115) || 115;
    const roadBase = Math.round(roadLf * roadRate);

    return {
      dealName,
      parcelCount,
      totalAcres: Number(totalAcres.toFixed(2)),
      purchase,
      roadLf,
      roadBase,
      totalCost: Math.round(totalCost),
      totalExit: Math.round(totalExit),
      totalProfit: Math.round(totalProfit),
      updatedAt: new Date().toISOString()
    };
  }

  function pushToCostsAndUnderwrite(goToTab) {
    const snap = readSandboxState();
    try { localStorage.setItem(BRIDGE_KEY, JSON.stringify(snap)); } catch (_) {}

    // Populate Stage 3 (Costs & Bids) inputs if present in DOM
    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el && val > 0) {
        el.value = val;
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
      }
    };
    setVal("d-acres", snap.totalAcres);
    setVal("d-lots", snap.parcelCount);
    setVal("d-hard", snap.roadBase);

    // Sync active deal dropdowns across Stage 2 & Stage 3 if matching option exists
    ["activeDealSelect", "dealSelect", "v8DealSelect"].forEach((id) => {
      const sel = document.getElementById(id);
      if (!sel) return;
      const match = Array.from(sel.options).find((o) => (o.textContent || "").trim().toLowerCase() === snap.dealName.toLowerCase());
      if (match) {
        sel.value = match.value;
        sel.dispatchEvent(new Event("change", { bubbles: true }));
      }
    });

    if (typeof window.renderDeals === "function") window.renderDeals();
    if (typeof window.updateAutoYield === "function") window.updateAutoYield();

    const targetTab = goToTab || "costs";
    const navBtn = document.querySelector(`nav.topnav button[data-tab="${targetTab}"]`);
    if (navBtn) navBtn.click();
  }

  function ensureBottomFooter() {
    const sandbox = document.getElementById("kigerV8Sandbox");
    if (!sandbox || document.getElementById("kigerSandboxBottomBar")) return;

    const bar = document.createElement("div");
    bar.id = "kigerSandboxBottomBar";
    bar.style.cssText = "display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;padding:12px 16px;margin-top:14px;background:#0f172a;color:#f8fafc;border-radius:10px;border:1px solid #334155;font-size:12px;";
    bar.innerHTML = `
      <div id="ksbMetrics" style="display:flex;flex-wrap:wrap;gap:14px;align-items:center;">
        <span>Sketch Exit: <strong>$0</strong></span>
        <span>Sketch Cost: <strong>$0</strong></span>
        <span>Sketch Spread (Pre-Bid): <strong style="color:#86efac;">$0</strong></span>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" id="ksbPushCosts" style="padding:7px 12px;border-radius:7px;border:none;background:#2563eb;color:#fff;font-weight:700;cursor:pointer;">Send to 3. Costs &amp; Bids →</button>
        <button type="button" id="ksbPushDesk" style="padding:7px 12px;border-radius:7px;border:1px solid #94a3b8;background:#1e293b;color:#fff;font-weight:700;cursor:pointer;">Advance to 2. Underwrite →</button>
      </div>
    `;
    sandbox.appendChild(bar);

    document.getElementById("ksbPushCosts").addEventListener("click", () => pushToCostsAndUnderwrite("costs"));
    document.getElementById("ksbPushDesk").addEventListener("click", () => pushToCostsAndUnderwrite("desk"));
  }

  function refreshMetrics() {
    ensureBottomFooter();
    const m = document.getElementById("ksbMetrics");
    if (!m) return;
    const snap = readSandboxState();
    m.innerHTML = `
      <span>Parcels: <strong>${snap.parcelCount}</strong> (${snap.totalAcres} ac)</span>
      <span>Sketch Exit: <strong>$${snap.totalExit.toLocaleString()}</strong></span>
      <span>Sketch Cost: <strong>$${snap.totalCost.toLocaleString()}</strong></span>
      <span>Pre-Bid Spread: <strong style="color:${snap.totalProfit >= 0 ? "#86efac" : "#fca5a5"};">$${snap.totalProfit.toLocaleString()}</strong></span>
    `;
  }

  window.kigerPushSandboxToCostsAndDesk = pushToCostsAndUnderwrite;
  setInterval(refreshMetrics, 500);
})();
