(function () {
  if (window.__KIGER_PIPELINE_V6__ || !window.KigerCore) return;
  window.__KIGER_PIPELINE_V6__ = true;

  const V8_DB_KEY = "kiger_v8_deals_db";
  const CAP_KEY = "kiger_capital_terms_v6";

  function hydrateDeals() {
    const db = window.KigerCore.readJson(V8_DB_KEY, {});
    const names = Object.keys(db).filter(Boolean);
    if (!names.length) return;
    if (!Array.isArray(window.currentDeals)) window.currentDeals = [];
    const gSel = document.getElementById("global-deal");

    names.forEach((name) => {
      const rec = db[name] || {};
      const id = window.KigerCore.canonicalId(name, rec.project_id);
      const parcels = Array.isArray(rec.parcels) ? rec.parcels : [];
      const acres = parcels.reduce((s, p) => s + (Number(p.acres) || 0), 0);
      const lots = rec.manualLotLock && parcels.length ? parcels.length : Math.max(1, parcels.length);
      let d = window.currentDeals.find((x) => x.project_id === id || (x.name || "").toLowerCase() === name.toLowerCase());
      if (!d) {
        d = { project_id: id, id, name, county: rec.county || "Forsyth", acres: Number(acres.toFixed(2)) || 1, lots, desktop_land_bid: Number(rec.acqCost) || 0, ltc_pct: 65, debt_ir_pct: 7.0, hold_months: 18, source_type: "sandbox_local" };
        window.currentDeals.push(d);
      }
      if (gSel && !Array.from(gSel.options).some((o) => o.value === d.project_id)) {
        const opt = document.createElement("option");
        opt.value = d.project_id;
        opt.textContent = d.name;
        gSel.appendChild(opt);
      }
    });
  }

  function pushSandboxChronologically(targetTab) {
    hydrateDeals();
    const sel = document.getElementById("v8DealSelect");
    const name = (sel && sel.value) || Object.keys(window.KigerCore.readJson(V8_DB_KEY, {}))[0] || "";
    const db = window.KigerCore.readJson(V8_DB_KEY, {});
    const rec = db[name] || {};
    window.KigerCore.saveSnapshot("pre_sync_costs", name, {
      land: document.getElementById("a-land")?.value,
      road: document.getElementById("a-road")?.value,
      util: document.getElementById("a-util")?.value
    });

    const roadLf = (rec.roadCorridors || []).reduce((s, r) => s + (Number(r.lf) || 0), 0);
    const roadRate = Number(rec.roadRate) || 115;
    const utilRate = Number(rec.utilRate) || 4500;
    const lots = Math.max(1, (rec.parcels || []).length);
    const setId = (id, val) => {
      const el = document.getElementById(id);
      if (el && val > 0) { el.value = val; el.dispatchEvent(new Event("change", { bubbles: true })); }
    };
    setId("a-land", Number(rec.acqCost) || 0);
    setId("a-road", Math.round(roadLf * roadRate));
    setId("a-util", Math.round(lots * utilRate));

    try { if (typeof renderCostSheet === "function") renderCostSheet(); } catch (_) {}
    try { if (typeof renderUnderwriting === "function") renderUnderwriting(); } catch (_) {}

    const tab = targetTab || "costs";
    const nav = document.querySelector(`nav.topnav button[data-tab="${tab}"]`);
    if (nav) nav.click();
  }

  function renderCapitalControls() {
    if (!(location.hash || "").toLowerCase().includes("/capital")) return;
    if (document.getElementById("kigerCapV6")) return;
    const sec = document.querySelector("section:not([style*='display: none'])");
    if (!sec) return;
    const terms = window.KigerCore.readJson(CAP_KEY, { mode: "self_bank", ltc: 65, rate: 7.0, orig: 1.0, releasePct: 115 });
    const bar = document.createElement("div");
    bar.id = "kigerCapV6";
    bar.style.cssText = "padding:12px 14px;margin-bottom:12px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;font-size:12px;color:#0f172a;display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;";
    bar.innerHTML = `
      <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
        <strong>Structure:</strong>
        <label><input type="radio" name="k6CapMode" value="self_bank" ${terms.mode === "self_bank" ? "checked" : ""}> Self-Funded + Bank (John &amp; Mason)</label>
        <label><input type="radio" name="k6CapMode" value="all_cash" ${terms.mode === "all_cash" ? "checked" : ""}> 100% Cash</label>
        <label><input type="radio" name="k6CapMode" value="lp_gp" ${terms.mode === "lp_gp" ? "checked" : ""}> LP / GP Syndication</label>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <label>LTC % <input id="k6Ltc" type="number" value="${terms.ltc}" style="width:58px;"></label>
        <label>Rate % <input id="k6Rate" type="number" step="0.1" value="${terms.rate}" style="width:62px;"></label>
        <label>Orig % <input id="k6Orig" type="number" step="0.25" value="${terms.orig}" style="width:60px;"></label>
        <label>Release % <input id="k6Rel" type="number" value="${terms.releasePct}" style="width:62px;"></label>
        <span id="k6CapSummary" style="font-weight:700;color:#0f2342;"></span>
      </div>
    `;
    sec.prepend(bar);

    const recompute = () => {
      const mode = bar.querySelector("input[name='k6CapMode']:checked")?.value || "self_bank";
      const ltc = mode === "all_cash" ? 0 : (Number(document.getElementById("k6Ltc")?.value) || 0);
      const rate = Number(document.getElementById("k6Rate")?.value) || 0;
      const orig = Number(document.getElementById("k6Orig")?.value) || 0;
      const releasePct = Number(document.getElementById("k6Rel")?.value) || 115;
      window.KigerCore.writeJson(CAP_KEY, { mode, ltc, rate, orig, releasePct });
      const basis = Number(document.getElementById("a-sum-total")?.textContent.replace(/[^0-9.]/g, "")) || 0;
      const loan = Math.round(basis * (ltc / 100));
      const sponsorCash = Math.max(0, Math.round(basis - loan));
      const origFee = Math.round(loan * (orig / 100));
      const sumEl = document.getElementById("k6CapSummary");
      if (sumEl) sumEl.textContent = `Loan $${loan.toLocaleString()} | Orig $${origFee.toLocaleString()} | Sponsor Cash $${sponsorCash.toLocaleString()}`;
    };
    bar.addEventListener("input", recompute);
    bar.addEventListener("change", recompute);
    recompute();
  }

  window.KigerPipeline = { hydrateDeals, pushSandboxChronologically };
  document.addEventListener("DOMContentLoaded", () => { hydrateDeals(); renderCapitalControls(); });
  window.addEventListener("hashchange", () => setTimeout(() => { hydrateDeals(); renderCapitalControls(); }, 120));
})();
