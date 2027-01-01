(function () {
  if (window.__KIGER_MASTER_V17__) return;
  window.__KIGER_MASTER_V17__ = true;

  const APPROVED_KEY = "kiger_approved_deals_v13";
  const TOMB_KEY = "kiger_deleted_deals_v12";
  const YIELD_KEY = "kiger_site_yield_v14";
  const CUT_KEY = "kiger_ask_cut_v16";
  const CAP_KEY = "kiger_capital_mode_v15";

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
  const FAV_CHIPS = new Set(["forsyth","guilford","davie","davidson","alamance","randolph","stokes"]);

  let syncing = false;

  function norm(v) {
    return String(v || "").replace(/^\d+\s+/, "").trim().toLowerCase();
  }

  function readSet(key) {
    try {
      const a = JSON.parse(localStorage.getItem(key) || "[]");
      return new Set(Array.isArray(a) ? a.map(norm).filter(Boolean) : []);
    } catch (_) { return new Set(); }
  }

  function writeSet(key, set) {
    try { localStorage.setItem(key, JSON.stringify(Array.from(set))); } catch (_) {}
  }

  function readJson(key, fb) {
    try {
      const v = JSON.parse(localStorage.getItem(key) || "null");
      return v && typeof v === "object" ? v : fb;
    } catch (_) { return fb; }
  }

  function writeJson(key, v) {
    try { localStorage.setItem(key, JSON.stringify(v)); } catch (_) {}
  }

  function num(el) {
    if (!el) return 0;
    const raw = "value" in el ? el.value : el.textContent;
    const n = Number(String(raw || "").replace(/[^0-9.-]/g, ""));
    return Number.isFinite(n) ? n : 0;
  }

  function route() {
    const h = (location.hash || "").toLowerCase();
    for (const r of ["sandbox", "desk", "costs", "capital", "report", "assumptions", "settings", "parcel-notes"]) {
      if (h.includes("/" + r)) return r;
    }
    const active = document.querySelector("#topnav button.active, nav.topnav button.active");
    const t = (active?.getAttribute("data-tab") || active?.textContent || "").toLowerCase();
    if (t.includes("builder") || t.includes("sandbox")) return "sandbox";
    if (t.includes("underwrite")) return "desk";
    if (t.includes("cost")) return "costs";
    if (t.includes("capital")) return "capital";
    if (t.includes("memo") || t.includes("report")) return "report";
    if (t.includes("assumption")) return "assumptions";
    if (t.includes("setting")) return "settings";
    return "scout";
  }

  function visibleSection(preferredIds, fallbackKeywords) {
    for (const id of preferredIds) {
      const el = document.getElementById(id);
      if (el && el.offsetParent !== null) return el;
    }
    const vis = Array.from(document.querySelectorAll("section, [role='tabpanel'], .tab-pane, .view, main > div"))
      .filter((el) => {
        const st = getComputedStyle(el);
        return st.display !== "none" && st.visibility !== "hidden" && el.offsetHeight > 120;
      });
    for (const kw of fallbackKeywords) {
      const hit = vis.find((el) => kw.test((el.id + " " + el.className + " " + (el.dataset?.section || "")).toLowerCase()));
      if (hit) return hit;
    }
    return vis[0] || document.querySelector("main") || document.body;
  }

  function injectCss() {
    if (document.getElementById("k17Css")) return;
    const s = document.createElement("style");
    s.id = "k17Css";
    s.textContent = `
      #k14ParcelNotesPanel, #k15ParcelNotesTabView, #k15LandSensitivity, #k15LinkImporter,
      #k16UrlImport, #k16AskCutBox, #k16CapBox,
      #v8DrawStatus, #v8ClipRoadToggle, #v8DropGrid,
      [id*="mode-idle"], [class*="mode-idle"],
      [id*="unequal-topo"], [class*="unequal-topo"],
      [id*="base-util"], [data-testid*="base-util"],
      [id*="comp-per-ac"], [data-testid*="comp-per-ac"] {
        display: none !important;
      }
      button[id*="pull"], button[class*="pull"] {
        background: #0f2342 !important;
        color: #ffffff !important;
        border: 1px solid #0f2342 !important;
        border-radius: 6px !important;
      }
      .k17-card {
        margin: 10px 0;
        padding: 10px 12px;
        border: 1px solid #cbd5e1;
        border-radius: 8px;
        background: #f8fafc;
        color: #0f172a;
      }
      .k17-card input, .k17-card select {
        background: #ffffff;
        color: #0f172a;
        border: 1px solid #94a3b8;
        border-radius: 6px;
        padding: 5px 8px;
      }
      .k17-card button {
        background: #0f2342;
        color: #ffffff;
        border: 1px solid #0f2342;
        border-radius: 6px;
        padding: 5px 10px;
        font-weight: 600;
        cursor: pointer;
      }
      .k17-verdict-soft {
        background: #fef2f2 !important;
        color: #7f1d1d !important;
        border: 1px solid #fca5a5 !important;
        border-radius: 6px !important;
        padding: 4px 8px !important;
        font-weight: 700 !important;
      }
      table[id*="cost"] td, table[id*="cost"] th {
        color: #0f172a;
        vertical-align: middle;
        padding: 6px 8px;
      }
      [data-panel="settings"], #settings-panel, #assumptions-settings {
        background: #ffffff !important;
        color: #0f172a !important;
      }
      [data-panel="settings"] *, #settings-panel * { color: #0f172a !important; }
    `;
    document.head.appendChild(s);
  }

  function scrubGlobalJunk() {
    document.querySelectorAll("button, a, h1, h2, h3, label, span").forEach((el) => {
      if (el.children.length > 0) return;
      const t = (el.textContent || "").trim();
      if (/1\.5\s*sandbox\s*(lite)?/i.test(t)) {
        el.textContent = t.replace(/1\.5\s*sandbox\s*(lite)?/i, "Site Builder");
      }
      if (/mece\s*parcel\s*notes|shared\s*parcel\s*notes|approved\s*lot\s*yields|no\s*auto\s*1\.5/i.test(t)) {
        const box = el.closest("section, div, p") || el;
        if (!["BODY", "MAIN"].includes(box.tagName)) box.remove();
      }
      const hdr = t.match(/Total Dev:\s*\$([0-9,]+)\s*\|\s*Total Exit:\s*\$([0-9,]+)\s*\|\s*Net:\s*-?\$[0-9,]+/i);
      if (hdr) {
        const net = Number(hdr[2].replace(/,/g, "")) - Number(hdr[1].replace(/,/g, ""));
        const fmt = (net < 0 ? "-$" : "$") + Math.abs(Math.round(net)).toLocaleString();
        const next = t.replace(/Net:\s*-?\$[0-9,]+/i, "Net: " + fmt);
        if (next !== t) el.textContent = next;
      }
      if (/\bPASS\b/i.test(t)) {
        const host = el.closest(".card, section, tr, .memo-banner, [data-uw-panel], article");
        const blob = host ? host.textContent || "" : "";
        if (/-\$[0-9,]+|-\d+(\.\d+)?%|\bALL-IN BASIS\s*\$0\b/i.test(blob)) {
          el.textContent = t.replace(/\bPASS\b/gi, "FAIL / HOLD");
          el.classList.add("k17-verdict-soft");
        }
      }
    });

    document.querySelectorAll(".k12-row-del").forEach((btn) => {
      const tr = btn.closest("tr");
      const txt = (tr?.textContent || "").toLowerCase();
      if (/stone|pipe|asphalt|diesel|silt|trench|lumber|grading|clearing|soft|carry|conting|permit|survey/.test(txt)) {
        btn.remove();
      }
    });

    document.querySelectorAll("input").forEach((inp) => {
      const raw = String(inp.value || "").replace(/[^0-9]/g, "");
      if (raw === "2999000" || raw === "2960300") {
        inp.value = "";
        inp.placeholder = "Enter ask ($)";
      }
    });

    document.querySelectorAll("input[type='checkbox']").forEach((cb) => {
      const lbl = (cb.closest("label")?.textContent || cb.id || "").toLowerCase();
      if (/auto\s*yield|auto-subdivide/.test(lbl) && cb.checked) cb.checked = false;
    });

    document.querySelectorAll("button, a, .chip, .pill").forEach((el) => {
      if (el.closest("#topnav, nav.topnav, .k17-card")) return;
      const t = (el.textContent || "").trim().toLowerCase().replace(/\s+county$/, "");
      if (FAV_CHIPS.has(t)) el.style.display = "none";
    });

    const settingsBtns = Array.from(document.querySelectorAll("button, a")).filter((el) =>
      /company\s*(and\s*)?buy\s*box|county\s*baseline\s*comps/i.test((el.textContent || "").trim())
    );
    if (settingsBtns.length > 1) {
      settingsBtns.slice(1).forEach((el) => el.remove());
      settingsBtns[0].textContent = "Organization & County Settings";
    }

    const sel = document.getElementById("v8DealSelect");
    if (sel) {
      const tombs = readSet(TOMB_KEY);
      const approved = readSet(APPROVED_KEY);
      const seen = new Set();
      Array.from(sel.options).forEach((opt) => {
        const label = (opt.textContent || opt.value || "").trim();
        const key = norm(label);
        const isJunk = !key || COUNTIES.has(key) || /^[0-9,.\s$%-]+$/.test(label) || /^(no estimates|needs audit|in progress|active deal|no notes\.?)$/i.test(label);
        if (isJunk || tombs.has(key) || seen.has(key)) {
          opt.remove();
          return;
        }
        seen.add(key);
        const allowed = approved.size === 0 || approved.has(key);
        opt.hidden = !allowed;
        opt.disabled = !allowed;
      });
    }
  }

  function mountRouteControls(cur) {
    // 1. Listing Link / URL Import strictly on Scout
    let urlBox = document.getElementById("k17UrlImport");
    if (cur === "scout") {
      const host = visibleSection(["scout-view", "global-deal"], [/scout/]);
      if (!urlBox) {
        urlBox = document.createElement("div");
        urlBox.id = "k17UrlImport";
        urlBox.className = "k17-card";
        urlBox.innerHTML = `
          <strong>Listing Link / URL Import</strong>
          <div style="display:flex;gap:8px;margin-top:6px;flex-wrap:wrap;">
            <input id="k17UrlInput" type="url" placeholder="Paste Zillow, Land.com, LandWatch, Crexi, or LoopNet URL..." style="flex:1;min-width:240px;">
            <button id="k17UrlBtn" type="button">Import URL</button>
            <span id="k17UrlMsg" style="font-size:12px;align-self:center;color:#334155;"></span>
          </div>
        `;
        urlBox.querySelector("#k17UrlBtn").addEventListener("click", () => {
          const raw = (urlBox.querySelector("#k17UrlInput").value || "").trim();
          if (!raw) return;
          try {
            const u = new URL(raw);
            const slug = decodeURIComponent(u.pathname).replace(/[-_/]+/g, " ").replace(/\b(nc|homedetails|property|lot|acres?)\b/gi, " ").trim();
            const addr = document.querySelector("#p-search, input[placeholder*='address' i]");
            if (addr && slug) { addr.value = slug.slice(0, 80); addr.dispatchEvent(new Event("input", { bubbles: true })); }
            const askMatch = raw.match(/(?:price|ask)[=_-]?([0-9]{5,8})/i);
            const ask = document.querySelector("input[id*='ask' i], input[name*='ask' i]");
            if (ask && askMatch) { ask.value = askMatch[1]; ask.dispatchEvent(new Event("input", { bubbles: true })); }
            urlBox.querySelector("#k17UrlMsg").textContent = "Imported URL hints. Enter hold, LTC, IR, and lots manually.";
          } catch (_) {
            urlBox.querySelector("#k17UrlMsg").textContent = "Enter a valid listing URL.";
          }
        });
      }
      if (urlBox.parentElement !== host) host.prepend(urlBox);
    } else if (urlBox) {
      urlBox.remove();
    }

    // 2. Asking Price Discount Scenario strictly on Site Builder
    let cutBox = document.getElementById("k17AskCutBox");
    if (cur === "sandbox") {
      const host = visibleSection(["sandbox-view", "v8Cards"], [/sandbox|builder/]);
      if (!cutBox) {
        const saved = readJson(CUT_KEY, { ask: 0, cutPct: 0 });
        cutBox = document.createElement("div");
        cutBox.id = "k17AskCutBox";
        cutBox.className = "k17-card";
        cutBox.innerHTML = `
          <strong>Asking Price Discount Scenario</strong>
          <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:6px;font-size:12px;">
            <label>Asking Price ($): <input id="k17AskInput" type="number" step="1000" value="${saved.ask || ""}" style="width:130px;"></label>
            <label>Price Cut (%): <input id="k17CutPct" type="range" min="0" max="40" step="1" value="${saved.cutPct || 0}"> <span id="k17CutLbl">${saved.cutPct || 0}%</span></label>
            <span id="k17CutOut" style="font-weight:700;color:#0f2342;"></span>
          </div>
        `;
        const recalc = () => {
          const ask = num(cutBox.querySelector("#k17AskInput")) || num(document.getElementById("a-land"));
          const pct = Number(cutBox.querySelector("#k17CutPct").value || 0);
          cutBox.querySelector("#k17CutLbl").textContent = pct + "%";
          const target = Math.max(0, ask * (1 - pct / 100));
          writeJson(CUT_KEY, { ask, cutPct: pct });
          cutBox.querySelector("#k17CutOut").textContent =
            `Target Price: $${Math.round(target).toLocaleString()} (Savings: $${Math.round(Math.max(0, ask - target)).toLocaleString()})`;
        };
        cutBox.querySelector("#k17AskInput").addEventListener("input", recalc);
        cutBox.querySelector("#k17CutPct").addEventListener("input", recalc);
        recalc();
      }
      if (cutBox.parentElement !== host) host.prepend(cutBox);
    } else if (cutBox) {
      cutBox.remove();
    }

    // 3. Capital Structure strictly on Capital
    let capBox = document.getElementById("k17CapBox");
    if (cur === "capital") {
      const host = visibleSection(["capital-view", "capital-panel", "kigerCapV9"], [/capital/]);
      if (!capBox) {
        const mode = localStorage.getItem(CAP_KEY) || "all_equity";
        capBox = document.createElement("div");
        capBox.id = "k17CapBox";
        capBox.className = "k17-card";
        capBox.innerHTML = `
          <strong>Capital Structure:</strong>
          <label style="margin-left:8px;"><input type="radio" name="k17Cap" value="all_equity" ${mode === "all_equity" ? "checked" : ""}> All-Equity / Self-Funded</label>
          <label style="margin-left:8px;"><input type="radio" name="k17Cap" value="bank_debt" ${mode === "bank_debt" ? "checked" : ""}> Self-Funded + Bank Loan</label>
          <label style="margin-left:8px;"><input type="radio" name="k17Cap" value="lp_gp" ${mode === "lp_gp" ? "checked" : ""}> LP / GP Split</label>
        `;
        const syncLp = (m) => {
          const lp = host.querySelector("[id*='lp-gp'], [class*='lp-gp'], [data-lp-gp]");
          if (lp) lp.style.display = m === "lp_gp" ? "" : "none";
        };
        syncLp(mode);
        capBox.addEventListener("change", (e) => {
          if (e.target && e.target.name === "k17Cap") {
            localStorage.setItem(CAP_KEY, e.target.value);
            syncLp(e.target.value);
          }
        });
      }
      if (capBox.parentElement !== host) host.prepend(capBox);
    } else if (capBox) {
      capBox.remove();
    }

    // 4. Underwrite ordering + soft verdict + lot sync
    if (cur === "desk") {
      const uw = document.getElementById("uw-card")?.closest("section, div");
      const pipe = document.querySelector("[id*='pipeline'], [data-section='pipeline']");
      if (uw && pipe && uw.parentElement === pipe.parentElement && (pipe.compareDocumentPosition(uw) & Node.DOCUMENT_POSITION_FOLLOWING)) {
        pipe.parentElement.appendChild(uw);
      }
      document.querySelectorAll("*").forEach((el) => {
        if (el.children.length > 0) return;
        if (/VERDICT:\s*FAIL\s*\/\s*HOLD|^FAIL\s*\/\s*HOLD$/i.test((el.textContent || "").trim())) {
          el.classList.add("k17-verdict-soft");
        }
      });
    }

    // Sync lot count from Site Builder across tabs
    const sel = document.getElementById("v8DealSelect");
    const key = norm(sel?.value);
    const yields = readJson(YIELD_KEY, {});
    const lots = Number(yields[key] || 0);
    if (lots > 0) {
      ["a-lots", "assump-lots", "uw-lots", "cost-lot-count"].forEach((id) => {
        const el = document.getElementById(id);
        if (el && "value" in el && String(el.value) !== String(lots)) {
          el.value = String(lots);
          el.dispatchEvent(new Event("change", { bubbles: true }));
        }
      });
    }
  }

  function run() {
    if (syncing) return;
    syncing = true;
    try {
      const cur = route();
      document.body.dataset.route = cur;
      injectCss();
      scrubGlobalJunk();
      mountRouteControls(cur);
    } finally {
      syncing = false;
    }
  }

  const obs = new MutationObserver(() => {
    clearTimeout(window.__K17_OBS__);
    window.__K17_OBS__ = setTimeout(run, 120);
  });

  document.addEventListener("DOMContentLoaded", () => {
    run();
    obs.observe(document.body, { childList: true, subtree: true });
  });
  window.addEventListener("hashchange", () => setTimeout(run, 120));
  setTimeout(run, 300);
})();

(function () {
  if (window.__KIGER_ZILLOW_MAP_FIX_V17__) return;
  window.__KIGER_ZILLOW_MAP_FIX_V17__ = true;

  const POLY_KEY = "kiger_scout_polygons_v17";

  function parseZillowUrl(rawUrl) {
    const u = new URL(rawUrl);
    const m = u.pathname.match(/\/homedetails\/([^/]+)\/\d+_zpid/i);
    const slug = m ? m[1] : u.pathname.split("/").filter(Boolean).pop() || "";
    const parts = slug.split("-").filter(Boolean);
    const zipMatch = slug.match(/\b(\d{5})\b/);
    const stateIdx = parts.findIndex((p) => /^(nc|sc|va|ga|tn)$/i.test(p));
    let address = slug.replace(/[-_]+/g, " ").trim();
    if (stateIdx > 1) {
      const street = parts.slice(0, stateIdx - 1).join(" ");
      const city = parts[stateIdx - 1];
      const state = parts[stateIdx].toUpperCase();
      const zip = zipMatch ? zipMatch[1] : "";
      address = `${street}, ${city}, ${state} ${zip}`.trim();
    }
    return { address, zip: zipMatch ? zipMatch[1] : "" };
  }

  function savePolygon(dealKey, lat, lon, coords) {
    try {
      const store = JSON.parse(localStorage.getItem(POLY_KEY) || "{}");
      store[dealKey || "active"] = { lat, lon, coords, updatedAt: Date.now() };
      localStorage.setItem(POLY_KEY, JSON.stringify(store));
    } catch (_) {}
  }

  function starterBox(lat, lon, delta = 0.0009) {
    return [
      [lat + delta, lon - delta],
      [lat + delta, lon + delta],
      [lat - delta, lon + delta],
      [lat - delta, lon - delta]
    ];
  }

  async function importZillowToMap(rawUrl) {
    const msg = document.getElementById("k17UrlMsg");
    const parsed = parseZillowUrl(rawUrl);
    const addrInput = document.querySelector("#p-search, input[placeholder*='address' i]");
    if (addrInput && parsed.address) {
      addrInput.value = parsed.address;
      addrInput.dispatchEvent(new Event("input", { bubbles: true }));
      addrInput.dispatchEvent(new Event("change", { bubbles: true }));
    }

    if (msg) msg.textContent = `Geocoding "${parsed.address}"...`;

    const q = encodeURIComponent(parsed.address);
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q=${q}`, {
      headers: { Accept: "application/json" }
    });
    const rows = await res.json();
    if (!Array.isArray(rows) || !rows.length) {
      if (msg) msg.textContent = "Address filled, but geocoder could not pin coordinates. Click map to draw.";
      return;
    }

    const lat = Number(rows[0].lat);
    const lon = Number(rows[0].lon);
    window.lastLatLng = [lat, lon];

    const map = window.gisMap || window.map || null;
    if (map && typeof map.setView === "function") {
      map.setView([lat, lon], 17);
    }

    const coords = starterBox(lat, lon);
    const sel = document.getElementById("v8DealSelect");
    const dealKey = String(sel?.value || parsed.address || "active").trim().toLowerCase();
    savePolygon(dealKey, lat, lon, coords);

    if (map && typeof L !== "undefined" && L.polygon) {
      if (window.__k17ZillowPoly) {
        try { map.removeLayer(window.__k17ZillowPoly); } catch (_) {}
      }
      window.__k17ZillowPoly = L.polygon(coords, { color: "#0f2342", weight: 2, dashArray: "6 4", fillOpacity: 0.12 }).addTo(map);
      if (typeof window.renderBufferRings === "function") {
        try { window.renderBufferRings(); } catch (_) {}
      }
    }

    if (typeof window.geocodeAddress === "function") {
      try { window.geocodeAddress(parsed.address); } catch (_) {}
    }

    if (msg) msg.textContent = `Pinned ${lat.toFixed(5)}, ${lon.toFixed(5)} & dropped starter parcel box. Drag/redraw lines as needed.`;
  }

  function wireImporter() {
    const btn = document.getElementById("k17UrlBtn");
    const inp = document.getElementById("k17UrlInput");
    if (!btn || !inp || btn.__k17MapWired) return;
    btn.__k17MapWired = true;
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      const raw = (inp.value || "").trim();
      if (!raw) return;
      importZillowToMap(raw).catch(() => {
        const msg = document.getElementById("k17UrlMsg");
        if (msg) msg.textContent = "Geocoder lookup failed. Enter address manually to draw.";
      });
    }, true);
  }

  document.addEventListener("DOMContentLoaded", () => setTimeout(wireImporter, 250));
  window.addEventListener("hashchange", () => setTimeout(wireImporter, 250));
  setInterval(wireImporter, 1200);
})();

(function () {
  if (window.__KIGER_LAND_COST_GUARD_V17__) return;
  window.__KIGER_LAND_COST_GUARD_V17__ = true;

  function findLandInput() {
    return document.querySelector("#a-land, input[id*='land-cost' i], input[name*='land_cost' i], input[id*='ask' i]");
  }

  document.addEventListener("input", (e) => {
    const el = findLandInput();
    if (!el || e.target !== el) return;
    el.dataset.k17UserEdited = el.value.trim() === "" ? "cleared" : "manual";
  }, true);

  setInterval(() => {
    const el = findLandInput();
    if (!el) return;
    if (el.dataset.k17UserEdited === "cleared" && el.value.trim() !== "") {
      el.value = "";
    }
  }, 400);
})();
