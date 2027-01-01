
    function __KIGER_SB_CLEAN_ROSTER__(items) {
      // __KIGER_SB_CLEAN_ROSTER__
      const bad = new Set(["alamance","alexander","alleghany","anson","ashe","avery","beaufort","bertie","bladen","brunswick","buncombe","burke","cabarrus","caldwell","camden","carteret","caswell","catawba","chatham","cherokee","chowan","clay","cleveland","columbus","craven","cumberland","currituck","dare","davidson","davie","duplin","durham","edgecombe","forsyth","franklin","gaston","gates","graham","granville","greene","guilford","halifax","harnett","haywood","henderson","hertford","hoke","hyde","iredell","jackson","johnston","jones","lee","lenoir","lincoln","macon","madison","martin","mcdowell","mecklenburg","mitchell","montgomery","moore","nash","new hanover","northampton","onslow","orange","pamlico","pasquotank","pender","perquimans","person","pitt","polk","randolph","richmond","robeson","rockingham","rowan","rutherford","sampson","scotland","stanly","stokes","surry","swain","transylvania","tyrrell","union","vance","wake","warren","washington","watauga","wayne","wilkes","wilson","yadkin","yancey","alex","dennis"]);
      const tombs = typeof window.__KIGER_TOMB_SET__ === "function" ? window.__KIGER_TOMB_SET__() : new Set();
      const out = new Map();
      const add = (v) => {
        const label = String(v || "").trim();
        const k = label.replace(/^\d+\s+/, "").toLowerCase();
        if (!k || bad.has(k) || tombs.has(k)) return;
        if (!out.has(k)) out.set(k, label);
      };
      (Array.isArray(items) ? items : []).forEach(add);
      (Array.isArray(window.__KIGER_DEALS__) ? window.__KIGER_DEALS__ : []).forEach((d) => add(d && (d.name || d.project_id || d.id)));
      return Array.from(out.values());
    }
  
(function () {
  const DB_KEY = "kiger_v8_deals_db";
  const SCOUT_GEO_KEY = "kiger_scout_geometry_v1";
  const BLOCKLIST = new Set([
    "title, closing & recording", "boundary & topo survey", "soil scientist / perc",
    "civil engineering / platting", "legal, zoning & permits", "land acquisition bid",
    "clearing & grubbing", "grading & erosion", "road base & paving",
    "culverts, storm & utilities", "status", "deals", "vacant $/ac", "amount ($)", "no tasks."
  ]);

  let map = null, layerGroup = null, draftGroup = null;
  let mode = null, draftPts = [], activeDeal = "";
  let scoutSyncLayer = null, parcelOverlay = null, showParcels = true;
  let scoutHooked = false, clipToRoadOnly = true;

  function loadDb() {
    try { return JSON.parse(localStorage.getItem(DB_KEY) || "{}"); }
    catch (_) { return {}; }
  }
  function saveDb(db) { localStorage.setItem(DB_KEY, JSON.stringify(db)); }

  function loadScoutGeo() {
    try { return JSON.parse(localStorage.getItem(SCOUT_GEO_KEY) || "{}"); }
    catch (_) { return {}; }
  }
  function saveScoutGeo(g) { localStorage.setItem(SCOUT_GEO_KEY, JSON.stringify(g)); }

  function kigerMergedDealNames(baseList) {
      const tombs = new Set((() => { try { return JSON.parse(localStorage.getItem("kiger_deleted_deals_v12") || "[]"); } catch (_) { return []; } })().map((x) => String(x || "").replace(/^\d+\s+/, "").trim().toLowerCase()));
      const out = new Map();
      const add = (v) => {
        const s = String(v || "").trim();
        const k = s.replace(/^\d+\s+/, "").toLowerCase();
        if (!k || tombs.has(k)) return;
        if (!out.has(k)) out.set(k, s);
      };
      (Array.isArray(baseList) ? baseList : []).forEach(add);
      (Array.isArray(window.__KIGER_DEALS__) ? window.__KIGER_DEALS__ : []).forEach((d) => add(d?.name || d?.project_id || d?.id));
      try {
        const ap = JSON.parse(localStorage.getItem("kiger_approved_deals_v13") || "[]");
        if (Array.isArray(ap)) ap.forEach(add);
      } catch (_) {}
      return Array.from(out.values());
    }
    function currentDealName() {
    const sel = (document.getElementById("v8DealSelect")?.value || "").trim();
    if (sel && !BLOCKLIST.has(sel.toLowerCase())) return sel;
    const inp = (document.getElementById("d-name")?.value || "").trim();
    if (inp.length > 2 && !BLOCKLIST.has(inp.toLowerCase())) return inp;
    return activeDeal || "";
  }

  function discoverDeals() {
    const names = new Set();
    const db = loadDb();
    const sg = loadScoutGeo();
    Object.keys(db).forEach((k) => { if (k && !BLOCKLIST.has(k.toLowerCase())) names.add(k); });
    Object.keys(sg).forEach((k) => { if (k && !BLOCKLIST.has(k.toLowerCase())) names.add(k); });
    document.querySelectorAll("table tbody tr").forEach((tr) => {
      const tds = Array.from(tr.children).map((td) => (td.textContent || "").replace(/ACTIVE/i, "").trim());
      const pick = tds.find((t) => t.length > 4 && !/Scouting|PASS|GOOD DEAL|OK \/ NEGOTIATE|Select|Lock|Unlock/i.test(t) && !/^\$/.test(t));
      if (pick && !BLOCKLIST.has(pick.toLowerCase())) names.add(pick);
    });
    const dName = (document.getElementById("d-name")?.value || "").trim();
    if (dName.length > 2 && !BLOCKLIST.has(dName.toLowerCase())) names.add(dName);
    const list = Array.from(names);
    return list;
  }

  function dealRec(name) {
    const db = loadDb();
    if (!db[name]) {
      db[name] = {
        roadRowFt: 50, roadRate: 115, utilRate: 9200, exitPrice: 520000,
        scoutBoundary: [], scoutLines: [], roadCorridors: [], parcels: [], logs: [],
        center: [36.0726, -80.2442], zoom: 17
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
    let center = null, zoom = null;

    ["drawPoints", "boundaryPoints", "parcelPoints", "gisPolygonPts"].forEach((g) => {
      if (typeof window[g] !== "undefined") {
        const pts = normalizeLatLngs(window[g]);
        if (pts.length >= 3) polygons.push(pts);
        else if (pts.length >= 2) lines.push(pts);
      }
    });

    if (typeof gisMap !== "undefined" && gisMap && typeof L !== "undefined") {
      const c = gisMap.getCenter();
      center = [c.lat, c.lng];
      zoom = gisMap.getZoom() || 17;
      gisMap.eachLayer((layer) => {
        if (layer === scoutSyncLayer) return;
        if (layer instanceof L.Polygon && !(layer instanceof L.Rectangle)) {
          const pts = normalizeLatLngs(layer.getLatLngs());
          if (pts.length >= 3) polygons.push(pts);
        } else if (layer instanceof L.Polyline && !(layer instanceof L.Polygon)) {
          const opts = layer.options || {};
          const isGrid = Boolean(opts.dashArray) || (opts.weight && opts.weight < 2.2);
          if (!isGrid) {
            const pts = normalizeLatLngs(layer.getLatLngs());
            if (pts.length >= 2) lines.push(pts);
          }
        }
      });
    }

    const sg = loadScoutGeo();
    const dealName = currentDealName();
    const saved = sg[dealName] || sg[activeDeal] || null;
    if (saved) {
      if (Array.isArray(saved.polygons)) saved.polygons.forEach((p) => { const cPts = normalizeLatLngs(p); if (cPts.length >= 3) polygons.push(cPts); });
      if (Array.isArray(saved.lines)) saved.lines.forEach((l) => { const cPts = normalizeLatLngs(l); if (cPts.length >= 2) lines.push(cPts); });
      if (!center && Array.isArray(saved.center)) center = saved.center;
      if (!zoom && saved.zoom) zoom = saved.zoom;
    }

    return { polygons, lines, center, zoom };
  }

  function hookScoutMapPersistence() {
    if (scoutHooked || typeof gisMap === "undefined" || !gisMap) return;
    scoutHooked = true;
    const persist = () => {
      const name = currentDealName();
      const { polygons, lines } = extractScoutGeometry();
      const c = gisMap.getCenter();
      const sg = loadScoutGeo();
      sg[name] = {
        polygons: polygons.length ? polygons : (sg[name]?.polygons || []),
        lines: lines.length ? lines : (sg[name]?.lines || []),
        center: [c.lat, c.lng],
        zoom: gisMap.getZoom() || 17,
        updatedAt: Date.now()
      };
      saveScoutGeo(sg);
      if (polygons.length) {
        patchRec(name, { scoutBoundary: polygons[0], scoutLines: lines, center: [c.lat, c.lng], zoom: gisMap.getZoom() || 17 });
      }
    };
    gisMap.on("moveend", persist);
    gisMap.on("mouseup", () => setTimeout(persist, 80));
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

  function clipParcelAgainstRoadOnly(pts, rec) {
    if (!clipToRoadOnly || typeof turf === "undefined" || !turf.difference) return pts;
    const roads = (rec.roadCorridors || []).filter((r) => r.poly && r.poly.length >= 3);
    if (!roads.length) return pts;
    try {
      let poly = turf.polygon(toGeoJsonRing(pts));
      for (const r of roads) {
        const diff = turf.difference(turf.featureCollection([poly, turf.polygon(toGeoJsonRing(r.poly))]));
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
      L.polygon(rec.scoutBoundary, { color: "#22d3ee", fillOpacity: 0.08, weight: 3, dashArray: "6,4", interactive: false }).addTo(scoutSyncLayer);
    }
    (rec.roadCorridors || []).forEach((r) => {
      if (r.poly && r.poly.length >= 3) L.polygon(r.poly, { color: "#f59e0b", fillOpacity: 0.35, weight: 2, interactive: false }).addTo(scoutSyncLayer);
    });
    (rec.parcels || []).forEach((p) => {
      if (p.pts && p.pts.length >= 3) L.polygon(p.pts, { color: "#16a34a", fillOpacity: 0.16, weight: 2, interactive: false }).addTo(scoutSyncLayer);
    });
  }

  function appendLog(dealName, text, signed) {
    const rec = dealRec(dealName);
    const logs = [{ text, signed: Boolean(signed), at: new Date().toLocaleString() }, ...(rec.logs || [])];
    patchRec(dealName, { logs });
    renderLogs(logs);
  }

  function ensureShell() {
    const nav = document.querySelector("nav.topnav");
    if (nav && !document.getElementById("kigerSandboxNavBtn")) {
      const scoutBtn = nav.querySelector('button[data-tab="scout"]');
      const btn = document.createElement("button");
      btn.id = "kigerSandboxNavBtn";
      btn.type = "button";
      btn.setAttribute("data-tab", "sandbox");
      btn.textContent = "Site Builder";
      if (scoutBtn && scoutBtn.nextSibling) nav.insertBefore(btn, scoutBtn.nextSibling);
      else nav.appendChild(btn);
    }
    if (document.getElementById("kigerV8Sandbox")) return;

    const sec = document.createElement("section");
    sec.id = "kigerV8Sandbox";
    sec.style.cssText = "display:none;padding:16px;margin:14px auto 84px auto;max-width:1380px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:14px;box-shadow:0 12px 30px rgba(15,23,42,0.12);font-size:12px;color:#0f172a;position:relative;z-index:50;";
    sec.innerHTML = `
      <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;padding:12px 14px;background:linear-gradient(135deg,#0f172a,#1e3a8a);color:#fff;border-radius:10px;margin-bottom:12px;">
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          <strong>Deal:</strong>
          <select id="v8DealSelect" style="color:#0f172a;background:#fff;border-radius:7px;padding:6px 10px;font-weight:600;"></select>
          <button type="button" id="v8ToggleParcels" style="padding:6px 10px;border-radius:7px;border:1px solid rgba(255,255,255,0.35);background:rgba(15,23,42,0.65);color:#fff;font-weight:700;cursor:pointer;">Parcels: ON</button>
          <button type="button" id="v8DropGrid" style="padding:6px 10px;border-radius:7px;border:1px solid rgba(255,255,255,0.35);background:rgba(15,23,42,0.65);color:#fde68a;font-weight:700;cursor:pointer;">Hide Grid Lines</button>
          <button type="button" id="v8PullScout" style="padding:6px 10px;border-radius:7px;border:none;background:#22d3ee;color:#0f172a;font-weight:800;cursor:pointer;">Pull Section 1 Lines</button>
          <span id="v8DrawStatus" style="padding:5px 10px;border-radius:7px;background:#fef08a;color:#0f172a;font-weight:800;">Mode: Idle (0 pts)</span>
        </div>
        <div id="v8Totals" style="font-weight:800;font-size:13px;">Total Dev: $0 | Total Exit: $0 | Net: $0</div>
      </div>
      <div style="position:relative;border:1px solid #94a3b8;border-radius:12px;overflow:hidden;background:#0f172a;">
        <div id="v8-map" style="height:500px;width:100%;"></div>
        <div style="position:absolute;top:10px;right:10px;z-index:900;width:244px;max-height:445px;overflow-y:auto;background:rgba(15,23,42,0.96);color:#f8fafc;border:1px solid rgba(148,163,184,0.4);border-radius:10px;padding:10px;display:flex;flex-direction:column;gap:6px;box-shadow:0 12px 28px rgba(0,0,0,0.45);">
          <div style="font-weight:800;color:#67e8f9;border-bottom:1px solid rgba(148,163,184,0.25);padding-bottom:4px;">Subdivide &amp; Road Tools</div>
          <button type="button" id="v8ToolRoad" style="padding:6px 9px;border-radius:7px;border:1px solid #475569;background:#1e293b;color:#fff;font-weight:700;cursor:pointer;text-align:left;">1. Draw Road Corridor</button>
          <input id="v8NewParcelName" type="text" placeholder="Parcel name (e.g., Lot A - Front)" style="padding:5px 7px;border-radius:6px;border:1px solid #64748b;background:#fff;color:#0f172a;font-size:11px;font-weight:600;">
          <button type="button" id="v8ToolParcel" style="padding:6px 9px;border-radius:7px;border:1px solid #475569;background:#1e293b;color:#fff;font-weight:700;cursor:pointer;text-align:left;">2. Draw Separate Parcel</button>
          <label style="display:flex;gap:5px;align-items:center;font-size:10.5px;color:#cbd5e1;cursor:pointer;"><input id="v8ClipRoadToggle" type="checkbox" checked> Clip parcel against road ROW only</label>
          <button type="button" id="v8Commit" style="padding:6px 9px;border-radius:7px;border:1px solid #60a5fa;background:#2563eb;color:#fff;font-weight:800;cursor:pointer;text-align:left;">3. Commit &amp; Log Shape</button>
          <div style="display:flex;gap:5px;">
            <button type="button" id="v8Undo" style="flex:1;padding:6px 7px;border-radius:7px;border:1px solid #475569;background:#1e293b;color:#fff;font-weight:700;cursor:pointer;">Undo Pt</button>
            <button type="button" id="v8Clear" style="flex:1;padding:6px 7px;border-radius:7px;border:1px solid #7f1d1d;background:#450a0a;color:#fecaca;font-weight:700;cursor:pointer;">Clear All</button>
          </div>
          <label style="display:flex;justify-content:space-between;align-items:center;font-size:11px;color:#e2e8f0;">Road ROW (ft) <input id="v8RowFt" type="number" step="any" value="50" style="width:76px;color:#0f172a;background:#fff;border-radius:5px;padding:3px 6px;"></label>
          <label style="display:flex;justify-content:space-between;align-items:center;font-size:11px;color:#e2e8f0;">Road $/LF <input id="v8RoadRate" type="number" step="any" value="115" style="width:76px;color:#0f172a;background:#fff;border-radius:5px;padding:3px 6px;"></label>
          <label style="display:flex;justify-content:space-between;align-items:center;font-size:11px;color:#e2e8f0;">Comp $/Ac <input id="v8CompPerAc" type="number" step="any" value="185000" style="width:84px;color:#0f172a;background:#fff;border-radius:5px;padding:3px 6px;"></label>
          <select id="v8CompPreset" style="padding:4px 6px;border-radius:5px;background:#1e293b;color:#fde68a;border:1px solid #475569;font-size:10.5px;">
            <option value="">Comp Preset (NC)</option>
            <option value="185000">Forsyth / Triad Dev ($185k/ac)</option>
            <option value="225000">Davie / Bermuda Run ($225k/ac)</option>
            <option value="310000">Commercial Pad ($310k/ac)</option>
            <option value="65000">Raw / Buffer Land ($65k/ac)</option>
          </select>
          <button type="button" id="v8RepriceComps" style="padding:5px 8px;border-radius:6px;border:1px solid #38bdf8;background:#0369a1;color:#fff;font-weight:700;cursor:pointer;">Reprice Unlocked From $/Ac</button>
          <label style="display:flex;justify-content:space-between;align-items:center;font-size:11px;color:#e2e8f0;">Base Util $/Lot <input id="v8UtilRate" type="number" step="any" value="9200" style="width:76px;color:#0f172a;background:#fff;border-radius:5px;padding:3px 6px;"></label>
          <button type="button" id="v8Apply" style="padding:7px 9px;border-radius:7px;border:1px solid #4ade80;background:#16a34a;color:#fff;font-weight:800;cursor:pointer;">Save &amp; Sync to Deal</button>
          <div style="font-size:10px;color:#cbd5e1;line-height:1.3;">Saves lot count &amp; avg cost into the deal record for later tabs.</div>
        </div>
      </div>
      <div id="v8Cards" style="margin-top:12px;"></div>
      <div style="overflow-x:auto;margin-top:10px;border-radius:10px;border:1px solid #cbd5e1;background:#fff;">
        <table style="width:100%;border-collapse:collapse;font-size:12px;">
          <thead><tr>
            <th style="padding:8px 10px;background:#0f172a;color:#fff;text-align:left;">Parcel Name</th>
            <th style="padding:8px 10px;background:#0f172a;color:#fff;text-align:left;">Acres</th>
            <th style="padding:8px 10px;background:#0f172a;color:#fff;text-align:left;">Land Share ($)</th>
            <th style="padding:8px 10px;background:#0f172a;color:#fff;text-align:left;">Road Share ($)</th>
            <th style="padding:8px 10px;background:#0f172a;color:#fff;text-align:left;">Extra Work ($)</th>
            <th style="padding:8px 10px;background:#0f172a;color:#fff;text-align:left;">Total Cost ($)</th>
            <th style="padding:8px 10px;background:#0f172a;color:#fff;text-align:left;">Charge / Exit ($)</th>
            <th style="padding:8px 10px;background:#0f172a;color:#fff;text-align:left;">Est. Profit ($)</th>
            <th style="padding:8px 10px;background:#0f172a;color:#fff;text-align:left;">Exit Drivers / Drags</th>
            <th style="padding:8px 10px;background:#0f172a;color:#fff;text-align:left;">Remove</th>
          </tr></thead>
          <tbody id="v8SheetBody"></tbody>
        </table>
      </div>
      <div style="margin-top:12px;padding:12px;border:1px solid #cbd5e1;border-radius:10px;background:#fff;">
        <strong>Deal Activity &amp; Sign-Off Log</strong>
        <div id="v8LogList" style="max-height:150px;overflow:auto;display:flex;flex-direction:column;gap:5px;margin:8px 0;"></div>
        <div style="display:flex;gap:6px;align-items:center;">
          <input id="v8LogInput" type="text" placeholder="Log survey, perc, road tie-in, GC assignment..." style="flex:1;padding:6px 9px;border:1px solid #cbd5e1;border-radius:7px;">
          <label style="font-size:11.5px;"><input id="v8LogSign" type="checkbox"> Sign Off</label>
          <button type="button" id="v8LogPost" style="padding:6px 12px;border:none;border-radius:7px;background:#0f172a;color:#fff;font-weight:700;cursor:pointer;">Post</button>
        </div>
      </div>
    `;
    document.body.insertBefore(sec, document.querySelector("footer") || null);

    document.getElementById("v8DealSelect").addEventListener("change", (e) => { activeDeal = e.target.value; loadDeal(); });
    document.getElementById("v8ClipRoadToggle").addEventListener("change", (e) => { clipToRoadOnly = Boolean(e.target.checked); });
    document.getElementById("v8ToggleParcels").addEventListener("click", (e) => {
      showParcels = !showParcels;
      e.target.textContent = showParcels ? "Parcels: ON" : "Parcels: OFF";
      if (map && parcelOverlay) {
        if (showParcels) map.addLayer(parcelOverlay);
        else map.removeLayer(parcelOverlay);
      }
    });
    document.getElementById("v8DropGrid").addEventListener("click", () => {
      patchRec(activeDeal, { scoutLines: [] });
      const sg = loadScoutGeo();
      if (sg[activeDeal]) { sg[activeDeal].lines = []; saveScoutGeo(sg); }
      loadDeal();
    });
    ["v8RowFt", "v8RoadRate", "v8UtilRate"].forEach((id) => {
      document.getElementById(id).addEventListener("input", () => {
        patchRec(activeDeal, {
          roadRowFt: Number(document.getElementById("v8RowFt")?.value) || 50,
          roadRate: Number(document.getElementById("v8RoadRate")?.value) || 115,
          utilRate: Number(document.getElementById("v8UtilRate")?.value) || 9200
        });
        renderAll(false);
      });
    });
    document.getElementById("v8ToolRoad").addEventListener("click", () => setMode("road"));
    document.getElementById("v8ToolParcel").addEventListener("click", () => setMode("parcel"));
    document.getElementById("v8Undo").addEventListener("click", () => { draftPts.pop(); updateStatusBadge(); drawOverlays(); });
    document.getElementById("v8Clear").addEventListener("click", () => { draftPts = []; mode = null; patchRec(activeDeal, { roadCorridors: [], parcels: [], scoutLines: [] }); loadDeal(); });
    document.getElementById("v8Commit").addEventListener("click", commitShape);
    const presetSel = document.getElementById("v8CompPreset");
    if (presetSel) {
      presetSel.addEventListener("change", () => {
        if (!presetSel.value) return;
        const inp = document.getElementById("v8CompPerAc");
        if (inp) { inp.value = presetSel.value; inp.dispatchEvent(new Event("input", { bubbles: true })); }
      });
    }
    const compInp = document.getElementById("v8CompPerAc");
    if (compInp) {
      compInp.addEventListener("input", () => {
        patchRec(activeDeal, { compPerAc: Number(compInp.value) || 185000 });
        renderAll(false);
      });
    }
    const repriceBtn = document.getElementById("v8RepriceComps");
    if (repriceBtn) {
      repriceBtn.addEventListener("click", () => {
        const compPerAc = Number(document.getElementById("v8CompPerAc")?.value) || 185000;
        const curr = dealRec(activeDeal);
        curr.parcels = (curr.parcels || []).map((p) => {
          if (p.exitLocked) return p;
          const mult = Number(p.adjMult) || 1.0;
          return Object.assign({}, p, { exitPrice: Math.round((Number(p.acres) || 0) * compPerAc * mult) });
        });
        patchRec(activeDeal, { parcels: curr.parcels, compPerAc });
        appendLog(activeDeal, "Repriced unlocked parcels at $" + compPerAc.toLocaleString() + "/ac (context-adjusted).", false);
        renderAll(false);
      });
    }
    ["v8AcqCost", "v8RoadTurns", "v8RoadCuts"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener("input", () => {
          patchRec(activeDeal, {
            acqCost: Number(document.getElementById("v8AcqCost")?.value) || 0,
            roadTurns: Number(document.getElementById("v8RoadTurns")?.value) || 0,
            roadCuts: Number(document.getElementById("v8RoadCuts")?.value) || 0
          });
          renderAll(false);
        });
      }
    });
    const nbhdEl = document.getElementById("v8NbhdPct");
    if (nbhdEl) {
      nbhdEl.addEventListener("input", () => {
        const val = Number(nbhdEl.value) || 0;
        patchRec(activeDeal, { nbhdAdjPct: val });
        renderAll(false);
      });
    }
    document.getElementById("v8Apply").addEventListener("click", () => renderAll(true));
    document.getElementById("v8PullScout").addEventListener("click", () => { captureScoutStateIntoActiveDeal(true); loadDeal(); });
    document.getElementById("v8LogPost").addEventListener("click", () => {
      const inp = document.getElementById("v8LogInput");
      const text = (inp.value || "").trim();
      if (!text) return;
      appendLog(activeDeal, text, document.getElementById("v8LogSign").checked);
      inp.value = "";
      document.getElementById("v8LogSign").checked = false;
    });
  }

  function captureScoutStateIntoActiveDeal(overwriteBoundary) {
    hookScoutMapPersistence();
    try {
      const name = currentDealName();
      activeDeal = name;
      const rec = dealRec(name);
      const { polygons, lines, center, zoom } = extractScoutGeometry();
      const patch = {};
      if (center) patch.center = center;
      if (zoom) patch.zoom = zoom;
      if (polygons.length && (overwriteBoundary || !rec.scoutBoundary || !rec.scoutBoundary.length)) {
        patch.scoutBoundary = polygons[0];
      }
      if (lines.length) patch.scoutLines = lines;
      patchRec(name, patch);
    } catch (_) {}
  }

  function updateStatusBadge() {
    const el = document.getElementById("v8DrawStatus");
    if (!el) return;
    const label = mode === "road" ? "Drawing Road" : mode === "parcel" ? "Drawing Parcel" : "Idle";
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
    const last = draftPts[draftPts.length - 1];
    if (last && Math.abs(last[0] - latlng.lat) < 1e-7 && Math.abs(last[1] - latlng.lng) < 1e-7) return;
    draftPts.push([latlng.lat, latlng.lng]);
    updateStatusBadge();
    drawOverlays();
  }

  function initMap() {
    if (typeof L === "undefined") return;
    if (!map) {
      map = L.map("v8-map", { doubleClickZoom: false }).setView([36.0726, -80.2442], 17);
      L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { attribution: "Esri | NC OneMap" }).addTo(map);
      if (typeof L.esri !== "undefined" && typeof OVERLAY_URLS !== "undefined" && OVERLAY_URLS.parcels) {
        parcelOverlay = L.esri.featureLayer({ url: OVERLAY_URLS.parcels, maxZoom: 20, interactive: false }).addTo(map);
      } else {
        parcelOverlay = L.tileLayer("https://services.nconemap.gov/secure/rest/services/NC1Map_Parcels/MapServer/tile/{z}/{y}/{x}", { opacity: 0.65, maxZoom: 20 }).addTo(map);
      }
      layerGroup = L.featureGroup().addTo(map);
      draftGroup = L.featureGroup().addTo(map);
      map.on("click", (e) => addDraftPointAtLatLng(e.latlng));
    }
    setTimeout(() => map.invalidateSize(true), 160);
  }

  
  function computeTurnAngles(pts) {
    if (!Array.isArray(pts) || pts.length < 3) return { sweeping: 0, sharp: 0, hairpin: 0, totalTurns: 0, maxDeg: 0 };
    let sweeping = 0, sharp = 0, hairpin = 0, maxDeg = 0;
    for (let i = 1; i < pts.length - 1; i++) {
      const a = pts[i - 1], b = pts[i], c = pts[i + 1];
      const v1x = a[1] - b[1], v1y = a[0] - b[0];
      const v2x = c[1] - b[1], v2y = c[0] - b[0];
      const m1 = Math.hypot(v1x, v1y), m2 = Math.hypot(v2x, v2y);
      if (!m1 || !m2) continue;
      const cosT = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (m1 * m2)));
      const interiorDeg = (Math.acos(cosT) * 180) / Math.PI;
      const deflectionDeg = Math.abs(180 - interiorDeg);
      if (deflectionDeg > maxDeg) maxDeg = deflectionDeg;
      if (deflectionDeg >= 110) hairpin++;
      else if (deflectionDeg >= 65) sharp++;
      else if (deflectionDeg >= 25) sweeping++;
    }
    return { sweeping, sharp, hairpin, totalTurns: sweeping + sharp + hairpin, maxDeg: Math.round(maxDeg) };
  }

  function commitShape() {
    const rec = dealRec(activeDeal);
    const rowFt = Number(document.getElementById("v8RowFt")?.value) || 50;
    const roadRate = Number(document.getElementById("v8RoadRate")?.value) || 115;

    if (mode === "road" && draftPts.length >= 2) {
      const lf = Math.max(1, Math.round(polylineMeters(draftPts) * 3.28084));
      let poly = corridorPoly(draftPts, rowFt);
      if (!poly || poly.length < 3) {
        const halfDegLat = ((rowFt * 0.3048) / 2) / 111320;
        poly = draftPts.map((p) => [p[0] + halfDegLat, p[1]]).concat(draftPts.map((p) => [p[0] - halfDegLat, p[1]]).reverse());
      }
      const angles = computeTurnAngles(draftPts);
      patchRec(activeDeal, { roadCorridors: rec.roadCorridors.concat([{ pts: draftPts.slice(), poly, lf, rowFt, angles }]) });
      appendLog(activeDeal, `Road Corridor committed: ${lf.toLocaleString()} LF (${rowFt}ft ROW, est. $${(lf * roadRate).toLocaleString()}).`, false);
    } else if (mode === "parcel" && draftPts.length >= 3) {
      const finalPts = clipParcelAgainstRoadOnly(draftPts, rec);
      const acres = polyAcres(finalPts);
      const idx = rec.parcels.length + 1;
      const nameInp = document.getElementById("v8NewParcelName");
      const customName = (nameInp?.value || "").trim() || `Parcel ${idx}`;
      patchRec(activeDeal, {
        parcels: rec.parcels.concat([{
          name: customName,
          pts: finalPts,
          acres,
          extraCost: Number(document.getElementById("v8UtilRate")?.value) || 9200,
          exitPrice: Math.round(acres * (Number(document.getElementById("v8CompPerAc")?.value) || 185000)), exitLocked: false, adjMult: 1.0
        }])
      });
      if (nameInp) nameInp.value = "";
      appendLog(activeDeal, `Parcel "${customName}" committed: ${acres.toFixed(2)} ac.`, false);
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
      L.polygon(rec.scoutBoundary, { color: "#22d3ee", fillColor: "#22d3ee", fillOpacity: 0.08, weight: 3, dashArray: "6,4", interactive: false }).addTo(layerGroup);
    }
    (rec.roadCorridors || []).forEach((r) => {
      const poly = r.poly && r.poly.length >= 3 ? r.poly : corridorPoly(r.pts, r.rowFt || 50);
      if (poly && poly.length >= 3) L.polygon(poly, { color: "#f59e0b", fillColor: "#fbbf24", fillOpacity: 0.45, weight: 2, interactive: false }).addTo(layerGroup);
      L.polyline(r.pts, { color: "#78350f", weight: 2, dashArray: "4,4", interactive: false }).addTo(layerGroup);
    });
    (rec.parcels || []).forEach((p) => {
      L.polygon(p.pts, { color: "#16a34a", fillColor: "#22c55e", fillOpacity: 0.18, weight: 2.5, interactive: false })
        .bindTooltip(`${p.name} (${p.acres} ac)`).addTo(layerGroup);
    });
    if (draftPts.length >= 2) {
      if (mode === "parcel" && draftPts.length >= 3) {
        L.polygon(draftPts, { color: "#38bdf8", fillColor: "#38bdf8", fillOpacity: 0.15, weight: 2.5, dashArray: "5,5", interactive: false }).addTo(draftGroup);
      } else {
        L.polyline(draftPts, { color: "#ef4444", weight: 3, dashArray: "5,5", interactive: false }).addTo(draftGroup);
      }
    }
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
    const defaultUtil = Number(document.getElementById("v8UtilRate")?.value) || 9200;
    const roadLf = (rec.roadCorridors || []).reduce((s, r) => s + (r.lf || 0), 0);
    const book = window.KigerAssumptions ? window.KigerAssumptions.get() : {};
    const idx = book.indices || {};
    const rBook = book.road || {};
    const sBook = book.site || {};
    const cBook = book.capitalAndExit || {};
    const civilIdx = Number(idx.civil) || 1.0;
    const fuelIdx = Number(idx.fuel) || 1.0;
    const softPct = Number(sBook.softCostPct ?? 0.16);
    const acqClosingPct = Number(sBook.acqClosingPct ?? 0.02);
    const sellPct = Number(cBook.sellingCostPct ?? 3.0) / 100;
    const ltcPct = Number(cBook.ltcPct ?? 0.65);
    const ratePct = Number(cBook.interestRatePct ?? 6.5) / 100;
    const holdYrs = (Number(cBook.holdMonths ?? 18)) / 12;

    const acqCostInput = Number(document.getElementById("v8AcqCost")?.value ?? rec.acqCost ?? 0) || 0;
    const turnsInput = Number(document.getElementById("v8RoadTurns")?.value ?? rec.roadTurns ?? 0) || 0;
    const cutsInput = Number(document.getElementById("v8RoadCuts")?.value ?? rec.roadCuts ?? 1) || 0;

    const baseRoadCost = Math.round(roadLf * roadRate * civilIdx);
    const angleTotals = (rec.roadCorridors || []).reduce((acc, r) => {
      const a = r.angles || computeTurnAngles(r.pts || []);
      acc.sweeping += a.sweeping || 0;
      acc.sharp += a.sharp || 0;
      acc.hairpin += a.hairpin || 0;
      return acc;
    }, { sweeping: 0, sharp: 0, hairpin: 0 });
    const angleTurnCost = Math.round((
      angleTotals.sweeping * (Number(rBook.sweepingTurnCost) || 2200) +
      angleTotals.sharp * (Number(rBook.sharpTurnCost) || 5500) +
      angleTotals.hairpin * (Number(rBook.hairpinTurnCost) || 11000)
    ) * civilIdx);
    const turnsCost = angleTurnCost > 0 ? angleTurnCost : Math.round(turnsInput * (Number(rBook.turnCost) || 4500) * civilIdx);
    const cutsCost = Math.round(cutsInput * (Number(rBook.tieInCutCost) || 18500) * civilIdx);
    const fuelMobCost = Math.round((baseRoadCost + turnsCost + cutsCost) * (Number(rBook.fuelMobPct) || 0.06) * fuelIdx);
    const totalRoadCost = baseRoadCost + turnsCost + cutsCost + fuelMobCost;
    const parcels = rec.parcels || [];
    const totalParcelAcres = parcels.reduce((s, p) => s + (Number(p.acres) || 0), 0);

    let sumDev = 0, sumExit = 0;
    const tbody = document.getElementById("v8SheetBody");
    const cards = document.getElementById("v8Cards");
    if (!tbody || !cards) return;

    tbody.innerHTML = parcels.map((p, i) => {
      const ac = Number(p.acres) || 0;
      const sharePct = totalParcelAcres > 0 ? ac / totalParcelAcres : (parcels.length ? 1 / parcels.length : 0);
      const roadShare = Math.round(totalRoadCost * sharePct);
      const extraCost = Number(p.extraCost ?? defaultUtil) || 0;
      const activeCountyName = (book.activeCounty || "");
      const countyEntry = (book.counties && book.counties[activeCountyName]) || {};
      const countyPreDevPerAc = Number(countyEntry.preDevPerAc) || 0;
      const landShare = acqCostInput > 0
        ? Math.round(acqCostInput * (1 + acqClosingPct) * sharePct)
        : Math.round(ac * countyPreDevPerAc * (1 + acqClosingPct));
      const hard = roadShare + extraCost;
      const soft = Math.round(hard * softPct);
      const preCarry = landShare + hard + soft;
      const carryCost = Math.round(preCarry * ltcPct * ratePct * holdYrs * 0.5);
      const total = preCarry + carryCost;
      const compPerAc = Number(document.getElementById("v8CompPerAc")?.value) || 185000;
      const adjMult = Number(p.adjMult) || 1.0;
      const nbhdPct = Number(document.getElementById("v8NbhdPct")?.value ?? rec.nbhdAdjPct ?? 0) || 0;
      const nbhdMult = 1 + (nbhdPct / 100);
      const impliedExit = Math.round(ac * compPerAc * nbhdMult * adjMult);
      const exitVal = p.exitLocked ? (Number(p.exitPrice) || impliedExit) : impliedExit;
      const sellCost = Math.round(exitVal * sellPct);
      const profit = exitVal - sellCost - total;
      sumDev += total;
      sumExit += exitVal;
      return `<tr>
        <td style="border-top:1px solid #e2e8f0;padding:6px 8px;"><input data-p-name="${i}" type="text" value="${String(p.name || "").replace(/"/g, "&quot;")}" style="width:155px;padding:4px 6px;border:1px solid #cbd5e1;border-radius:5px;font-weight:600;"></td>
        <td style="border-top:1px solid #e2e8f0;padding:6px 8px;"><input data-p-acres="${i}" type="number" step="any" value="${ac}" style="width:74px;padding:4px 6px;border:1px solid #cbd5e1;border-radius:5px;"></td>
        <td style="border-top:1px solid #e2e8f0;padding:6px 8px;font-weight:600;color:#854d0e;">$${landShare.toLocaleString()}</td>
        <td style="border-top:1px solid #e2e8f0;padding:6px 8px;">${roadShare.toLocaleString()}</td>
        <td style="border-top:1px solid #e2e8f0;padding:6px 8px;"><input data-p-extra="${i}" type="number" step="any" value="${extraCost}" style="width:92px;padding:4px 6px;border:1px solid #cbd5e1;border-radius:5px;"></td>
        <td style="border-top:1px solid #e2e8f0;padding:6px 8px;font-weight:700;">$${total.toLocaleString()}</td>
        <td style="border-top:1px solid #e2e8f0;padding:6px 8px;">
          <input data-p-exit="${i}" type="number" step="any" value="${exitVal}" style="width:95px;padding:4px 6px;border:1px solid #cbd5e1;border-radius:5px;">
          <select data-p-adj="${i}" title="Surrounding site factor" style="width:68px;padding:3px;border:1px solid #cbd5e1;border-radius:5px;font-size:10.5px;">
            <option value="1.0"${adjMult === 1.0 ? " selected" : ""}>1.00x</option>
            <option value="1.08"${adjMult === 1.08 ? " selected" : ""}>+8% Rd</option>
            <option value="0.92"${adjMult === 0.92 ? " selected" : ""}>-8% Slp</option>
            <option value="0.78"${adjMult === 0.78 ? " selected" : ""}>-22% Buf</option>
          </select>
          <button type="button" data-p-lock="${i}" style="padding:3px 6px;border-radius:4px;border:1px solid #94a3b8;background:${p.exitLocked ? "#0f172a" : "#fff"};color:${p.exitLocked ? "#fde68a" : "#334155"};font-size:10px;cursor:pointer;">${p.exitLocked ? "Locked" : "Auto"}</button>
        </td>
        <td style="border-top:1px solid #e2e8f0;padding:6px 8px;font-weight:700;color:${profit >= 0 ? "#15803d" : "#b91c1c"};">$${profit.toLocaleString()}</td>
        <td style="border-top:1px solid #e2e8f0;padding:6px 8px;">
          <input data-p-note="${i}" type="text" placeholder="Driver (e.g. wetland drag, road front)" value="${String(p.exitNote || "").replace(/"/g, "&quot;")}" style="width:155px;padding:3px 6px;border:1px solid #cbd5e1;border-radius:5px;font-size:10.5px;">
        </td>
        <td style="border-top:1px solid #e2e8f0;padding:6px 8px;"><button type="button" data-p-del="${i}" style="padding:4px 8px;border-radius:5px;border:1px solid #fca5a5;background:#fef2f2;color:#991b1b;cursor:pointer;">X</button></td>
      </tr>`;
    }).join("") || '<tr><td colspan="8" style="padding:10px;color:#64748b;">Type a parcel name in the dock, click <strong>2. Draw Separate Parcel</strong>, click 3+ corners, and hit <strong>3. Commit &amp; Log Shape</strong>.</td></tr>';

    tbody.querySelectorAll("[data-p-name]").forEach((inp) => inp.addEventListener("change", () => {
      const i = Number(inp.dataset.pName);
      const curr = dealRec(activeDeal);
      curr.parcels[i].name = inp.value.trim() || `Parcel ${i + 1}`;
      patchRec(activeDeal, { parcels: curr.parcels });
      drawOverlays();
    }));
    tbody.querySelectorAll("[data-p-acres]").forEach((inp) => inp.addEventListener("change", () => {
      const i = Number(inp.dataset.pAcres);
      const curr = dealRec(activeDeal);
      curr.parcels[i].acres = Number(inp.value) || 0;
      patchRec(activeDeal, { parcels: curr.parcels });
      renderAll(false);
    }));
    tbody.querySelectorAll("[data-p-extra]").forEach((inp) => inp.addEventListener("change", () => {
      const i = Number(inp.dataset.pExtra);
      const curr = dealRec(activeDeal);
      curr.parcels[i].extraCost = Number(inp.value) || 0;
      patchRec(activeDeal, { parcels: curr.parcels });
      renderAll(false);
    }));
    tbody.querySelectorAll("[data-p-adj]").forEach((sel) => sel.addEventListener("change", () => {
      const i = Number(sel.dataset.pAdj);
      const compPerAc = Number(document.getElementById("v8CompPerAc")?.value) || 185000;
      const curr = dealRec(activeDeal);
      const mult = Number(sel.value) || 1.0;
      curr.parcels[i].adjMult = mult;
      if (!curr.parcels[i].exitLocked) {
        curr.parcels[i].exitPrice = Math.round((Number(curr.parcels[i].acres) || 0) * compPerAc * mult);
      }
      patchRec(activeDeal, { parcels: curr.parcels });
      renderAll(false);
    }));
    tbody.querySelectorAll("[data-p-lock]").forEach((btn) => btn.addEventListener("click", () => {
      const i = Number(btn.dataset.pLock);
      const curr = dealRec(activeDeal);
      curr.parcels[i].exitLocked = !curr.parcels[i].exitLocked;
      patchRec(activeDeal, { parcels: curr.parcels });
      renderAll(false);
    }));
    tbody.querySelectorAll("[data-p-exit]").forEach((inp) => inp.addEventListener("change", () => {
      const i = Number(inp.dataset.pExit);
      const curr = dealRec(activeDeal);
      curr.parcels[i].exitLocked = true;
      curr.parcels[i].exitPrice = Number(inp.value) || 0;
      patchRec(activeDeal, { parcels: curr.parcels });
      renderAll(false);
    }));
    if (false) tbody.querySelectorAll("[data-p-exit]").forEach((inp) => inp.addEventListener("change", () => {
      const i = Number(inp.dataset.pExit);
      const curr = dealRec(activeDeal);
      curr.parcels[i].exitPrice = Number(inp.value) || 0;
      patchRec(activeDeal, { parcels: curr.parcels });
      renderAll(false);
    }));
    tbody.querySelectorAll("[data-p-note]").forEach((inp) => inp.addEventListener("change", () => {
      const i = Number(inp.dataset.pNote);
      const curr = dealRec(activeDeal);
      curr.parcels[i].exitNote = inp.value.trim();
      patchRec(activeDeal, { parcels: curr.parcels });
    }));
    tbody.querySelectorAll("[data-p-del]").forEach((btn) => btn.addEventListener("click", () => {
      const i = Number(btn.dataset.pDel);
      const curr = dealRec(activeDeal);
      const removed = curr.parcels[i]?.name || `Parcel ${i + 1}`;
      curr.parcels.splice(i, 1);
      patchRec(activeDeal, { parcels: curr.parcels });
      appendLog(activeDeal, `Removed parcel "${removed}".`, false);
      renderAll(false);
    }));

    const hasBoundary = Boolean(rec.scoutBoundary && rec.scoutBoundary.length >= 3);
    cards.innerHTML = `<div style="display:flex;gap:14px;flex-wrap:wrap;align-items:center;padding:9px 12px;background:#fff;border:1px solid #cbd5e1;border-radius:10px;">
      <span>Section 1 Boundary: <strong>${hasBoundary ? rec.scoutBoundary.length + " pts loaded" : "Not captured yet"}</strong></span>
      <span>Parcels: <strong>${parcels.length}</strong> (${totalParcelAcres.toFixed(2)} ac)</span>
      <span>Road Total: <strong>${totalRoadCost.toLocaleString()}</strong> <span style="font-size:10.5px;color:#475569;">(Base ${baseRoadCost.toLocaleString()} + Turns ${turnsCost.toLocaleString()} + Cuts ${cutsCost.toLocaleString()} + Fuel/Mob ${fuelMobCost.toLocaleString()})</span></span>
      <span>Road Split: <strong>By Acreage</strong></span>
      <button type="button" id="v8ClearRoads" style="padding:3px 8px;border-radius:6px;border:1px solid #f59e0b;background:#fffbeb;color:#92400e;font-weight:700;cursor:pointer;">Clear Roads</button>
    </div>`;

    const clrRoads = document.getElementById("v8ClearRoads");
    if (clrRoads && !clrRoads.dataset.wired) {
      clrRoads.dataset.wired = "1";
      clrRoads.addEventListener("click", () => { patchRec(activeDeal, { roadCorridors: [] }); renderAll(false); });
    }

    const nbhdSync = document.getElementById("v8NbhdPct");
    if (nbhdSync && document.activeElement !== nbhdSync) nbhdSync.value = rec.nbhdAdjPct ?? 0;
    const totalSellCost = (rec.parcels || []).reduce((s, p) => { const ac = Number(p.acres) || 0; const compPerAc = Number(document.getElementById("v8CompPerAc")?.value) || 185000; const nbhdMult = 1 + ((Number(document.getElementById("v8NbhdPct")?.value ?? rec.nbhdAdjPct ?? 0) || 0) / 100); const ev = p.exitLocked ? (Number(p.exitPrice) || Math.round(ac * compPerAc * nbhdMult * (Number(p.adjMult) || 1.0))) : Math.round(ac * compPerAc * nbhdMult * (Number(p.adjMult) || 1.0)); return s + Math.round(ev * sellPct); }, 0);
    const netAfterSell = sumExit - totalSellCost - sumDev;
    document.getElementById("v8Totals").textContent = `Total Dev: $${sumDev.toLocaleString()} | Total Exit: $${sumExit.toLocaleString()} | Sell Cost: $${totalSellCost.toLocaleString()} | Net: $${netAfterSell.toLocaleString()}`;
    renderLogs(rec.logs || []);
    drawOverlays();

    if (push && parcels.length > 0) {
      const hardInp = document.getElementById("d-hard");
      const lotsInp = document.getElementById("d-lots");
      const acresInp = document.getElementById("d-acres");
      const landInp = document.getElementById("d-land") || document.getElementById("a-land");
      const roadInp = document.getElementById("a-road");
      const acqVal = Number(document.getElementById("v8AcqCost")?.value) || 0;
      if (acresInp && totalParcelAcres > 0) { acresInp.value = totalParcelAcres.toFixed(2); acresInp.dispatchEvent(new Event("change", { bubbles: true })); }
      if (lotsInp) { lotsInp.value = parcels.length; lotsInp.dispatchEvent(new Event("change", { bubbles: true })); }
      if (landInp && acqVal > 0) { landInp.value = Math.round(acqVal); landInp.dispatchEvent(new Event("change", { bubbles: true })); }
      if (roadInp && totalRoadCost > 0) { roadInp.value = Math.round(totalRoadCost); roadInp.dispatchEvent(new Event("change", { bubbles: true })); }
      if (hardInp) { hardInp.removeAttribute("step"); hardInp.value = Math.round((sumDev / parcels.length) / 100) * 100; hardInp.dispatchEvent(new Event("change", { bubbles: true })); }
      if (typeof updateAutoYield === "function") updateAutoYield();
      if (typeof saveCostSheet === "function") saveCostSheet();
      if (typeof renderUnderwriting === "function") renderUnderwriting();
      if (typeof renderTable === "function") renderTable();
      if (typeof renderWaterfall === "function") renderWaterfall();
      if (typeof renderEarnings === "function") renderEarnings();
      if (typeof renderReport === "function") renderReport();
      if (typeof renderDeals === "function") renderDeals();
      appendLog(activeDeal, "Synced " + parcels.length + " parcels (" + totalParcelAcres.toFixed(2) + " ac, $" + sumDev.toLocaleString() + " dev) to Deal.", false);
    } parcels (${totalParcelAcres.toFixed(2)} ac, ${sumDev.toLocaleString()} dev) to Deal.`, false);
    }
  }

  function loadDeal() {
    relaxNumericSteps();
    hookScoutMapPersistence();
    const sel = document.getElementById("v8DealSelect");
    const deals = discoverDeals();
    if (!activeDeal || !deals.includes(activeDeal)) activeDeal = deals[0];
    sel.innerHTML = deals.map((d) => `<option value="${d.replace(/"/g, "&quot;")}"${d === activeDeal ? " selected" : ""}>${d}</option>`).join("");
    const rec = dealRec(activeDeal);
    const sg = loadScoutGeo()[activeDeal];
    if (sg && Array.isArray(sg.polygons) && sg.polygons.length && (!rec.scoutBoundary || !rec.scoutBoundary.length)) {
      patchRec(activeDeal, { scoutBoundary: sg.polygons[0], scoutLines: sg.lines || [], center: sg.center || rec.center, zoom: sg.zoom || 17 });
    }
    const fresh = dealRec(activeDeal);
    document.getElementById("v8RowFt").value = fresh.roadRowFt || 50;
    document.getElementById("v8RoadRate").value = fresh.roadRate || 115;
    document.getElementById("v8UtilRate").value = fresh.utilRate || 9200;
    const acqEl = document.getElementById("v8AcqCost");
    const turnsEl = document.getElementById("v8RoadTurns");
    const cutsEl = document.getElementById("v8RoadCuts");
    if (acqEl) acqEl.value = fresh.acqCost || 0;
    if (turnsEl) turnsEl.value = fresh.roadTurns ?? 0;
    if (cutsEl) cutsEl.value = fresh.roadCuts ?? 1;
    const compEl = document.getElementById("v8CompPerAc");
    if (compEl) compEl.value = fresh.compPerAc || 185000;
    initMap();
    if (fresh.scoutBoundary && fresh.scoutBoundary.length >= 3 && map) {
      map.fitBounds(fresh.scoutBoundary, { padding: [24, 24], maxZoom: 18 });
    } else if (sg && Array.isArray(sg.center) && map) {
      map.setView(sg.center, sg.zoom || 17);
    } else if (map && Array.isArray(fresh.center)) {
      map.setView(fresh.center, fresh.zoom || 17);
    }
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
      if (v8) v8.style.setProperty("display", "block", "important");
      loadDeal();
    } else {
      document.body.removeAttribute("data-kiger-view");
      if (v8) v8.style.setProperty("display", "none", "important");
      document.querySelectorAll("main, .workspace, #app-content").forEach((el) => { el.style.removeProperty("display"); });
    }
  }

  window.kigerPushSection1Geometry = function (pts, dealName) {
    const target = (dealName || currentDealName() || "").trim();
    const clean = normalizeLatLngs(pts);
    if (clean.length < 2) return;
    const sg = loadScoutGeo();
    sg[target] = Object.assign({}, sg[target], {
      polygons: clean.length >= 3 ? [clean] : (sg[target]?.polygons || []),
      lines: clean.length < 3 ? [clean] : (sg[target]?.lines || [])
    });
    saveScoutGeo(sg);
    patchRec(target, clean.length >= 3 ? { scoutBoundary: clean } : { scoutLines: [clean] });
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
        hookScoutMapPersistence();
        setTimeout(() => { if (typeof gisMap !== "undefined" && gisMap) gisMap.invalidateSize(true); }, 150);
      }
    }
  }, true);

  window.addEventListener("hashchange", () => {
    if (!location.hash.includes("/sandbox")) setSandboxVisible(false);
    else setSandboxVisible(true);
  });

  window.addEventListener("kiger:assumptions-updated", () => {
    if (!window.KigerAssumptions) return;
    const eff = window.KigerAssumptions.effective();
    const rowEl = document.getElementById("v8RowFt");
    const rateEl = document.getElementById("v8RoadRate");
    const utilEl = document.getElementById("v8UtilRate");
    const compEl = document.getElementById("v8CompPerAc");
    if (rowEl) rowEl.value = eff.roadRowFt;
    if (rateEl) rateEl.value = eff.roadRatePerLf;
    if (utilEl) utilEl.value = eff.utilPerLot;
    if (compEl) compEl.value = eff.compPerAc;
    if (document.getElementById("kigerV8Sandbox")) renderAll(false);
  });
  window.addEventListener("DOMContentLoaded", () => {
    relaxNumericSteps();
    ensureShell();
    setTimeout(hookScoutMapPersistence, 500);
    if (location.hash.includes("/sandbox")) setTimeout(() => setSandboxVisible(true), 200);
    else setSandboxVisible(false);
  });
})();

(function () {
  if (window.__KIGER_SB_TO_DEAL_SYNC__) return;
  window.__KIGER_SB_TO_DEAL_SYNC__ = true;

  const norm = (v) => String(v || "").replace(/^\d+\s+/, "").trim().toLowerCase();

  function syncActiveSiteBuilderToApp() {
    const sel = document.getElementById("v8DealSelect");
    const label = (sel && sel.value ? sel.value : "").trim();
    if (!label) return;

    const k = norm(label);
    const dealsList = Array.isArray(window.__KIGER_DEALS__) ? window.__KIGER_DEALS__ : (Array.isArray(window.currentDeals) ? window.currentDeals : []);
    const target = dealsList.find((d) => norm(d.name) === k || norm(d.project_id) === k || norm(d.id) === k);
    if (!target) return;

    const pid = target.project_id || target.id;
    const rows = Array.from(document.querySelectorAll("table tbody tr")).filter((tr) => /^parcel\s*\d+/i.test((tr.cells?.[0]?.textContent || "").trim()));
    if (!rows.length) return;

    const lots = rows.length;
    const acres = rows.reduce((s, tr) => s + (parseFloat(tr.cells?.[1]?.textContent) || 0), 0);
    const askEl = Array.from(document.querySelectorAll("input")).find((el) => /asking\s*price/i.test(el.previousElementSibling?.textContent || el.closest("label,div")?.textContent || ""));
    const land = askEl ? (Number(String(askEl.value).replace(/[^0-9.]/g, "")) || 0) : Number(target.desktop_land_bid || 0);

    // Fix LAND SHARE ($) display in table when Site Builder shows 0
    if (land > 0 && acres > 0) {
      rows.forEach((tr) => {
        const ac = parseFloat(tr.cells?.[1]?.textContent) || 0;
        const shareCell = tr.cells?.[2];
        if (shareCell && (shareCell.textContent.trim() === "0" || shareCell.textContent.trim() === "$0")) {
          shareCell.textContent = "$" + Math.round((ac / acres) * land).toLocaleString();
        }
      });
    }

    target.lots = lots;
    target.acres = Number(acres.toFixed(2));
    if (land > 0) target.desktop_land_bid = land;

    try {
      const cs = JSON.parse(localStorage.getItem("kiger_cost_sheet_v6") || "{}");
      cs[pid] = Object.assign({}, cs[pid] || {}, { land: land || cs[pid]?.land || 0 });
      localStorage.setItem("kiger_cost_sheet_v6", JSON.stringify(cs));
    } catch (_) {}

    if (typeof window.sb === "object" && window.sb && pid) {
      window.sb.from("projects").update({ lots, acres: Number(acres.toFixed(2)), ...(land > 0 ? { desktop_land_bid: land } : {}) }).eq("id", pid).then(() => {});
    }

    ["renderUnderwriting", "renderTable", "renderWaterfall", "renderEarnings", "renderReport"].forEach((fn) => {
      if (typeof window[fn] === "function") { try { window[fn](); } catch (_) {} }
    });
  }

  document.addEventListener("click", (e) => {
    const btn = e.target && e.target.closest("button");
    if (btn && /save\s*&\s*sync\s*to\s*deal/i.test(btn.textContent || "")) {
      setTimeout(syncActiveSiteBuilderToApp, 150);
    }
  }, true);
})();

(function () {
  if (window.__KIGER_SB_TO_DEAL_SYNC__) return;
  window.__KIGER_SB_TO_DEAL_SYNC__ = true;

  const norm = (v) => String(v || "").replace(/^\d+\s+/, "").trim().toLowerCase();

  function syncActiveSiteBuilderToApp() {
    const sel = document.getElementById("v8DealSelect");
    const label = (sel && sel.value ? sel.value : "").trim();
    if (!label) return;

    const k = norm(label);
    const dealsList = Array.isArray(window.__KIGER_DEALS__) ? window.__KIGER_DEALS__ : (Array.isArray(window.currentDeals) ? window.currentDeals : []);
    const target = dealsList.find((d) => norm(d.name) === k || norm(d.project_id) === k || norm(d.id) === k);
    if (!target) return;

    const pid = target.project_id || target.id;
    const rows = Array.from(document.querySelectorAll("table tbody tr")).filter((tr) => /^parcel\s*\d+/i.test((tr.cells?.[0]?.textContent || "").trim()));
    if (!rows.length) return;

    const lots = rows.length;
    const acres = rows.reduce((s, tr) => s + (parseFloat(tr.cells?.[1]?.textContent) || 0), 0);
    const askEl = Array.from(document.querySelectorAll("input")).find((el) => /asking\s*price/i.test(el.previousElementSibling?.textContent || el.closest("label,div")?.textContent || ""));
    const land = askEl ? (Number(String(askEl.value).replace(/[^0-9.]/g, "")) || 0) : Number(target.desktop_land_bid || 0);

    // Fix LAND SHARE ($) display in table when Site Builder shows 0
    if (land > 0 && acres > 0) {
      rows.forEach((tr) => {
        const ac = parseFloat(tr.cells?.[1]?.textContent) || 0;
        const shareCell = tr.cells?.[2];
        if (shareCell && (shareCell.textContent.trim() === "0" || shareCell.textContent.trim() === "$0")) {
          shareCell.textContent = "$" + Math.round((ac / acres) * land).toLocaleString();
        }
      });
    }

    target.lots = lots;
    target.acres = Number(acres.toFixed(2));
    if (land > 0) target.desktop_land_bid = land;

    try {
      const cs = JSON.parse(localStorage.getItem("kiger_cost_sheet_v6") || "{}");
      cs[pid] = Object.assign({}, cs[pid] || {}, { land: land || cs[pid]?.land || 0 });
      localStorage.setItem("kiger_cost_sheet_v6", JSON.stringify(cs));
    } catch (_) {}

    if (typeof window.sb === "object" && window.sb && pid) {
      window.sb.from("projects").update({ lots, acres: Number(acres.toFixed(2)), ...(land > 0 ? { desktop_land_bid: land } : {}) }).eq("id", pid).then(() => {});
    }

    ["renderUnderwriting", "renderTable", "renderWaterfall", "renderEarnings", "renderReport"].forEach((fn) => {
      if (typeof window[fn] === "function") { try { window[fn](); } catch (_) {} }
    });
  }

  document.addEventListener("click", (e) => {
    const btn = e.target && e.target.closest("button");
    if (btn && /save\s*&\s*sync\s*to\s*deal/i.test(btn.textContent || "")) {
      setTimeout(syncActiveSiteBuilderToApp, 150);
    }
  }, true);
})();

(function () {
  if (window.__KIGER_PARCEL_TRUTH_V18__) return;
  window.__KIGER_PARCEL_TRUTH_V18__ = true;

  const norm = (v) => String(v || "").replace(/^[★☆\s]+/, "").replace(/^\d+\s+/, "").trim().toLowerCase();
  const num = (v) => {
    const n = Number(String(v ?? "").replace(/[^0-9.-]/g, ""));
    return Number.isFinite(n) ? n : 0;
  };
  const money = (v) => "$" + Math.round(num(v)).toLocaleString("en-US");

  function findAskingPrice() {
    const inputs = Array.from(document.querySelectorAll("input"));
    const hit = inputs.find((el) => {
      const label = (el.getAttribute("aria-label") || el.name || el.id || el.closest("label,div")?.textContent || "").toLowerCase();
      return /asking\s*price|land\s*price|ask\s*price/.test(label);
    });
    return hit ? num(hit.value) : 0;
  }

  function findRoadCost() {
    const inputs = Array.from(document.querySelectorAll("input"));
    const hit = inputs.find((el) => {
      const label = (el.getAttribute("aria-label") || el.name || el.id || el.closest("label,div")?.textContent || "").toLowerCase();
      return /road\s*(base|paving|cost)|paving/.test(label);
    });
    return hit ? num(hit.value) : 0;
  }

  function reconcileSiteBuilder() {
    const rows = Array.from(document.querySelectorAll("table tbody tr")).filter((tr) =>
      /^parcel\s*\d+/i.test((tr.cells?.[0]?.textContent || "").trim())
    );
    if (!rows.length) return;

    const ask = findAskingPrice();
    const roadTotal = findRoadCost();
    const parcelData = rows.map((tr) => {
      const ac = Math.max(0, num(tr.cells?.[1]?.textContent));
      const exitVal = Math.max(0, num(tr.cells?.[tr.cells.length - 2]?.textContent || tr.cells?.[4]?.textContent));
      const extraWork = Math.max(0, num(tr.dataset.extraWork || 0));
      return { tr, ac, exitVal, extraWork };
    });

    const totalAcres = parcelData.reduce((s, r) => s + r.ac, 0);
    const totalExits = parcelData.reduce((s, r) => s + r.exitVal, 0);
    let totalLandShare = 0;
    let totalDevCost = 0;

    parcelData.forEach((r) => {
      const sharePct = totalAcres > 0 ? r.ac / totalAcres : 1 / parcelData.length;
      const landShare = ask * sharePct;
      const roadShare = roadTotal * sharePct;
      const devCost = landShare + roadShare + r.extraWork;
      const estProfit = r.exitVal - devCost;

      totalLandShare += landShare;
      totalDevCost += devCost;

      if (r.tr.cells[2]) r.tr.cells[2].textContent = money(landShare);
      const profitCell = r.tr.cells[r.tr.cells.length - 1];
      if (profitCell) profitCell.textContent = money(estProfit);
    });

    const netProfit = totalExits - totalDevCost;
    const sel = document.getElementById("v8DealSelect");
    const dealLabel = (sel?.value || localStorage.getItem("kiger_active_deal_v17") || "").trim();
    const dealKey = norm(dealLabel);

    const payload = {
      dealKey,
      dealLabel,
      parcelCount: rows.length,
      totalAcres: Number(totalAcres.toFixed(2)),
      askingPrice: ask,
      totalLandShare: Math.round(totalLandShare),
      roadCost: Math.round(roadTotal),
      totalDevCost: Math.round(totalDevCost),
      totalExits: Math.round(totalExits),
      netProfit: Math.round(netProfit),
      updatedAt: Date.now()
    };

    try {
      const store = JSON.parse(localStorage.getItem("kiger_parcel_truth_v18") || "{}");
      if (dealKey) store[dealKey] = payload;
      store.__latest = payload;
      localStorage.setItem("kiger_parcel_truth_v18", JSON.stringify(store));
    } catch (_) {}

    window.__KIGER_PARCEL_TRUTH__ = payload;
    window.dispatchEvent(new CustomEvent("kiger:parcel-truth-updated", { detail: payload }));
  }

  document.addEventListener("input", (e) => {
    if (e.target && e.target.closest("#sandbox-view, [data-view=\"sandbox\"], .v8-wrap")) {
      clearTimeout(window.__k18SbTimer);
      window.__k18SbTimer = setTimeout(reconcileSiteBuilder, 120);
    }
  }, true);

  window.addEventListener("hashchange", () => setTimeout(reconcileSiteBuilder, 150));
  setTimeout(reconcileSiteBuilder, 400);
})();

(function () {
  if (window.__KIGER_PUBLISH_PARCEL_TRUTH__) return;
  window.__KIGER_PUBLISH_PARCEL_TRUTH__ = true;

  const norm = (v) => String(v || "").replace(/^[★☆\s]+/, "").replace(/^\d+\s+/, "").trim().toLowerCase();
  const num = (v) => { const n = Number(String(v ?? "").replace(/[^0-9.-]/g, "")); return Number.isFinite(n) ? n : 0; };

  function publishTruth() {
    const sel = document.getElementById("v8DealSelect");
    const label = (sel?.value || "").trim();
    const rows = Array.from(document.querySelectorAll("table tbody tr")).filter((tr) =>
      /^parcel\s*\d+/i.test((tr.cells?.[0]?.textContent || "").trim())
    );
    if (!label || !rows.length) return;

    const ask = num(document.getElementById("v8AcqCost")?.value);
    const roadCost = num(document.getElementById("v8RoadCost")?.value || document.getElementById("a-road")?.value);
    const parcels = rows.map((tr) => {
      const acres = num(tr.cells?.[1]?.textContent);
      const landShare = num(tr.cells?.[2]?.textContent);
      const roadShare = num(tr.cells?.[3]?.textContent);
      const extraCost = num(tr.cells?.[4]?.textContent);
      const devCost = num(tr.cells?.[5]?.textContent);
      const exitPrice = num(tr.cells?.[6]?.querySelector("input")?.value || tr.cells?.[6]?.textContent);
      return { acres, landShare, roadShare, extraCost, devCost, exitPrice };
    });

    const totalAcres = Number(parcels.reduce((s, p) => s + p.acres, 0).toFixed(2));
    const totalLandShare = Math.round(parcels.reduce((s, p) => s + p.landShare, 0));
    const totalDevCost = Math.round(parcels.reduce((s, p) => s + p.devCost, 0));
    const totalExits = Math.round(parcels.reduce((s, p) => s + p.exitPrice, 0));
    const sellingCost = Math.round(totalExits * 0.07);
    const netProfit = totalExits - sellingCost - totalDevCost;

    const map = window.__KIGER_PARCEL_TRUTH_BY_DEAL__ || {};
    const payload = {
      label,
      key: norm(label),
      parcelCount: parcels.length,
      totalAcres,
      askingPrice: ask > 0 ? ask : totalLandShare,
      roadCost,
      totalLandShare,
      totalDevCost,
      totalExits,
      sellingCost,
      netProfit,
      updatedAt: Date.now()
    };
    map[norm(label)] = payload;
    window.__KIGER_PARCEL_TRUTH_BY_DEAL__ = map;
    try { localStorage.setItem("kiger_parcel_truth_by_deal_v19", JSON.stringify(map)); } catch (_) {}

    const deals = Array.isArray(window.currentDeals) ? window.currentDeals : (Array.isArray(window.__KIGER_DEALS__) ? window.__KIGER_DEALS__ : []);
    const match = deals.find((d) => norm(d.name) === norm(label) || norm(d.project_id) === norm(label));
    if (match) {
      match.lots = payload.parcelCount;
      match.acres = payload.totalAcres;
      match.desktop_land_bid = payload.askingPrice;
      map[norm(match.project_id)] = payload;
    }

    ["renderUnderwriting", "renderTable", "renderWaterfall", "renderEarnings", "renderReport"].forEach((fn) => {
      if (typeof window[fn] === "function") { try { window[fn](); } catch (_) {} }
    });
  }

  document.addEventListener("input", (e) => {
    if (e.target && e.target.closest("#v8Totals, [id^=\"v8\"], table")) {
      clearTimeout(window.__k19PubTimer);
      window.__k19PubTimer = setTimeout(publishTruth, 150);
    }
  }, true);
  setTimeout(publishTruth, 500);
})();
