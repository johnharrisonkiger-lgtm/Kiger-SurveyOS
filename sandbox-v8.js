(function () {
  const DB_KEY = "kiger_v8_deals_db";
  const BLOCKLIST = new Set([
    "title, closing & recording", "boundary & topo survey", "soil scientist / perc",
    "civil engineering / platting", "legal, zoning & permits", "land acquisition bid",
    "clearing & grubbing", "grading & erosion", "road base & paving",
    "culverts, storm & utilities", "status", "deals", "vacant $/ac", "amount ($)", "no tasks."
  ]);
  const CATALOG = [
    { type: "house", label: "Single-Family Home", hard: 280000, soft: 42000, exit: 540000 },
    { type: "spec", label: "Executive Spec Home", hard: 390000, soft: 58000, exit: 740000 },
    { type: "condo", label: "Townhome / Condo Unit", hard: 215000, soft: 34000, exit: 395000 },
    { type: "pad", label: "Commercial Pad / Retail", hard: 620000, soft: 110000, exit: 1180000 },
    { type: "tower", label: "Mid/High-Rise Core", hard: 2400000, soft: 420000, exit: 4100000 }
  ];

  let map = null, layerGroup = null, draftLine = null;
  let mode = null, draftPts = [], activeDeal = "";

  function loadDb() {
    try { return JSON.parse(localStorage.getItem(DB_KEY) || "{}"); }
    catch (_) { return {}; }
  }
  function saveDb(db) { localStorage.setItem(DB_KEY, JSON.stringify(db)); }

  function discoverDeals() {
    const names = new Set();
    const db = loadDb();
    Object.keys(db).forEach((k) => { if (k && !BLOCKLIST.has(k.toLowerCase())) names.add(k); });
    document.querySelectorAll("table tbody tr").forEach((tr) => {
      const tds = Array.from(tr.children).map((td) => (td.textContent || "").replace(/ACTIVE/i, "").trim());
      const pick = tds.find((t) => t.length > 5 && !/Scouting|PASS|GOOD DEAL|OK \/ NEGOTIATE|Select|Lock|Unlock/i.test(t) && !/^\$/.test(t));
      if (pick && !BLOCKLIST.has(pick.toLowerCase())) names.add(pick);
    });
    const dName = (document.getElementById("d-name")?.value || "").trim();
    if (dName.length > 3 && !BLOCKLIST.has(dName.toLowerCase())) names.add(dName);
    const list = Array.from(names);
    return list.length ? list : ["0 Doral Dr, Tobaccoville (Forsyth, 5 lots)"];
  }

  function dealRec(name) {
    const db = loadDb();
    if (!db[name]) {
      db[name] = { roadRowFt: 50, roadRate: 115, roadCorridors: [], parcels: [], logs: [], center: [36.0726, -80.2442] };
      saveDb(db);
    }
    return db[name];
  }
  function patchRec(name, patch) {
    const db = loadDb();
    db[name] = Object.assign({}, dealRec(name), patch);
    saveDb(db);
    return db[name];
  }

  function polyAcres(pts) {
    if (!pts || pts.length < 3) return 0;
    const R = 6378137, rad = (d) => d * Math.PI / 180;
    const lat0 = rad(pts.reduce((s, p) => s + p[0], 0) / pts.length);
    let a = 0;
    for (let i = 0; i < pts.length; i++) {
      const p1 = pts[i], p2 = pts[(i + 1) % pts.length];
      a += (R * rad(p1[1]) * Math.cos(lat0)) * (R * rad(p2[0])) - (R * rad(p2[1]) * Math.cos(lat0)) * (R * rad(p1[0]));
    }
    return Number((Math.abs(a) * 0.5 / 4046.8564224).toFixed(2));
  }

  function corridorPoly(pts, widthFt) {
    if (!map || !pts || pts.length < 2) return null;
    const halfM = (widthFt * 0.3048) / 2;
    const left = [], right = [];
    for (let i = 0; i < pts.length; i++) {
      const p = map.latLngToLayerPoint(pts[i]);
      const prev = map.latLngToLayerPoint(pts[Math.max(0, i - 1)]);
      const next = map.latLngToLayerPoint(pts[Math.min(pts.length - 1, i + 1)]);
      const dx = next.x - prev.x, dy = next.y - prev.y;
      const len = Math.hypot(dx, dy) || 1;
      const pxScale = map.distance(pts[0], pts[pts.length - 1]) / (Math.hypot(
        map.latLngToLayerPoint(pts[pts.length - 1]).x - map.latLngToLayerPoint(pts[0]).x,
        map.latLngToLayerPoint(pts[pts.length - 1]).y - map.latLngToLayerPoint(pts[0]).y
      ) || 1);
      const offPx = halfM / (pxScale || 1);
      const nx = -dy / len * offPx, ny = dx / len * offPx;
      left.push(map.layerPointToLatLng([p.x + nx, p.y + ny]));
      right.push(map.layerPointToLatLng([p.x - nx, p.y - ny]));
    }
    return left.concat(right.reverse()).map((ll) => [ll.lat, ll.lng]);
  }

  function ensureShell() {
    const nav = document.querySelector("nav.topnav");
    if (nav && !document.getElementById("kigerSandboxNavBtn")) {
      const scoutBtn = nav.querySelector('button[data-tab="scout"]');
      const btn = document.createElement("button");
      btn.id = "kigerSandboxNavBtn";
      btn.type = "button";
      btn.setAttribute("data-tab", "sandbox");
      btn.textContent = "1.5 Site Sandbox";
      if (scoutBtn && scoutBtn.nextSibling) nav.insertBefore(btn, scoutBtn.nextSibling);
      else nav.appendChild(btn);
    }
    if (document.getElementById("kigerV8Sandbox")) return;

    const sec = document.createElement("section");
    sec.id = "kigerV8Sandbox";
    sec.style.cssText = "display:none;padding:14px;margin:12px;background:#fff;border:1px solid #cbd5e1;border-radius:10px;font-size:12px;";
    sec.innerHTML = `
      <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;padding:10px;background:#0f172a;color:#fff;border-radius:8px;margin-bottom:10px;">
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          <strong>Saved Deal:</strong>
          <select id="v8DealSelect" style="color:#0f172a;background:#fff;border-radius:6px;padding:5px 8px;"></select>
          <button type="button" id="v8PullScout" style="padding:5px 8px;border-radius:6px;border:none;background:#2563eb;color:#fff;font-weight:700;cursor:pointer;">Pull Scout Pin</button>
        </div>
        <div id="v8Totals" style="font-weight:700;">Rollup: $0 Dev | $0 Exit</div>
      </div>
      <div style="position:relative;border:1px solid #94a3b8;border-radius:8px;overflow:hidden;">
        <div id="v8-map" style="height:470px;width:100%;"></div>
        <div style="position:absolute;top:10px;right:10px;z-index:600;width:235px;background:rgba(15,23,42,0.94);color:#f8fafc;border-radius:8px;padding:10px;display:flex;flex-direction:column;gap:6px;">
          <strong>Sandbox Tools (Easement-Safe)</strong>
          <button type="button" id="v8ToolRoad" style="padding:6px 8px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#fff;font-weight:700;cursor:pointer;text-align:left;">1. Draw Road Corridor</button>
          <button type="button" id="v8ToolParcel" style="padding:6px 8px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#fff;font-weight:700;cursor:pointer;text-align:left;">2. Splice Parcel (Excludes Road)</button>
          <button type="button" id="v8Commit" style="padding:6px 8px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#fff;font-weight:700;cursor:pointer;text-align:left;">3. Commit Shape</button>
          <button type="button" id="v8Undo" style="padding:6px 8px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#fff;font-weight:700;cursor:pointer;text-align:left;">Undo Last Point</button>
          <button type="button" id="v8Clear" style="padding:6px 8px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#fff;font-weight:700;cursor:pointer;text-align:left;">Clear Deal Shapes</button>
          <label style="font-size:11px;">Road ROW (ft) <input id="v8RowFt" type="number" value="50" style="width:70px;color:#0f172a;"></label>
          <label style="font-size:11px;">Road $/LF <input id="v8RoadRate" type="number" value="115" style="width:70px;color:#0f172a;"></label>
          <button type="button" id="v8Apply" style="padding:6px 8px;border-radius:6px;border:1px solid #4ade80;background:#16a34a;color:#fff;font-weight:700;cursor:pointer;">Push Rollup to Deal</button>
        </div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin:12px 0;padding:10px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;">
        <strong style="align-self:center;">Drag Building Onto Parcel Below:</strong>
        ${CATALOG.map((c) => `<div class="v8-chip" draggable="true" data-type="${c.type}" style="padding:6px 10px;border-radius:999px;background:#eff6ff;border:1px solid #1d4ed8;color:#1e3a8a;font-weight:700;cursor:grab;">${c.label}</div>`).join("")}
      </div>
      <table style="width:100%;border-collapse:collapse;margin-top:10px;font-size:12px;">
        <thead><tr><th style="border:1px solid #cbd5e1;padding:6px 8px;background:#0f172a;color:#fff;">Parcel</th><th style="border:1px solid #cbd5e1;padding:6px 8px;background:#0f172a;color:#fff;">Acres</th><th style="border:1px solid #cbd5e1;padding:6px 8px;background:#0f172a;color:#fff;">Road Share ($)</th><th style="border:1px solid #cbd5e1;padding:6px 8px;background:#0f172a;color:#fff;">Hard Cost ($)</th><th style="border:1px solid #cbd5e1;padding:6px 8px;background:#0f172a;color:#fff;">Soft Cost ($)</th><th style="border:1px solid #cbd5e1;padding:6px 8px;background:#0f172a;color:#fff;">Total Cost ($)</th><th style="border:1px solid #cbd5e1;padding:6px 8px;background:#0f172a;color:#fff;">Est. Exit ($)</th></tr></thead>
        <tbody id="v8SheetBody"></tbody>
      </table>
      <div id="v8Cards" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:10px;margin-top:12px;"></div>
      <div style="margin-top:12px;padding:10px;border:1px solid #cbd5e1;border-radius:8px;background:#f8fafc;">
        <strong>Deal Activity &amp; Sign-Off Log</strong>
        <div id="v8LogList" style="max-height:140px;overflow:auto;display:flex;flex-direction:column;gap:5px;margin:8px 0;"></div>
        <div style="display:flex;gap:6px;align-items:center;">
          <input id="v8LogInput" type="text" placeholder="Log survey, perc, road tie-in..." style="flex:1;padding:5px 7px;border:1px solid #cbd5e1;border-radius:6px;">
          <label style="font-size:11px;"><input id="v8LogSign" type="checkbox"> Sign Off</label>
          <button type="button" id="v8LogPost" style="padding:5px 9px;border:none;border-radius:6px;background:#0f172a;color:#fff;font-weight:700;cursor:pointer;">Post</button>
        </div>
      </div>
    `;
    document.body.insertBefore(sec, document.querySelector("footer") || null);

    document.getElementById("v8DealSelect").addEventListener("change", (e) => { activeDeal = e.target.value; try {
    if (typeof gisMap !== "undefined" && gisMap && typeof drawPoints !== "undefined" && Array.isArray(drawPoints) && drawPoints.length >= 3) {
      const c = gisMap.getCenter();
      const selName = (document.getElementById("d-name")?.value || "").trim() || activeDeal;
      if (selName) activeDeal = selName;
      const rec = dealRec(activeDeal);
      const polyPts = drawPoints.map((p) => [p.lat, p.lng]);
      const acres = polyAcres(polyPts);
      if (!rec.parcels || !rec.parcels.length) {
        patchRec(activeDeal, {
          center: [c.lat, c.lng],
          scoutBoundary: polyPts,
          parcels: [{ name: "Parcel 1 (From Scout)", pts: polyPts, acres: acres || Number(document.getElementById("d-acres")?.value) || 0, buildings: [], exitPrice: 0 }]
        });
      } else {
        patchRec(activeDeal, { center: [c.lat, c.lng], scoutBoundary: polyPts });
      }
    }
  } catch (_) {}
  loadDeal(); });
    ["v8RowFt", "v8RoadRate"].forEach((id) => document.getElementById(id).addEventListener("input", () => renderAll(false)));
    document.getElementById("v8ToolRoad").addEventListener("click", () => setMode("road"));
    document.getElementById("v8ToolParcel").addEventListener("click", () => setMode("parcel"));
    document.getElementById("v8Undo").addEventListener("click", () => { draftPts.pop(); drawOverlays(); });
    document.getElementById("v8Clear").addEventListener("click", () => { draftPts = []; mode = null; patchRec(activeDeal, { roadCorridors: [], parcels: [] }); loadDeal(); });
    document.getElementById("v8Commit").addEventListener("click", commitShape);
    document.getElementById("v8Apply").addEventListener("click", () => renderAll(true));
    document.getElementById("v8PullScout").addEventListener("click", () => {
      if (typeof gisMap !== "undefined" && gisMap && map) {
        const c = gisMap.getCenter();
        patchRec(activeDeal, { center: [c.lat, c.lng] });
        map.setView([c.lat, c.lng], 16);
      }
    });
    document.getElementById("v8LogPost").addEventListener("click", () => {
      const inp = document.getElementById("v8LogInput");
      const text = (inp.value || "").trim();
      if (!text) return;
      const signed = Boolean(document.getElementById("v8LogSign").checked);
      const rec = dealRec(activeDeal);
      const logs = [{ text, signed, at: new Date().toLocaleString() }, ...(rec.logs || [])];
      patchRec(activeDeal, { logs });
      inp.value = "";
      document.getElementById("v8LogSign").checked = false;
      renderLogs(logs);
    });
    document.querySelectorAll(".v8-chip").forEach((chip) => {
    if (chip.parentElement) chip.parentElement.style.display = "none";
  });
  if (false) document.querySelectorAll(".v8-chip").forEach((chip) => {
      chip.addEventListener("dragstart", (e) => e.dataTransfer.setData("text/plain", chip.dataset.type));
    });
  }

  function setMode(m) {
    mode = m; draftPts = [];
    document.getElementById("v8ToolRoad")?.classList.toggle("active", m === "road");
    document.getElementById("v8ToolParcel")?.classList.toggle("active", m === "parcel");
    drawOverlays();
  }

  function initMap() {
    if (typeof L === "undefined") return;
    if (!map) {
      map = L.map("v8-map").setView([36.0726, -80.2442], 15);
      L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { attribution: "Esri | NC OneMap" }).addTo(map);
      layerGroup = L.featureGroup().addTo(map);
      map.on("click", (e) => { if (!mode) return; draftPts.push([e.latlng.lat, e.latlng.lng]); drawOverlays(); });
    }
    setTimeout(() => map.invalidateSize(true), 120);
  }

  function commitShape() {
    const rec = dealRec(activeDeal);
    const rowFt = Number(document.getElementById("v8RowFt")?.value) || 50;
    if (mode === "road" && draftPts.length >= 2) {
      let meters = 0;
      for (let i = 1; i < draftPts.length; i++) meters += map.distance(draftPts[i - 1], draftPts[i]);
      const lf = Math.round(meters * 3.28084);
      const poly = corridorPoly(draftPts, rowFt);
      patchRec(activeDeal, { roadCorridors: rec.roadCorridors.concat([{ pts: draftPts.slice(), poly, lf, rowFt }]) });
    } else if (mode === "parcel" && draftPts.length >= 3) {
      const idx = rec.parcels.length + 1;
      patchRec(activeDeal, { parcels: rec.parcels.concat([{ name: "Parcel " + idx, pts: draftPts.slice(), acres: polyAcres(draftPts), buildings: [] }]) });
    }
    draftPts = []; setMode(null); renderAll(false);
  }

  function drawOverlays() {
    if (!map || !layerGroup) return;
    layerGroup.clearLayers();
    const rec = dealRec(activeDeal);
    (rec.roadCorridors || []).forEach((r) => {
      if (r.poly && r.poly.length >= 3) L.polygon(r.poly, { color: "#f59e0b", fillColor: "#fbbf24", fillOpacity: 0.45, weight: 2 }).addTo(layerGroup);
      L.polyline(r.pts, { color: "#78350f", weight: 2, dashArray: "4,4" }).addTo(layerGroup);
    });
    (rec.parcels || []).forEach((p) => {
      L.polygon(p.pts, { color: "#16a34a", fillColor: "#22c55e", fillOpacity: 0.18, weight: 2.5 }).bindTooltip(`${p.name} (${p.acres} ac)`).addTo(layerGroup);
    });
    if (draftLine) { map.removeLayer(draftLine); draftLine = null; }
    if (draftPts.length >= 2) draftLine = L.polyline(draftPts, { color: "#ef4444", weight: 3, dashArray: "5,5" }).addTo(layerGroup);
  }

  function renderLogs(logs) {
    const el = document.getElementById("v8LogList");
    if (!el) return;
    el.innerHTML = logs.length
      ? logs.map((l) => `<div style="background:#fff;border:1px solid #e2e8f0;border-radius:6px;padding:6px 8px;"><div style="font-size:10.5px;color:#475569;">${l.at}${l.signed ? " · <strong>SIGNED OFF</strong>" : ""}</div><div>${l.text}</div></div>`).join("")
      : '<div style="color:#64748b;">No entries logged for this deal yet.</div>';
  }

  function renderAll(push) {
    const rec = dealRec(activeDeal);
    const roadRate = Number(document.getElementById("v8RoadRate")?.value) || 115;
    const roadLf = (rec.roadCorridors || []).reduce((s, r) => s + (r.lf || 0), 0);
    const roadShare = (rec.parcels || []).length ? Math.round((roadLf * roadRate) / rec.parcels.length) : 0;
    let sumDev = 0, sumExit = 0;
    const tbody = document.getElementById("v8SheetBody");
    const cards = document.getElementById("v8Cards");
    if (!tbody || !cards) return;

    const lotCount = Math.max(1, (rec.parcels || []).length);
    const totalRoadCost = roadLf * roadRate;
    const lotSizeAc = Number(document.getElementById("d-min-lot")?.value) || 1.0;
    const estLots = Math.max(lotCount, Math.round(totalAcres / Math.max(0.25, lotSizeAc)) || lotCount);
    const utilPerLot = Number(document.getElementById("d-util")?.value) || 9200;
    const defaultExit = Number(document.getElementById("v8ExitPrice")?.value) || 520000;

    tbody.innerHTML = Array.from({ length: estLots }, (_, idx) => {
      const p = (rec.parcels || [])[idx] || { name: "Lot " + (idx + 1), acres: Number((totalAcres / estLots).toFixed(2)) || 0, exitPrice: defaultExit };
      const rShare = Math.round(totalRoadCost / estLots);
      const hard = rShare + utilPerLot;
      const soft = Math.round(hard * 0.16);
      const total = hard + soft;
      const exitVal = Number(p.exitPrice) || defaultExit;
      const profit = exitVal - total;
      sumDev += total;
      sumExit += exitVal;
      return `<tr>
        <td style="border:1px solid #cbd5e1;padding:6px 8px;">${p.name || "Lot " + (idx + 1)}</td>
        <td style="border:1px solid #cbd5e1;padding:6px 8px;">${Number(p.acres || 0).toFixed(2)}</td>
        <td style="border:1px solid #cbd5e1;padding:6px 8px;">$${rShare.toLocaleString()}</td>
        <td style="border:1px solid #cbd5e1;padding:6px 8px;">$${hard.toLocaleString()}</td>
        <td style="border:1px solid #cbd5e1;padding:6px 8px;">$${soft.toLocaleString()}</td>
        <td style="border:1px solid #cbd5e1;padding:6px 8px;">$${total.toLocaleString()}</td>
        <td style="border:1px solid #cbd5e1;padding:6px 8px;">$${exitVal.toLocaleString()} (Net $${profit.toLocaleString()})</td>
      </tr>`;
    }).join("");

    cards.innerHTML = `<div style="grid-column:1/-1;display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:8px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;">
      <strong>GC Handoff Specs:</strong>
      <label>Est. Sale / Exit per Lot ($) <input id="v8ExitPrice" type="number" step="any" value="${defaultExit}" style="width:120px;"></label>
      <span>Road Cost: <strong>$${totalRoadCost.toLocaleString()}</strong> (${roadLf.toLocaleString()} LF @ $${roadRate}/LF)</span>
      <span>Yield: <strong>${estLots} lots</strong></span>
    </div>`;
    const exitInp = document.getElementById("v8ExitPrice");
    if (exitInp && !exitInp.dataset.wired) {
      exitInp.dataset.wired = "1";
      exitInp.addEventListener("change", () => renderAll(false));
    }
    document.getElementById("v8Totals").textContent = `Rollup: $${sumDev.toLocaleString()} Dev | $${sumExit.toLocaleString()} Exit`;
    renderLogs(rec.logs || []);
    drawOverlays();

    if (push && (rec.parcels || []).length > 0) {
      const hardInp = document.getElementById("d-hard");
      const lotsInp = document.getElementById("d-lots");
      if (lotsInp) { lotsInp.value = rec.parcels.length; lotsInp.dispatchEvent(new Event("change", { bubbles: true })); }
      if (hardInp) { hardInp.removeAttribute("step"); hardInp.value = Math.round((sumDev / rec.parcels.length) / 100) * 100; hardInp.dispatchEvent(new Event("change", { bubbles: true })); }
    }
  }

  function loadDeal() {
    const sel = document.getElementById("v8DealSelect");
    const deals = discoverDeals();
    if (!activeDeal || !deals.includes(activeDeal)) activeDeal = deals[0];
    sel.innerHTML = deals.map((d) => `<option value="${d.replace(/"/g, "&quot;")}"${d === activeDeal ? " selected" : ""}>${d}</option>`).join("");
    const rec = dealRec(activeDeal);
    document.getElementById("v8RowFt").value = rec.roadRowFt || 50;
    document.getElementById("v8RoadRate").value = rec.roadRate || 115;
    initMap();
    if (map && Array.isArray(rec.center)) map.setView(rec.center, 16);
    renderAll(false);
  }

  document.querySelectorAll('input[type="number"]').forEach((inp) => {
    if (!/lot/i.test(inp.id || "")) inp.setAttribute("step", "any");
  });
  function openSandbox() {
    document.querySelectorAll("#kigerSandboxView, #kigerUnifiedSandbox, #kigerJpoSandbox, #kigerVoxelCard, #kigerArchCard, #kigerDueDiligenceCard, #kigerEngineerSandboxCard, #kigerParcelRollupCard").forEach((el) => {
      el.style.display = "none";
    });
    document.body.setAttribute("data-active-view", "sandbox");
    document.body.setAttribute("data-kiger-view", "sandbox");
    ensureShell();
    document.getElementById("kigerV8Sandbox").style.display = "block";
    loadDeal();
  }

  document.addEventListener("click", (e) => {
    const navBtn = e.target.closest('nav.topnav button[data-tab]');
    if (!navBtn) return;
    if (navBtn.getAttribute("data-tab") === "sandbox") {
      e.preventDefault();
      e.stopImmediatePropagation();
      openSandbox();
    } else {
      document.body.removeAttribute("data-kiger-view");
      const v8 = document.getElementById("kigerV8Sandbox");
      if (v8) v8.style.display = "none";
    }
  }, true);

  window.addEventListener("DOMContentLoaded", () => {
    ensureShell();
    if (location.hash.includes("/sandbox")) setTimeout(openSandbox, 200);
  });
})();
