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
    return activeDeal || "0 Doral Dr, Tobaccoville (Forsyth, 5 lots)";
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
    return list.length ? list : ["0 Doral Dr, Tobaccoville (Forsyth, 5 lots)"];
  }

  function dealRec(name) {
    const db = loadDb();
    if (!db[name]) {
      db[name] = {
        roadRowFt: 50, roadRate: 115, utilRate: 9200, exitPrice: 520000,
        scoutBoundary: [], scoutLines: [], roadCorridors: [], parcels: [], logs: [],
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

  function normalizeLatLngs(raw) {
    if (!Array.isArray(raw)) return [];
    const flat = Array.isArray(raw[0]) && typeof raw[0][0] !== "number" ? raw[0] : raw;
    return flat
      .map((p) => Array.isArray(p) ? [Number(p[0]), Number(p[1])] : [Number(p.lat), Number(p.lng)])
      .filter((p) => Number.isFinite(p[0]) && Number.isFinite(p[1]));
  }

  function extractScoutGeometry() {
    const polygons = [];
    const lines = [];

    const globals = ["drawPoints", "boundaryPoints", "parcelPoints", "gisPolygonPts"];
    globals.forEach((g) => {
      if (typeof window[g] !== "undefined") {
        const pts = normalizeLatLngs(window[g]);
        if (pts.length >= 3) polygons.push(pts);
        else if (pts.length >= 2) lines.push(pts);
      }
    });

    if (typeof gisMap !== "undefined" && gisMap && typeof L !== "undefined") {
      gisMap.eachLayer((layer) => {
        if (layer === scoutSyncLayer) return;
        if (layer instanceof L.Polygon && !(layer instanceof L.Rectangle)) {
          const pts = normalizeLatLngs(layer.getLatLngs());
          if (pts.length >= 3) polygons.push(pts);
        } else if (layer instanceof L.Polyline && !(layer instanceof L.Polygon)) {
          const pts = normalizeLatLngs(layer.getLatLngs());
          if (pts.length >= 2) lines.push(pts);
        }
      });
    }

    // Also inspect localStorage for any saved Scout geometry arrays
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i) || "";
        if (!/poly|bound|parcel|scout|gis|draw/i.test(k) || k === DB_KEY) continue;
        const parsed = JSON.parse(localStorage.getItem(k) || "null");
        if (Array.isArray(parsed) && parsed.length >= 3) {
          const pts = normalizeLatLngs(parsed);
          if (pts.length >= 3) polygons.push(pts);
        }
      }
    } catch (_) {}

    return { polygons, lines };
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
      L.polygon(rec.scoutBoundary, { color: "#38bdf8", fillOpacity: 0.08, weight: 3, dashArray: "6,4", interactive: false }).addTo(scoutSyncLayer);
    }
    (rec.scoutLines || []).forEach((ln) => {
      if (ln.length >= 2) L.polyline(ln, { color: "#60a5fa", weight: 3, interactive: false }).addTo(scoutSyncLayer);
    });
    (rec.roadCorridors || []).forEach((r) => {
      if (r.poly && r.poly.length >= 3) L.polygon(r.poly, { color: "#f59e0b", fillOpacity: 0.35, weight: 2, interactive: false }).addTo(scoutSyncLayer);
    });
    (rec.parcels || []).forEach((p) => {
      if (p.pts && p.pts.length >= 3) L.polygon(p.pts, { color: "#16a34a", fillOpacity: 0.16, weight: 2, interactive: false }).addTo(scoutSyncLayer);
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
    sec.style.cssText = "display:none;padding:16px;margin:14px auto;max-width:1360px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:14px;box-shadow:0 12px 30px rgba(15,23,42,0.12);font-size:12px;color:#0f172a;position:relative;z-index:50;";
    sec.innerHTML = `
      <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;padding:12px 14px;background:linear-gradient(135deg,#0f172a,#1e3a8a);color:#fff;border-radius:10px;margin-bottom:12px;">
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          <strong style="letter-spacing:0.02em;">Saved Deal:</strong>
          <select id="v8DealSelect" style="color:#0f172a;background:#fff;border-radius:7px;padding:6px 10px;font-weight:600;"></select>
          <button type="button" id="v8ToggleParcels" style="padding:6px 10px;border-radius:7px;border:1px solid rgba(255,255,255,0.35);background:rgba(15,23,42,0.65);color:#fff;font-weight:700;cursor:pointer;">Parcels: ON</button>
          <button type="button" id="v8PullScout" style="padding:6px 10px;border-radius:7px;border:none;background:#38bdf8;color:#0f172a;font-weight:800;cursor:pointer;">Import Section 1 Lines</button>
          <span id="v8DrawStatus" style="padding:5px 10px;border-radius:7px;background:#fef08a;color:#0f172a;font-weight:800;">Mode: Idle (0 pts)</span>
        </div>
        <div id="v8Totals" style="font-weight:800;font-size:13px;">Rollup: $0 Dev | $0 Exit</div>
      </div>
      <div style="position:relative;border:1px solid #94a3b8;border-radius:12px;overflow:hidden;background:#0f172a;">
        <div id="v8-map" style="height:500px;width:100%;"></div>
        <div style="position:absolute;top:10px;right:10px;z-index:900;width:228px;max-height:430px;overflow-y:auto;padding:9px;gap:5px;background:rgba(15,23,42,0.96);color:#f8fafc;border:1px solid rgba(148,163,184,0.4);border-radius:10px;padding:12px;display:flex;flex-direction:column;gap:7px;box-shadow:0 12px 28px rgba(0,0,0,0.45);">
          <div style="font-weight:800;color:#93c5fd;border-bottom:1px solid rgba(148,163,184,0.25);padding-bottom:5px;">Sandbox Tools (Easement-Clipped)</div>
          <button type="button" id="v8ToolRoad" style="padding:7px 10px;border-radius:7px;border:1px solid #475569;background:#1e293b;color:#fff;font-weight:700;cursor:pointer;text-align:left;">1. Draw Road Corridor</button>
          <button type="button" id="v8ToolParcel" style="padding:7px 10px;border-radius:7px;border:1px solid #475569;background:#1e293b;color:#fff;font-weight:700;cursor:pointer;text-align:left;">2. Splice Parcel (Clips ROW)</button>
          <button type="button" id="v8Commit" style="padding:7px 10px;border-radius:7px;border:1px solid #60a5fa;background:#2563eb;color:#fff;font-weight:700;cursor:pointer;text-align:left;">3. Commit Shape</button>
          <div style="display:flex;gap:6px;">
            <button type="button" id="v8Undo" style="flex:1;padding:6px 8px;border-radius:7px;border:1px solid #475569;background:#1e293b;color:#fff;font-weight:700;cursor:pointer;">Undo Pt</button>
            <button type="button" id="v8Clear" style="flex:1;padding:6px 8px;border-radius:7px;border:1px solid #7f1d1d;background:#450a0a;color:#fecaca;font-weight:700;cursor:pointer;">Clear</button>
          </div>
          <label style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;color:#e2e8f0;">Road ROW (ft) <input id="v8RowFt" type="number" step="any" value="50" style="width:82px;color:#0f172a;background:#fff;border-radius:5px;padding:3px 6px;"></label>
          <label style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;color:#e2e8f0;">Road $/LF <input id="v8RoadRate" type="number" step="any" value="115" style="width:82px;color:#0f172a;background:#fff;border-radius:5px;padding:3px 6px;"></label>
          <label style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;color:#e2e8f0;">Util $/Lot <input id="v8UtilRate" type="number" step="any" value="9200" style="width:82px;color:#0f172a;background:#fff;border-radius:5px;padding:3px 6px;"></label>
          <label style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;color:#e2e8f0;">Exit $/Lot <input id="v8ExitPrice" type="number" step="any" value="520000" style="width:96px;color:#0f172a;background:#fff;border-radius:5px;padding:3px 6px;"></label>
          <button type="button" id="v8Apply" style="padding:8px 10px;border-radius:7px;border:1px solid #4ade80;background:#16a34a;color:#fff;font-weight:800;cursor:pointer;">Push Rollup to Deal</button>
        </div>
      </div>
      <div id="v8Cards" style="margin-top:12px;"></div>
      <div style="overflow-x:auto;margin-top:10px;border-radius:10px;border:1px solid #cbd5e1;background:#fff;">
        <table style="width:100%;border-collapse:collapse;font-size:12px;">
          <thead><tr>
            <th style="padding:8px 10px;background:#0f172a;color:#fff;text-align:left;">Lot / Parcel</th>
            <th style="padding:8px 10px;background:#0f172a;color:#fff;text-align:left;">Acres</th>
            <th style="padding:8px 10px;background:#0f172a;color:#fff;text-align:left;">Road Share ($)</th>
            <th style="padding:8px 10px;background:#0f172a;color:#fff;text-align:left;">Hard Cost ($)</th>
            <th style="padding:8px 10px;background:#0f172a;color:#fff;text-align:left;">Soft Cost ($)</th>
            <th style="padding:8px 10px;background:#0f172a;color:#fff;text-align:left;">Total Cost ($)</th>
            <th style="padding:8px 10px;background:#0f172a;color:#fff;text-align:left;">Exit / Net Margin</th>
          </tr></thead>
          <tbody id="v8SheetBody"></tbody>
        </table>
      </div>
      <div style="margin-top:12px;padding:12px;border:1px solid #cbd5e1;border-radius:10px;background:#fff;">
        <strong>Deal Activity &amp; Sign-Off Log</strong>
        <div id="v8LogList" style="max-height:140px;overflow:auto;display:flex;flex-direction:column;gap:5px;margin:8px 0;"></div>
        <div style="display:flex;gap:6px;align-items:center;">
          <input id="v8LogInput" type="text" placeholder="Log survey, perc, road tie-in, GC assignment..." style="flex:1;padding:6px 9px;border:1px solid #cbd5e1;border-radius:7px;">
          <label style="font-size:11.5px;"><input id="v8LogSign" type="checkbox"> Sign Off</label>
          <button type="button" id="v8LogPost" style="padding:6px 12px;border:none;border-radius:7px;background:#0f172a;color:#fff;font-weight:700;cursor:pointer;">Post</button>
        </div>
      </div>
    `;
    document.body.insertBefore(sec, document.querySelector("footer") || null);

    document.getElementById("v8DealSelect").addEventListener("change", (e) => { activeDeal = e.target.value; loadDeal(); flyToDealLocation(activeDeal); });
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
    document.getElementById("v8Undo").addEventListener("click", () => { draftPts.pop(); updateStatusBadge(); drawOverlays(); });
    document.getElementById("v8Clear").addEventListener("click", () => { draftPts = []; mode = null; patchRec(activeDeal, { roadCorridors: [], parcels: [], scoutLines: [] }); loadDeal(); });
    document.getElementById("v8Commit").addEventListener("click", commitShape);
    document.getElementById("v8Apply").addEventListener("click", () => renderAll(true));
    document.getElementById("v8PullScout").addEventListener("click", () => { captureScoutStateIntoActiveDeal(true); loadDeal(); });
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

  function captureScoutStateIntoActiveDeal(overwriteParcels) {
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
      const { polygons, lines } = extractScoutGeometry();
      if (polygons.length) {
        const mainPoly = polygons[0];
        patch.scoutBoundary = mainPoly;
        if (overwriteParcels || !rec.parcels || !rec.parcels.length) {
          patch.parcels = polygons.map((pts, i) => ({
            name: `Parcel ${i + 1} (Scout)`,
            pts,
            acres: polyAcres(pts) || Number(document.getElementById("d-acres")?.value) || 0,
            exitPrice: rec.exitPrice || 520000
          }));
        }
      }
      if (lines.length) patch.scoutLines = lines;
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
    const roadBtn = document.getElementById("v8ToolRoad");
    const parcelBtn = document.getElementById("v8ToolParcel");
    if (roadBtn) roadBtn.style.background = m === "road" ? "#d97706" : "#1e293b";
    if (parcelBtn) parcelBtn.style.background = m === "parcel" ? "#16a34a" : "#1e293b";
    if (map && map.getContainer()) map.getContainer().style.cursor = m ? "crosshair" : "";
    updateStatusBadge();
    drawOverlays();
  }

  function addDraftPointAtLatLng(latlng) {
    if (!mode || !latlng) return;
    draftPts.push([latlng.lat, latlng.lng]);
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
      map.on("click", (e) => addDraftPointAtLatLng(e.latlng));
      map.getContainer().addEventListener("click", (e) => {
        if (!mode || e.target.closest(".leaflet-control")) return;
        const rect = map.getContainer().getBoundingClientRect();
        const pt = L.point(e.clientX - rect.left, e.clientY - rect.top);
        const latlng = map.containerPointToLatLng(pt);
        if (!draftPts.length || map.distance(draftPts[draftPts.length - 1], latlng) > 0.25) {
          addDraftPointAtLatLng(latlng);
        }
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
        parcels: rec.parcels.concat([{ name: `Parcel ${idx}`, pts: clipped, acres: polyAcres(clipped), exitPrice: rec.exitPrice || 520000 }])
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
    (rec.scoutLines || []).forEach((ln) => {
      if (ln.length >= 2) L.polyline(ln, { color: "#60a5fa", weight: 3, interactive: false }).addTo(layerGroup);
    });
    (rec.roadCorridors || []).forEach((r) => {
      const poly = r.poly && r.poly.length >= 3 ? r.poly : corridorPoly(r.pts, r.rowFt || 50);
      if (poly && poly.length >= 3) L.polygon(poly, { color: "#f59e0b", fillColor: "#fbbf24", fillOpacity: 0.45, weight: 2, interactive: false }).addTo(layerGroup);
      L.polyline(r.pts, { color: "#78350f", weight: 2, dashArray: "4,4", interactive: false }).addTo(layerGroup);
    });
    (rec.parcels || []).forEach((p) => {
      L.polygon(p.pts, { color: "#16a34a", fillColor: "#22c55e", fillOpacity: 0.18, weight: 2.5, interactive: false }).addTo(layerGroup);
    });
    if (draftPts.length >= 2) L.polyline(draftPts, { color: "#ef4444", weight: 3, dashArray: "5,5", interactive: false }).addTo(draftGroup);
    draftPts.forEach((pt, idx) => {
      L.circleMarker(pt, { radius: 6, color: "#fff", weight: 2, fillColor: "#ef4444", fillOpacity: 1, interactive: false }).bindTooltip(`Pt ${idx + 1}`).addTo(draftGroup);
    });
    mirrorBoundaryToScoutMap(rec);
  }

  function renderLogs(logs) {
    const el = document.getElementById("v8LogList");
    if (!el) return;
    el.innerHTML = logs.length
      ? logs.map((l) => `<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:6px 8px;"><div style="font-size:10.5px;color:#475569;">${l.at}${l.signed ? " · <strong>SIGNED OFF</strong>" : ""}</div><div>${l.text}</div></div>`).join("")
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
        <td style="border-top:1px solid #e2e8f0;padding:7px 10px;font-weight:600;">${p.name}</td>
        <td style="border-top:1px solid #e2e8f0;padding:7px 10px;">${Number(p.acres || 0).toFixed(2)}</td>
        <td style="border-top:1px solid #e2e8f0;padding:7px 10px;">$${roadShare.toLocaleString()}</td>
        <td style="border-top:1px solid #e2e8f0;padding:7px 10px;">$${hard.toLocaleString()}</td>
        <td style="border-top:1px solid #e2e8f0;padding:7px 10px;">$${soft.toLocaleString()}</td>
        <td style="border-top:1px solid #e2e8f0;padding:7px 10px;">$${total.toLocaleString()}</td>
        <td style="border-top:1px solid #e2e8f0;padding:7px 10px;">$${exitVal.toLocaleString()} (Net $${net.toLocaleString()})</td>
      </tr>`;
    }).join("") || '<tr><td colspan="7" style="padding:10px;color:#64748b;">Click "Import Section 1 Lines" or splice parcels on the map above.</td></tr>';

    const clipBadge = typeof turf !== "undefined" && turf.difference ? "Turf Clipping Active" : "Manual Edge Trace";
    cards.innerHTML = `<div style="display:flex;gap:14px;flex-wrap:wrap;align-items:center;padding:9px 12px;background:#fff;border:1px solid #cbd5e1;border-radius:10px;">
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

  
  async function flyToDealLocation(name) {
    if (!map || !name) return;
    const rec = dealRec(name);
    if (rec.scoutBoundary && rec.scoutBoundary.length >= 3) {
      map.fitBounds(rec.scoutBoundary, { padding: [24, 24], maxZoom: 18 });
      return;
    }
    if (Array.isArray(rec.center) && rec.center.length === 2 && !rec._geocoded) {
      map.setView(rec.center, rec.zoom || 17);
    }
    const cleanQ = name.replace(/\([^)]*\)/g, "").trim();
    if (!cleanQ || cleanQ.length < 4) return;
    try {
      const q = encodeURIComponent(cleanQ.includes("NC") ? cleanQ : cleanQ + ", North Carolina");
      const res = await fetch("https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q=" + q);
      const rows = await res.json();
      if (Array.isArray(rows) && rows.length) {
        const lat = parseFloat(rows[0].lat), lon = parseFloat(rows[0].lon);
        if (Number.isFinite(lat) && Number.isFinite(lon)) {
          patchRec(name, { center: [lat, lon], zoom: 17, _geocoded: true });
          map.setView([lat, lon], 17);
        }
      }
    } catch (_) {}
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
      map.fitBounds(rec.scoutBoundary, { padding: [24, 24], maxZoom: 18 });
    } else if (map && Array.isArray(rec.center)) {
      map.setView(rec.center, rec.zoom || 17);
    }
    if (!rec.scoutBoundary || !rec.scoutBoundary.length) flyToDealLocation(activeDeal);
    updateStatusBadge();
    renderAll(false);
  }

  function setSandboxVisible(visible) {
    const v8 = document.getElementById("kigerV8Sandbox");
    if (visible) {
      document.querySelectorAll("#kigerSandboxView, #kigerUnifiedSandbox, #kigerJpoSandbox, #kigerVoxelCard, #kigerArchCard, #kigerDueDiligenceCard, #kigerEngineerSandboxCard, #kigerParcelRollupCard").forEach((el) => {
        el.style.setProperty("display", "none", "important");
      });
      document.querySelectorAll("main, .workspace, #app-content").forEach((el) => { el.style.setProperty("display", "none", "important"); });
      document.body.setAttribute("data-active-view", "sandbox");
      document.body.setAttribute("data-kiger-view", "sandbox");
      ensureShell();
      captureScoutStateIntoActiveDeal(false);
      v8 && v8.style.setProperty("display", "block", "important");
      loadDeal();
    } else {
      document.body.removeAttribute("data-kiger-view");
      if (v8) v8.style.setProperty("display", "none", "important");
      document.querySelectorAll("main, .workspace, #app-content").forEach((el) => { el.style.removeProperty("display"); });
    }
  }

  window.kigerPushSection1Geometry = function (pts, dealName) {
    const target = (dealName || currentDealName() || "Active Deal").trim();
    const clean = normalizeLatLngs(pts);
    if (clean.length < 2) return;
    const patch = clean.length >= 3 ? { scoutBoundary: clean } : { scoutLines: [clean] };
    patchRec(target, patch);
    activeDeal = target;
    if (document.body.getAttribute("data-kiger-view") === "sandbox") loadDeal();
  };
  window.kigerSyncScoutGeometry = function () {
    captureScoutStateIntoActiveDeal(true);
    if (document.body.getAttribute("data-kiger-view") === "sandbox") loadDeal();
  };

  document.addEventListener("click", (e) => {
    const navBtn = e.target.closest("nav.topnav button[data-tab]");
    if (!navBtn) return;
    const tab = navBtn.getAttribute("data-tab");
    if (tab === "sandbox") {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (location.hash !== "#/sandbox") history.replaceState(null, "", "#/sandbox");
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
    else setSandboxVisible(true);
  });

  window.addEventListener("DOMContentLoaded", () => {
    relaxNumericSteps();
    ensureShell();
    if (location.hash.includes("/sandbox")) setTimeout(() => setSandboxVisible(true), 200);
    else setSandboxVisible(false);
  });
})();
