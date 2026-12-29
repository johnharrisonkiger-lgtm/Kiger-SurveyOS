(function () {
  const DB_KEY = "kiger_v8_deals_db";
  const BLOCKLIST = new Set([
    "title, closing & recording", "boundary & topo survey", "soil scientist / perc",
    "civil engineering / platting", "legal, zoning & permits", "land acquisition bid",
    "clearing & grubbing", "grading & erosion", "road base & paving",
    "culverts, storm & utilities", "status", "deals", "vacant $/ac", "amount ($)", "no tasks."
  ]);

  let map = null, layerGroup = null, draftGroup = null;
  let mode = null, draftPts = [], activeDeal = "";
  let scoutSyncLayer = null, parcelOverlay = null, showParcels = true;

  function loadDb() {
    try { return JSON.parse(localStorage.getItem(DB_KEY) || "{}"); }
    catch (_) { return {}; }
  }
  function saveDb(db) { localStorage.setItem(DB_KEY, JSON.stringify(db)); }

  function currentDealName() {
    const sel = (document.getElementById("v8DealSelect")?.value || "").trim();
    if (sel && !BLOCKLIST.has(sel.toLowerCase())) return sel;
    const inp = (document.getElementById("d-name")?.value || "").trim();
    if (inp.length > 2 && !BLOCKLIST.has(inp.toLowerCase())) return inp;
    return activeDeal || "BINGHAM & PARKS";
  }

  function discoverDeals() {
    const names = new Set();
    const db = loadDb();
    Object.keys(db).forEach((k) => { if (k && !BLOCKLIST.has(k.toLowerCase())) names.add(k); });
    document.querySelectorAll("table tbody tr").forEach((tr) => {
      const tds = Array.from(tr.children).map((td) => (td.textContent || "").replace(/ACTIVE/i, "").trim());
      const pick = tds.find((t) => t.length > 4 && !/Scouting|PASS|GOOD DEAL|OK \/ NEGOTIATE|Select|Lock|Unlock/i.test(t) && !/^\$/.test(t));
      if (pick && !BLOCKLIST.has(pick.toLowerCase())) names.add(pick);
    });
    const dName = (document.getElementById("d-name")?.value || "").trim();
    if (dName.length > 2 && !BLOCKLIST.has(dName.toLowerCase())) names.add(dName);
    const list = Array.from(names);
    return list.length ? list : ["BINGHAM & PARKS"];
  }

  function dealRec(name) {
    const db = loadDb();
    if (!db[name]) {
      db[name] = {
        roadRowFt: 50, roadRate: 115, utilRate: 9200, exitPrice: 520000,
        scoutBoundary: [], roadCorridors: [], parcels: [], logs: [],
        center: [36.0726, -80.2442], zoom: 16
      };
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

  function extractScoutPolygonFromMap() {
    if (typeof drawPoints !== "undefined" && Array.isArray(drawPoints) && drawPoints.length >= 3) {
      return drawPoints.map((p) => Array.isArray(p) ? [Number(p[0]), Number(p[1])] : [Number(p.lat), Number(p.lng)]);
    }
    if (typeof gisMap === "undefined" || !gisMap) return [];
    let best = [];
    gisMap.eachLayer((layer) => {
      if (layer === scoutSyncLayer) return;
      if (typeof L !== "undefined" && layer instanceof L.Polygon && !(layer instanceof L.Rectangle)) {
        const latlngs = layer.getLatLngs();
        const ring = Array.isArray(latlngs[0]) ? latlngs[0] : latlngs;
        if (Array.isArray(ring) && ring.length >= 3) {
          const pts = ring.map((ll) => [Number(ll.lat), Number(ll.lng)]);
          if (pts.length > best.length) best = pts;
        }
      }
    });
    return best;
  }

  function toGeoJsonRing(pts) {
    const ring = pts.map((p) => [Number(p[1]), Number(p[0])]);
    if (ring.length && (ring[0][0] !== ring[ring.length - 1][0] || ring[0][1] !== ring[ring.length - 1][1])) {
      ring.push(ring[0].slice());
    }
    return [ring];
  }

  function fromGeoJsonPoly(feat) {
    if (!feat || !feat.geometry) return [];
    const g = feat.geometry;
    const coords = g.type === "MultiPolygon" ? g.coordinates[0] : g.coordinates;
    if (!Array.isArray(coords) || !coords.length) return [];
    return coords[0].slice(0, -1).map((c) => [Number(c[1]), Number(c[0])]);
  }

  function polyAcres(pts) {
    if (!pts || pts.length < 3) return 0;
    if (typeof turf !== "undefined" && turf.area) {
      try { return Number((turf.area(turf.polygon(toGeoJsonRing(pts))) / 4046.8564224).toFixed(2)); }
      catch (_) {}
    }
    const R = 6378137, rad = (d) => d * Math.PI / 180;
    const lat0 = rad(pts.reduce((s, p) => s + p[0], 0) / pts.length);
    let a = 0;
    for (let i = 0; i < pts.length; i++) {
      const p1 = pts[i], p2 = pts[(i + 1) % pts.length];
      a += (R * rad(p1[1]) * Math.cos(lat0)) * (R * rad(p2[0])) - (R * rad(p2[1]) * Math.cos(lat0)) * (R * rad(p1[0]));
    }
    return Number((Math.abs(a) * 0.5 / 4046.8564224).toFixed(2));
  }

  function polylineMeters(pts) {
    if (!map || !pts || pts.length < 2) return 0;
    let total = 0;
    for (let i = 1; i < pts.length; i++) total += map.distance(pts[i - 1], pts[i]);
    return total;
  }

  function corridorPoly(pts, widthFt) {
    if (!map || !pts || pts.length < 2) return null;
    const halfM = (widthFt * 0.3048) / 2;
    const left = [], right = [];
    for (let i = 0; i < pts.length; i++) {
      const curr = L.latLng(pts[i][0], pts[i][1]);
      const prev = i > 0 ? L.latLng(pts[i - 1][0], pts[i - 1][1]) : curr;
      const next = i < pts.length - 1 ? L.latLng(pts[i + 1][0], pts[i + 1][1]) : curr;
      const pCurr = map.latLngToLayerPoint(curr);
      const pPrev = map.latLngToLayerPoint(prev);
      const pNext = map.latLngToLayerPoint(next);
      const dx = pNext.x - pPrev.x, dy = pNext.y - pPrev.y;
      const lenPx = Math.hypot(dx, dy) || 1;
      const distM = (i > 0 ? map.distance(prev, curr) : 0) + (i < pts.length - 1 ? map.distance(curr, next) : 0);
      const metersPerPx = distM > 0 ? distM / lenPx : 0.25;
      const offPx = halfM / Math.max(0.05, metersPerPx);
      const nx = -dy / lenPx * offPx, ny = dx / lenPx * offPx;
      const llL = map.layerPointToLatLng([pCurr.x + nx, pCurr.y + ny]);
      const llR = map.layerPointToLatLng([pCurr.x - nx, pCurr.y - ny]);
      left.push([llL.lat, llL.lng]);
      right.push([llR.lat, llR.lng]);
    }
    return left.concat(right.reverse());
  }

  function clipParcelAgainstEasements(pts, rec) {
    if (typeof turf === "undefined" || !turf.difference) return pts;
    try {
      let poly = turf.polygon(toGeoJsonRing(pts));
      const blockers = [];
      (rec.roadCorridors || []).forEach((r) => {
        if (r.poly && r.poly.length >= 3) blockers.push(turf.polygon(toGeoJsonRing(r.poly)));
      });
      (rec.parcels || []).forEach((p) => {
        if (p.pts && p.pts.length >= 3) blockers.push(turf.polygon(toGeoJsonRing(p.pts)));
      });
      for (const b of blockers) {
        const diff = turf.difference(turf.featureCollection([poly, b]));
        if (diff && diff.geometry) poly = diff;
      }
      const clipped = fromGeoJsonPoly(poly);
      return clipped.length >= 3 ? clipped : pts;
    } catch (_) {
      return pts;
    }
  }

  function relaxNumericSteps() {
    document.querySelectorAll('input[type="number"]').forEach((inp) => {
      if (/lot/i.test(inp.id || "")) return;
      inp.setAttribute("step", "any");
    });
  }

  function mirrorBoundaryToScoutMap(rec) {
    if (typeof gisMap === "undefined" || !gisMap || typeof L === "undefined") return;
    if (!scoutSyncLayer) scoutSyncLayer = L.featureGroup().addTo(gisMap);
    scoutSyncLayer.clearLayers();
    if (rec.scoutBoundary && rec.scoutBoundary.length >= 3) {
      L.polygon(rec.scoutBoundary, { color: "#38bdf8", fillOpacity: 0.08, weight: 3, dashArray: "6,4" }).addTo(scoutSyncLayer);
    }
    (rec.roadCorridors || []).forEach((r) => {
      if (r.poly && r.poly.length >= 3) L.polygon(r.poly, { color: "#f59e0b", fillOpacity: 0.35, weight: 2 }).addTo(scoutSyncLayer);
    });
    (rec.parcels || []).forEach((p) => {
      if (p.pts && p.pts.length >= 3) L.polygon(p.pts, { color: "#16a34a", fillOpacity: 0.16, weight: 2 }).addTo(scoutSyncLayer);
    });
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
          <button type="button" id="v8ToggleParcels" style="padding:5px 8px;border-radius:6px;border:1px solid #94a3b8;background:#1e293b;color:#fff;font-weight:700;cursor:pointer;">Parcels: ON</button>
          <button type="button" id="v8PullScout" style="padding:5px 8px;border-radius:6px;border:none;background:#2563eb;color:#fff;font-weight:700;cursor:pointer;">Sync Scout Map</button>
          <span id="v8DrawStatus" style="padding:4px 8px;border-radius:6px;background:#1e293b;color:#fde68a;font-weight:700;">Mode: Idle (0 pts)</span>
        </div>
        <div id="v8Totals" style="font-weight:700;">Rollup: $0 Dev | $0 Exit</div>
      </div>
      <div style="position:relative;border:1px solid #94a3b8;border-radius:8px;overflow:hidden;">
        <div id="v8-map" style="height:480px;width:100%;"></div>
        <div style="position:absolute;top:10px;right:10px;z-index:800;width:245px;background:rgba(15,23,42,0.95);color:#f8fafc;border-radius:8px;padding:10px;display:flex;flex-direction:column;gap:6px;">
          <strong>Sandbox Tools (Easement-Clipped)</strong>
          <button type="button" id="v8ToolRoad" style="padding:6px 8px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#fff;font-weight:700;cursor:pointer;text-align:left;">1. Draw Road Corridor</button>
          <button type="button" id="v8ToolParcel" style="padding:6px 8px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#fff;font-weight:700;cursor:pointer;text-align:left;">2. Splice Parcel (Clips ROW)</button>
          <button type="button" id="v8Commit" style="padding:6px 8px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#fff;font-weight:700;cursor:pointer;text-align:left;">3. Commit Shape</button>
          <button type="button" id="v8Undo" style="padding:6px 8px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#fff;font-weight:700;cursor:pointer;text-align:left;">Undo Last Point</button>
          <button type="button" id="v8Clear" style="padding:6px 8px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#fff;font-weight:700;cursor:pointer;text-align:left;">Clear Deal Shapes</button>
          <label style="font-size:11px;">Road ROW (ft) <input id="v8RowFt" type="number" step="any" value="50" style="width:74px;color:#0f172a;"></label>
          <label style="font-size:11px;">Road $/LF <input id="v8RoadRate" type="number" step="any" value="115" style="width:74px;color:#0f172a;"></label>
          <label style="font-size:11px;">Util $/Lot <input id="v8UtilRate" type="number" step="any" value="9200" style="width:74px;color:#0f172a;"></label>
          <label style="font-size:11px;">Est. Exit $/Lot <input id="v8ExitPrice" type="number" step="any" value="520000" style="width:88px;color:#0f172a;"></label>
          <button type="button" id="v8Apply" style="padding:6px 8px;border-radius:6px;border:1px solid #4ade80;background:#16a34a;color:#fff;font-weight:700;cursor:pointer;">Push Rollup to Deal</button>
        </div>
      </div>
      <div id="v8Cards" style="margin-top:12px;"></div>
      <table style="width:100%;border-collapse:collapse;margin-top:10px;font-size:12px;">
        <thead><tr>
          <th style="border:1px solid #cbd5e1;padding:6px 8px;background:#0f172a;color:#fff;">Lot / Parcel</th>
          <th style="border:1px solid #cbd5e1;padding:6px 8px;background:#0f172a;color:#fff;">Acres</th>
          <th style="border:1px solid #cbd5e1;padding:6px 8px;background:#0f172a;color:#fff;">Road Share ($)</th>
          <th style="border:1px solid #cbd5e1;padding:6px 8px;background:#0f172a;color:#fff;">Hard Cost ($)</th>
          <th style="border:1px solid #cbd5e1;padding:6px 8px;background:#0f172a;color:#fff;">Soft Cost ($)</th>
          <th style="border:1px solid #cbd5e1;padding:6px 8px;background:#0f172a;color:#fff;">Total Cost ($)</th>
          <th style="border:1px solid #cbd5e1;padding:6px 8px;background:#0f172a;color:#fff;">Exit / Net Margin</th>
        </tr></thead>
        <tbody id="v8SheetBody"></tbody>
      </table>
      <div style="margin-top:12px;padding:10px;border:1px solid #cbd5e1;border-radius:8px;background:#f8fafc;">
        <strong>Deal Activity &amp; Sign-Off Log</strong>
        <div id="v8LogList" style="max-height:140px;overflow:auto;display:flex;flex-direction:column;gap:5px;margin:8px 0;"></div>
        <div style="display:flex;gap:6px;align-items:center;">
          <input id="v8LogInput" type="text" placeholder="Log survey, perc, road tie-in, GC assignment..." style="flex:1;padding:5px 7px;border:1px solid #cbd5e1;border-radius:6px;">
          <label style="font-size:11px;"><input id="v8LogSign" type="checkbox"> Sign Off</label>
          <button type="button" id="v8LogPost" style="padding:5px 9px;border:none;border-radius:6px;background:#0f172a;color:#fff;font-weight:700;cursor:pointer;">Post</button>
        </div>
      </div>
    `;
    document.body.insertBefore(sec, document.querySelector("footer") || null);

    document.getElementById("v8DealSelect").addEventListener("change", (e) => { activeDeal = e.target.value; loadDeal(); });
    document.getElementById("v8ToggleParcels").addEventListener("click", (e) => {
      showParcels = !showParcels;
      e.target.textContent = showParcels ? "Parcels: ON" : "Parcels: OFF";
      if (map && parcelOverlay) {
        if (showParcels) map.addLayer(parcelOverlay);
        else map.removeLayer(parcelOverlay);
      }
    });
    ["v8RowFt", "v8RoadRate", "v8UtilRate", "v8ExitPrice"].forEach((id) => {
      document.getElementById(id).addEventListener("input", () => {
        patchRec(activeDeal, {
          roadRowFt: Number(document.getElementById("v8RowFt")?.value) || 50,
          roadRate: Number(document.getElementById("v8RoadRate")?.value) || 115,
          utilRate: Number(document.getElementById("v8UtilRate")?.value) || 9200,
          exitPrice: Number(document.getElementById("v8ExitPrice")?.value) || 520000
        });
        renderAll(false);
      });
    });
    document.getElementById("v8ToolRoad").addEventListener("click", () => setMode("road"));
    document.getElementById("v8ToolParcel").addEventListener("click", () => setMode("parcel"));
    document.getElementById("v8Undo").addEventListener("click", () => { draftPts.pop(); drawOverlays(); });
    document.getElementById("v8Clear").addEventListener("click", () => { draftPts = []; mode = null; patchRec(activeDeal, { roadCorridors: [], parcels: [] }); loadDeal(); });
    document.getElementById("v8Commit").addEventListener("click", commitShape);
    document.getElementById("v8Apply").addEventListener("click", () => renderAll(true));
    document.getElementById("v8PullScout").addEventListener("click", () => { captureScoutStateIntoActiveDeal(); loadDeal(); });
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
  }

  function captureScoutStateIntoActiveDeal() {
    try {
      const name = currentDealName();
      activeDeal = name;
      const rec = dealRec(name);
      const patch = {};
      if (typeof gisMap !== "undefined" && gisMap) {
        const c = gisMap.getCenter();
        patch.center = [c.lat, c.lng];
        patch.zoom = gisMap.getZoom() || 16;
      }
      const polyPts = extractScoutPolygonFromMap();
      if (polyPts.length >= 3) {
        patch.scoutBoundary = polyPts;
        if (!rec.parcels || !rec.parcels.length) {
          const acres = polyAcres(polyPts) || Number(document.getElementById("d-acres")?.value) || 0;
          patch.parcels = [{ name: "Parcel 1 (Scout Boundary)", pts: polyPts, acres, exitPrice: rec.exitPrice || 520000 }];
        }
      }
      patchRec(name, patch);
    } catch (_) {}
  }

  function updateStatusBadge() {
    const el = document.getElementById("v8DrawStatus");
    if (!el) return;
    const label = mode === "road" ? "Drawing Road" : mode === "parcel" ? "Splicing Parcel" : "Idle";
    el.textContent = `Mode: ${label} (${draftPts.length} pts)`;
  }

  function setMode(m) {
    mode = m;
    draftPts = [];
    document.getElementById("v8ToolRoad")?.classList.toggle("active", m === "road");
    document.getElementById("v8ToolParcel")?.classList.toggle("active", m === "parcel");
    if (map && map.getContainer()) map.getContainer().style.cursor = m ? "crosshair" : "";
    updateStatusBadge();
    drawOverlays();
  }

  function initMap() {
    if (typeof L === "undefined") return;
    if (!map) {
      map = L.map("v8-map", { doubleClickZoom: false }).setView([36.0726, -80.2442], 16);
      L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { attribution: "Esri | NC OneMap" }).addTo(map);
      if (typeof L.esri !== "undefined" && typeof OVERLAY_URLS !== "undefined" && OVERLAY_URLS.parcels) {
        parcelOverlay = L.esri.featureLayer({ url: OVERLAY_URLS.parcels, maxZoom: 20, interactive: false }).addTo(map);
      } else {
        parcelOverlay = L.tileLayer("https://services.nconemap.gov/secure/rest/services/NC1Map_Parcels/MapServer/tile/{z}/{y}/{x}", { opacity: 0.65, maxZoom: 20 }).addTo(map);
      }
      layerGroup = L.featureGroup().addTo(map);
      draftGroup = L.featureGroup().addTo(map);
      map.on("click", (e) => {
        if (!mode) return;
        draftPts.push([e.latlng.lat, e.latlng.lng]);
        updateStatusBadge();
        drawOverlays();
      });
    }
    setTimeout(() => map.invalidateSize(true), 160);
  }

  function commitShape() {
    const rec = dealRec(activeDeal);
    const rowFt = Number(document.getElementById("v8RowFt")?.value) || 50;
    if (mode === "road" && draftPts.length >= 2) {
      const lf = Math.round(polylineMeters(draftPts) * 3.28084);
      const poly = corridorPoly(draftPts, rowFt);
      patchRec(activeDeal, { roadCorridors: rec.roadCorridors.concat([{ pts: draftPts.slice(), poly, lf, rowFt }]) });
    } else if (mode === "parcel" && draftPts.length >= 3) {
      const clipped = clipParcelAgainstEasements(draftPts, rec);
      const idx = rec.parcels.length + 1;
      patchRec(activeDeal, {
        parcels: rec.parcels.concat([{ name: "Parcel " + idx, pts: clipped, acres: polyAcres(clipped), exitPrice: rec.exitPrice || 520000 }])
      });
    }
    draftPts = [];
    setMode(null);
    renderAll(false);
  }

  function drawOverlays() {
    if (!map || !layerGroup || !draftGroup) return;
    layerGroup.clearLayers();
    draftGroup.clearLayers();
    const rec = dealRec(activeDeal);
    if (rec.scoutBoundary && rec.scoutBoundary.length >= 3) {
      L.polygon(rec.scoutBoundary, { color: "#38bdf8", fillOpacity: 0.08, weight: 3, dashArray: "6,4", interactive: false }).addTo(layerGroup);
    }
    (rec.roadCorridors || []).forEach((r) => {
      const poly = r.poly && r.poly.length >= 3 ? r.poly : corridorPoly(r.pts, r.rowFt || 50);
      if (poly && poly.length >= 3) {
        L.polygon(poly, { color: "#f59e0b", fillColor: "#fbbf24", fillOpacity: 0.45, weight: 2, interactive: false }).addTo(layerGroup);
      }
      L.polyline(r.pts, { color: "#78350f", weight: 2, dashArray: "4,4", interactive: false }).addTo(layerGroup);
    });
    (rec.parcels || []).forEach((p) => {
      L.polygon(p.pts, { color: "#16a34a", fillColor: "#22c55e", fillOpacity: 0.18, weight: 2.5, interactive: false }).addTo(layerGroup);
    });
    if (draftPts.length >= 2) {
      L.polyline(draftPts, { color: "#ef4444", weight: 3, dashArray: "5,5", interactive: false }).addTo(draftGroup);
    }
    draftPts.forEach((pt, idx) => {
      L.circleMarker(pt, { radius: 5, color: "#fff", weight: 2, fillColor: "#ef4444", fillOpacity: 1, interactive: false })
        .bindTooltip(`Pt ${idx + 1}`).addTo(draftGroup);
    });
    mirrorBoundaryToScoutMap(rec);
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
    const utilRate = Number(document.getElementById("v8UtilRate")?.value) || 9200;
    const defaultExit = Number(document.getElementById("v8ExitPrice")?.value) || 520000;
    const roadLf = (rec.roadCorridors || []).reduce((s, r) => s + (r.lf || 0), 0);
    const totalRoadCost = roadLf * roadRate;
    const rowsData = rec.parcels || [];
    const lotCount = rowsData.length;
    const roadShare = lotCount ? Math.round(totalRoadCost / lotCount) : 0;
    let sumDev = 0, sumExit = 0;

    const tbody = document.getElementById("v8SheetBody");
    const cards = document.getElementById("v8Cards");
    if (!tbody || !cards) return;

    tbody.innerHTML = rowsData.map((p) => {
      const hard = roadShare + utilRate;
      const soft = Math.round(hard * 0.16);
      const total = hard + soft;
      const exitVal = Number(p.exitPrice) || defaultExit;
      const net = exitVal - total;
      sumDev += total;
      sumExit += exitVal;
      return `<tr>
        <td style="border:1px solid #cbd5e1;padding:6px 8px;">${p.name}</td>
        <td style="border:1px solid #cbd5e1;padding:6px 8px;">${Number(p.acres || 0).toFixed(2)}</td>
        <td style="border:1px solid #cbd5e1;padding:6px 8px;">$${roadShare.toLocaleString()}</td>
        <td style="border:1px solid #cbd5e1;padding:6px 8px;">$${hard.toLocaleString()}</td>
        <td style="border:1px solid #cbd5e1;padding:6px 8px;">$${soft.toLocaleString()}</td>
        <td style="border:1px solid #cbd5e1;padding:6px 8px;">$${total.toLocaleString()}</td>
        <td style="border:1px solid #cbd5e1;padding:6px 8px;">$${exitVal.toLocaleString()} (Net $${net.toLocaleString()})</td>
      </tr>`;
    }).join("") || '<tr><td colspan="7" style="border:1px solid #cbd5e1;padding:6px 8px;">Sync Scout boundary or splice parcels on the map above.</td></tr>';

    const clipBadge = typeof turf !== "undefined" && turf.difference ? "Turf Clipping Active" : "Manual Edge Trace";
    cards.innerHTML = `<div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;padding:8px 10px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;">
      <span>Parcels: <strong>${lotCount}</strong></span>
      <span>Geometry: <strong>${clipBadge}</strong></span>
      <span>Road: <strong>${roadLf.toLocaleString()} LF</strong> ($${totalRoadCost.toLocaleString()})</span>
      <span>Net Profit Est.: <strong>$${(sumExit - sumDev).toLocaleString()}</strong></span>
    </div>`;

    document.getElementById("v8Totals").textContent = `Rollup: $${sumDev.toLocaleString()} Dev | $${sumExit.toLocaleString()} Exit`;
    renderLogs(rec.logs || []);
    drawOverlays();

    if (push && lotCount > 0) {
      const totalAcres = rowsData.reduce((s, p) => s + (Number(p.acres) || 0), 0);
      const hardInp = document.getElementById("d-hard");
      const lotsInp = document.getElementById("d-lots");
      const acresInp = document.getElementById("d-acres");
      if (acresInp && totalAcres > 0) { acresInp.value = totalAcres.toFixed(2); acresInp.dispatchEvent(new Event("change", { bubbles: true })); }
      if (lotsInp) { lotsInp.value = lotCount; lotsInp.dispatchEvent(new Event("change", { bubbles: true })); }
      if (hardInp) { hardInp.removeAttribute("step"); hardInp.value = Math.round((sumDev / lotCount) / 100) * 100; hardInp.dispatchEvent(new Event("change", { bubbles: true })); }
      if (typeof updateAutoYield === "function") updateAutoYield();
      if (typeof renderDeals === "function") renderDeals();
    }
  }

  function loadDeal() {
    relaxNumericSteps();
    const sel = document.getElementById("v8DealSelect");
    const deals = discoverDeals();
    if (!activeDeal || !deals.includes(activeDeal)) activeDeal = deals[0];
    sel.innerHTML = deals.map((d) => `<option value="${d.replace(/"/g, "&quot;")}"${d === activeDeal ? " selected" : ""}>${d}</option>`).join("");
    const rec = dealRec(activeDeal);
    document.getElementById("v8RowFt").value = rec.roadRowFt || 50;
    document.getElementById("v8RoadRate").value = rec.roadRate || 115;
    document.getElementById("v8UtilRate").value = rec.utilRate || 9200;
    document.getElementById("v8ExitPrice").value = rec.exitPrice || 520000;
    initMap();
    if (rec.scoutBoundary && rec.scoutBoundary.length >= 3 && map) {
      map.fitBounds(rec.scoutBoundary, { padding: [24, 24] });
    } else if (map && Array.isArray(rec.center)) {
      map.setView(rec.center, rec.zoom || 16);
    }
    updateStatusBadge();
    renderAll(false);
  }

  function setSandboxVisible(visible) {
    const v8 = document.getElementById("kigerV8Sandbox");
    if (visible) {
      document.querySelectorAll("#kigerSandboxView, #kigerUnifiedSandbox, #kigerJpoSandbox, #kigerVoxelCard, #kigerArchCard, #kigerDueDiligenceCard, #kigerEngineerSandboxCard, #kigerParcelRollupCard").forEach((el) => {
        el.style.display = "none";
      });
      document.querySelectorAll("main, .workspace, #app-content").forEach((el) => { el.style.display = "none"; });
      document.body.setAttribute("data-active-view", "sandbox");
      document.body.setAttribute("data-kiger-view", "sandbox");
      ensureShell();
      captureScoutStateIntoActiveDeal();
      document.getElementById("kigerV8Sandbox").style.display = "block";
      loadDeal();
    } else {
      document.body.removeAttribute("data-kiger-view");
      if (v8) v8.style.display = "none";
      document.querySelectorAll("main, .workspace, #app-content").forEach((el) => { el.style.display = ""; });
    }
  }

  document.addEventListener("click", (e) => {
    const navBtn = e.target.closest("nav.topnav button[data-tab]");
    if (!navBtn) return;
    const tab = navBtn.getAttribute("data-tab");
    if (tab === "sandbox") {
      e.preventDefault();
      e.stopImmediatePropagation();
      setSandboxVisible(true);
    } else {
      setSandboxVisible(false);
      document.body.setAttribute("data-active-view", tab || "scout");
      if (tab === "scout" && typeof initGISMap === "function") {
        initGISMap();
        setTimeout(() => { if (typeof gisMap !== "undefined" && gisMap) gisMap.invalidateSize(true); }, 150);
      }
    }
  }, true);

  window.addEventListener("hashchange", () => {
    if (!location.hash.includes("/sandbox")) setSandboxVisible(false);
  });

  window.addEventListener("DOMContentLoaded", () => {
    relaxNumericSteps();
    ensureShell();
    if (location.hash.includes("/sandbox")) setTimeout(() => setSandboxVisible(true), 200);
    else setSandboxVisible(false);
  });
})();
