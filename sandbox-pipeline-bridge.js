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

// VIDEO_BUGFIXES_V2: Bugs #2, #4, #5, #6
(function () {
  const V8_DB_KEY = "kiger_v8_deals_db";

  function slugify(s) {
    return String(s || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
  }

  function readV8Db() {
    try { return JSON.parse(localStorage.getItem(V8_DB_KEY) || "{}"); }
    catch (_) { return {}; }
  }

  // BUG #2: Ensure local sandbox deals exist inside window.currentDeals & #global-deal
  function ensureLocalDealsHydrated() {
    const db = readV8Db();
    const names = Object.keys(db).filter((n) => n && n.trim().length > 0);
    if (!names.length) return;

    if (!Array.isArray(window.currentDeals)) window.currentDeals = [];
    const gSel = document.getElementById("global-deal");

    names.forEach((name) => {
      const rec = db[name] || {};
      const parcels = Array.isArray(rec.parcels) ? rec.parcels : [];
      const roads = Array.isArray(rec.roadCorridors) ? rec.roadCorridors : [];
      const totalAcres = parcels.reduce((s, p) => s + (Number(p.acres) || 0), 0);
      const roadLf = roads.reduce((s, r) => s + (Number(r.lf) || 0), 0);
      const roadRate = Number(rec.roadRate) || 115;
      const utilRate = Number(rec.utilRate) || 4500;
      const lots = Math.max(1, parcels.length);
      const localId = "local_" + slugify(name);

      let dealObj = window.currentDeals.find((d) =>
        (d.name || "").trim().toLowerCase() === name.trim().toLowerCase() ||
        d.project_id === localId
      );

      const hardPerLot = Math.round((roadLf * roadRate + lots * utilRate) / lots);
      const landBid = Number(rec.acqCost || document.getElementById("klbPurchase")?.value || 0) || 0;

      if (!dealObj) {
        dealObj = {
          project_id: localId,
          id: localId,
          name: name,
          county: rec.county || (window.KigerAssumptions?.get().activeCounty) || "Forsyth",
          acres: Number(totalAcres.toFixed(2)) || 1,
          lots: lots,
          desktop_land_bid: landBid,
          desktop_hard_cost_per_lot: hardPerLot,
          ltc_pct: 65,
          debt_ir_pct: 6.5,
          hold_months: 18,
          is_locked: false,
          source_type: "sandbox_local"
        };
        window.currentDeals.push(dealObj);
      } else if (dealObj.source_type === "sandbox_local") {
        dealObj.acres = Number(totalAcres.toFixed(2)) || dealObj.acres;
        dealObj.lots = lots;
        if (landBid > 0) dealObj.desktop_land_bid = landBid;
        if (hardPerLot > 0) dealObj.desktop_hard_cost_per_lot = hardPerLot;
      }

      if (gSel && !Array.from(gSel.options).some((o) => o.value === dealObj.project_id)) {
        const opt = document.createElement("option");
        opt.value = dealObj.project_id;
        opt.textContent = dealObj.name;
        gSel.appendChild(opt);
      }
    });

    // If #global-deal is blank, select the active sandbox deal automatically
    if (gSel && !gSel.value) {
      const v8Sel = document.getElementById("v8DealSelect");
      const targetName = (v8Sel && v8Sel.value) || names[0];
      const match = Array.from(gSel.options).find((o) =>
        (o.textContent || "").trim().toLowerCase() === targetName.trim().toLowerCase()
      );
      if (match) {
        gSel.value = match.value;
        gSel.dispatchEvent(new Event("change", { bubbles: true }));
      }
    }
  }

  // BUG #4: Collapse legacy duplicate 7-county table in Settings
  function dedupeSettingsCountyTable() {
    document.querySelectorAll("section, div").forEach((el) => {
      if (el.id === "kigerAssumptionsSection" || el.dataset.kigerDeduped) return;
      const h = el.querySelector("h2, h3, h4, strong");
      if (!h) return;
      const title = (h.textContent || "").trim().toLowerCase();
      if (title.includes("org county baseline")) {
        el.dataset.kigerDeduped = "1";
        const tbl = el.querySelector("table");
        if (tbl) tbl.style.display = "none";
        const note = document.createElement("div");
        note.style.cssText = "padding:10px 12px;margin-top:8px;background:#f1f5f9;border:1px solid #cbd5e1;border-radius:8px;font-size:12px;color:#0f172a;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;";
        note.innerHTML = '<span>County baselines are managed exclusively in <strong>6. Assumptions</strong> (all 100 NC counties).</span><button type="button" style="padding:5px 10px;border-radius:6px;border:1px solid #1e3a8a;background:#1e3a8a;color:#fff;font-weight:700;cursor:pointer;">Open 6. Assumptions</button>';
        note.querySelector("button").addEventListener("click", () => {
          const btn = document.querySelector('nav.topnav button[data-tab="assumptions"]');
          if (btn) btn.click();
        });
        h.parentElement.appendChild(note);
      }
    });
  }

  // BUG #5: Guard #d-acres against oversized parent-polygon map clicks (> 250 ac)
  function installAcresGuard() {
    const acresEl = document.getElementById("d-acres");
    if (!acresEl || acresEl.dataset.kigerGuard) return;
    acresEl.dataset.kigerGuard = "1";
    let lastValid = Number(acresEl.value) || 0;
    acresEl.addEventListener("focus", () => { acresEl.dataset.userTyping = "1"; });
    acresEl.addEventListener("blur", () => { delete acresEl.dataset.userTyping; lastValid = Number(acresEl.value) || lastValid; });
    acresEl.addEventListener("change", () => {
      const val = Number(acresEl.value) || 0;
      if (!acresEl.dataset.userTyping && val > 250 && lastValid > 0 && lastValid < 250) {
        console.warn("Ignored outlier parent-polygon acreage jump:", val, "keeping:", lastValid);
        acresEl.value = lastValid;
      } else if (val > 0 && val <= 250) {
        lastValid = val;
      }
    });
  }

  // BUG #6: Keep floating dark control dock clear of RE Agent button & prevent clipping
  function injectDockClearanceStyles() {
    if (document.getElementById("kigerDockClearance")) return;
    const style = document.createElement("style");
    style.id = "kigerDockClearance";
    style.textContent = `
      #v8Dock, .v8-dock, [id*="v8"][style*="position: absolute"][style*="right:"] {
        bottom: 76px !important;
        max-height: calc(100% - 92px) !important;
        overflow-y: auto !important;
        z-index: 900 !important;
      }
      #kigerV8Sandbox .leaflet-container {
        min-height: 460px !important;
      }
    `;
    document.head.appendChild(style);
  }

  // Wrap existing push function so local hydration always runs first
  const origPush = window.kigerPushSandboxToCostsAndDesk;
  window.kigerPushSandboxToCostsAndDesk = function (targetTab) {
    ensureLocalDealsHydrated();
    if (typeof origPush === "function") origPush(targetTab);
    try { if (typeof renderCostSheet === "function") renderCostSheet(); } catch (_) {}
    try { if (typeof renderUnderwriting === "function") renderUnderwriting(); } catch (_) {}
    try { if (typeof renderWaterfall === "function") renderWaterfall(); } catch (_) {}
    try { if (typeof renderEarnings === "function") renderEarnings(); } catch (_) {}
    try { if (typeof renderReport === "function") renderReport(); } catch (_) {}
  };

  setInterval(() => {
    injectDockClearanceStyles();
    installAcresGuard();
    dedupeSettingsCountyTable();
    ensureLocalDealsHydrated();
  }, 600);
})();

// SECTION 1: Load & Adjust Already-Drawn Property Lines
(function () {
  const V8_DB_KEY = "kiger_v8_deals_db";
  const S1_STORE_KEY = "kiger_site_sandbox_v2";

  function readJson(k) {
    try { return JSON.parse(localStorage.getItem(k) || "{}"); }
    catch (_) { return {}; }
  }

  function collectSavedBoundaries() {
    const out = {};
    const v8 = readJson(V8_DB_KEY);
    Object.keys(v8).forEach((name) => {
      const rec = v8[name] || {};
      const pts = rec.boundaryPts || rec.boundary || rec.section1Pts || (rec.parcels && rec.parcels[0] && rec.parcels[0].pts);
      if (Array.isArray(pts) && pts.length >= 3) out[name] = pts;
    });
    const s1 = readJson(S1_STORE_KEY);
    Object.keys(s1).forEach((name) => {
      if (out[name]) return;
      const rec = s1[name] || {};
      const pts = rec.boundaryPts || rec.boundary || rec.drawPoints || rec.pts;
      if (Array.isArray(pts) && pts.length >= 3) out[name] = pts;
    });
    return out;
  }

  function toLatLngs(pts) {
    return pts.map((p) => {
      if (Array.isArray(p) && p.length >= 2) return [Number(p[0]), Number(p[1])];
      if (p && typeof p === "object") return [Number(p.lat), Number(p.lng)];
      return null;
    }).filter((p) => p && Number.isFinite(p[0]) && Number.isFinite(p[1]));
  }

  function loadBoundaryIntoSection1(dealName) {
    const map = window.gisMap;
    if (!map || typeof L === "undefined") {
      alert("Section 1 map is not ready yet. Open 1. Scout & Map first.");
      return;
    }
    const all = collectSavedBoundaries();
    const rawPts = all[dealName];
    if (!rawPts) {
      alert(`No saved boundary points found for "${dealName}".`);
      return;
    }
    const latlngs = toLatLngs(rawPts);
    if (latlngs.length < 3) {
      alert(`Saved boundary for "${dealName}" has fewer than 3 valid points.`);
      return;
    }

    // Unlock and hydrate Section 1 globals if present
    try { window.boundaryLocked = false; } catch (_) {}
    try { window.drawingMode = true; } catch (_) {}
    if (Array.isArray(window.drawPoints)) {
      window.drawPoints.length = 0;
      latlngs.forEach((ll) => window.drawPoints.push(L.latLng(ll[0], ll[1])));
    }
    if (typeof window.redrawParcelPolygon === "function") {
      window.redrawParcelPolygon();
    }

    // Render draggable corner vertex handles for manual adjustment
    if (window._kigerS1EditLayer) {
      map.removeLayer(window._kigerS1EditLayer);
    }
    const group = L.featureGroup().addTo(map);
    const poly = L.polygon(latlngs, { color: "#1d4ed8", weight: 2.5, fillOpacity: 0.14 }).addTo(group);
    const markers = [];

    latlngs.forEach((ll, idx) => {
      const m = L.marker(ll, { draggable: true, title: `Corner ${idx + 1}` }).addTo(group);
      m.on("drag", () => {
        const next = markers.map((mk) => {
          const pos = mk.getLatLng();
          return [pos.lat, pos.lng];
        });
        poly.setLatLngs(next);
        if (Array.isArray(window.drawPoints)) {
          window.drawPoints.length = 0;
          next.forEach((n) => window.drawPoints.push(L.latLng(n[0], n[1])));
        }
        if (typeof window.redrawParcelPolygon === "function") window.redrawParcelPolygon();
      });
      markers.push(m);
    });

    window._kigerS1EditLayer = group;
    window._kigerS1ActiveEditDeal = dealName;
    window._kigerS1EditMarkers = markers;
    map.fitBounds(poly.getBounds().pad(0.25));

    const nameEl = document.getElementById("d-name");
    if (nameEl) nameEl.value = dealName;
  }

  function saveEditedBoundary() {
    const dealName = window._kigerS1ActiveEditDeal;
    const markers = window._kigerS1EditMarkers;
    if (!dealName || !Array.isArray(markers) || markers.length < 3) {
      alert("Load a drawn deal first before saving adjusted corners.");
      return;
    }
    const updatedPts = markers.map((mk) => {
      const pos = mk.getLatLng();
      return [Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6))];
    });

    // Save back to kiger_v8_deals_db
    const v8 = readJson(V8_DB_KEY);
    if (v8[dealName]) {
      v8[dealName].boundaryPts = updatedPts;
      localStorage.setItem(V8_DB_KEY, JSON.stringify(v8));
    }

    // Save back to kiger_site_sandbox_v2
    const s1 = readJson(S1_STORE_KEY);
    if (s1[dealName]) {
      s1[dealName].boundaryPts = updatedPts;
      localStorage.setItem(S1_STORE_KEY, JSON.stringify(s1));
    }

    alert(`Saved updated boundary (${updatedPts.length} corners) for "${dealName}".`);
  }

  function injectSection1BoundaryLoader() {
    const mapEl = document.getElementById("gis-map");
    if (!mapEl || document.getElementById("kigerS1BoundaryBar")) return;

    const bar = document.createElement("div");
    bar.id = "kigerS1BoundaryBar";
    bar.style.cssText = "display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:8px 12px;margin-bottom:8px;background:#0f2342;color:#f8fafc;border:1px solid #1e3a8a;border-radius:8px;font-size:12px;";
    bar.innerHTML = `
      <strong style="color:#93c5fd;">Edit Drawn Deal:</strong>
      <select id="kigerS1DealPick" style="padding:4px 8px;border-radius:6px;background:#fff;color:#0f172a;font-weight:600;min-width:180px;"></select>
      <button type="button" id="kigerS1LoadBtn" style="padding:5px 10px;border-radius:6px;border:1px solid #60a5fa;background:#1d4ed8;color:#fff;font-weight:700;cursor:pointer;">Load Corners</button>
      <button type="button" id="kigerS1SaveBtn" style="padding:5px 10px;border-radius:6px;border:1px solid #4ade80;background:#15803d;color:#fff;font-weight:700;cursor:pointer;">Save Adjusted Lines</button>
    `;
    mapEl.parentNode.insertBefore(bar, mapEl);

    document.getElementById("kigerS1LoadBtn").addEventListener("click", () => {
      const sel = document.getElementById("kigerS1DealPick");
      if (sel && sel.value) loadBoundaryIntoSection1(sel.value);
    });
    document.getElementById("kigerS1SaveBtn").addEventListener("click", saveEditedBoundary);
  }

  function refreshSection1Options() {
    injectSection1BoundaryLoader();
    const sel = document.getElementById("kigerS1DealPick");
    if (!sel) return;
    const names = Object.keys(collectSavedBoundaries()).sort();
    const current = sel.value;
    const signature = names.join("|");
    if (sel.dataset.sig === signature) return;
    sel.dataset.sig = signature;
    sel.innerHTML = names.length
      ? names.map((n) => `<option value="${n}">${n}</option>`).join("")
      : `<option value="">No saved boundaries yet</option>`;
    if (current && names.includes(current)) sel.value = current;
  }

  setInterval(refreshSection1Options, 700);
})();
