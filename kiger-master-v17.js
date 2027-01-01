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

(function () {
  if (window.__KIGER_V17_FINAL_PASS__) return;
  window.__KIGER_V17_FINAL_PASS__ = true;

  const ASK_KEY = "kiger_scout_ask_v17";
  const CUT_KEY = "kiger_ask_cut_v16";
  const CAP_KEY = "kiger_capital_mode_v15";
  const CUSTOM_COST_KEY = "kiger_custom_costs_v17";
  const POLY_KEY = "kiger_scout_polygons_v17";
  const BAD_SEEDS = new Set(["2992300", "2999000", "2960300"]);

  function readJson(key, fb) {
    try {
      const v = JSON.parse(localStorage.getItem(key) || "null");
      return v && typeof v === "object" ? v : fb;
    } catch (_) { return fb; }
  }

  function writeJson(key, v) {
    try { localStorage.setItem(key, JSON.stringify(v)); } catch (_) {}
  }

  function digits(v) {
    return String(v || "").replace(/[^0-9.-]/g, "");
  }

  function findHardLotInput() {
    const inputs = Array.from(document.querySelectorAll("input, select"));
    return inputs.find((el) => {
      const meta = ((el.id || "") + " " + (el.name || "") + " " + (el.placeholder || "") + " " + (el.closest("label")?.textContent || "")).toLowerCase();
      return /hard\s*\/?\s*lot|lot\s*dollar|hard_lot/.test(meta);
    }) || null;
  }

  function scrubSeedAndBindAsk() {
    const hardLot = findHardLotInput();
    if (hardLot && !hardLot.dataset.k17Touched) {
      const clean = digits(hardLot.value).replace(/[^0-9]/g, "");
      if (BAD_SEEDS.has(clean)) {
        hardLot.value = "";
        hardLot.placeholder = "";
        hardLot.dataset.k17Cleared = "1";
        hardLot.dispatchEvent(new Event("input", { bubbles: true }));
      }
    }

    document.querySelectorAll("input").forEach((inp) => {
      const clean = digits(inp.value).replace(/[^0-9]/g, "");
      if (BAD_SEEDS.has(clean) && !inp.dataset.k17Touched) {
        inp.value = "";
        inp.placeholder = "";
        inp.dataset.k17Cleared = "1";
      }
    });

    if (hardLot && !hardLot.__k17AskBound) {
      hardLot.__k17AskBound = true;
      hardLot.addEventListener("input", () => {
        hardLot.dataset.k17Touched = "1";
        hardLot.dataset.k17Cleared = hardLot.value.trim() === "" ? "1" : "";
        const val = Number(digits(hardLot.value)) || 0;
        localStorage.setItem(ASK_KEY, String(val));
        syncSiteBuilderLandShare();
      });
    }
  }

  function syncSiteBuilderLandShare() {
    const cutBox = document.getElementById("k17AskCutBox");
    if (!cutBox) return;

    const hardLot = findHardLotInput();
    const scoutAsk = hardLot && hardLot.dataset.k17Cleared === "1"
      ? 0
      : (Number(digits(hardLot?.value)) || Number(localStorage.getItem(ASK_KEY) || 0) || 0);

    const askInput = cutBox.querySelector("#k17AskInput");
    const cutPctEl = cutBox.querySelector("#k17CutPct");
    const outEl = cutBox.querySelector("#k17CutOut");
    if (!askInput || !cutPctEl || !outEl) return;

    if (!askInput.dataset.k17Manual && scoutAsk > 0 && Number(askInput.value || 0) !== scoutAsk) {
      askInput.value = String(scoutAsk);
    }

    const ask = Number(askInput.value || 0) || 0;
    const pct = Number(cutPctEl.value || 0) || 0;
    const netLand = Math.max(0, ask * (1 - pct / 100));
    writeJson(CUT_KEY, { ask, cutPct: pct, netLand });

    const parcelEls = Array.from(document.querySelectorAll("#v8Cards [data-parcel], #v8Cards .v8-parcel-card, #v8Cards tr"));
    const shares = parcelEls.map((el, i) => {
      const pctInput = el.querySelector("input[data-share-pct], input[id*='share' i]");
      const rawPct = pctInput ? Number(digits(pctInput.value)) : NaN;
      return { label: `Parcel ${i + 1}`, pct: Number.isFinite(rawPct) && rawPct > 0 ? rawPct : null };
    });

    const explicitSum = shares.reduce((s, x) => s + (x.pct || 0), 0);
    const alloc = shares.length
      ? shares.map((x) => {
          const w = explicitSum > 0 ? (x.pct || 0) / explicitSum : 1 / shares.length;
          return `${x.label}: $${Math.round(netLand * w).toLocaleString()}`;
        }).join(" | ")
      : "No parcels built yet";

    outEl.textContent = `Target: $${Math.round(netLand).toLocaleString()} (Saved: $${Math.round(ask - netLand).toLocaleString()}) | Share: ${alloc}`;
  }

  function fixUnderwriteLayoutAndDropTopoTab() {
    document.querySelectorAll("button, a, [role='tab'], section, .card, .panel").forEach((el) => {
      const head = (el.querySelector?.("h1, h2, h3, h4, .title")?.textContent || el.textContent || "").trim();
      if (/tier(ed)?\s*lot\s*exit\s*pricing.*unequal\s*topography/i.test(head) && head.length < 180) {
        if (el.tagName === "BUTTON" || el.tagName === "A" || el.getAttribute("role") === "tab") {
          el.style.display = "none";
        } else if (!el.id || el.id !== "uw-card") {
          el.style.display = "none";
        }
      }
    });

    const uwCard = document.getElementById("uw-card");
    const pipeline = document.querySelector("[id*='pipeline'], [data-section='pipeline']");
    const switcher = document.querySelector("#uw-deal-select, [id*='active-deal-switch'], [data-role='active-deal-switcher']");
    const verdict = Array.from(document.querySelectorAll("#uw-card *")).find((el) => /verdict/i.test(el.textContent || ""));

    if (pipeline && switcher && pipeline.parentElement === switcher.parentElement) {
      pipeline.insertAdjacentElement("afterend", switcher);
    }
    if (uwCard && switcher && verdict && verdict.parentElement) {
      verdict.parentElement.insertAdjacentElement("beforebegin", switcher);
    }
  }

  function mountCostsOtherLedger() {
    if (document.getElementById("k17OtherCostsBox")) return;
    const anchor = Array.from(document.querySelectorAll("section, .card, div")).find((el) =>
      /itemized\s*cost\s*sheets|ledger\s*variance/i.test((el.textContent || "").slice(0, 180))
    );
    if (!anchor) return;

    const rows = readJson(CUSTOM_COST_KEY, []);
    const box = document.createElement("div");
    box.id = "k17OtherCostsBox";
    box.className = "k17-card";
    box.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
        <strong>Other / Custom Line Items</strong>
        <button id="k17AddOtherCost" type="button">+ Add Line Item</button>
      </div>
      <div id="k17OtherCostRows" style="margin-top:8px;display:flex;flex-direction:column;gap:6px;"></div>
    `;
    anchor.insertAdjacentElement("afterend", box);

    const listEl = box.querySelector("#k17OtherCostRows");
    const render = (items) => {
      listEl.innerHTML = "";
      items.forEach((it, idx) => {
        const row = document.createElement("div");
        row.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;align-items:center;";
        row.innerHTML = `
          <input class="oc-name" placeholder="Item (e.g., rock hammer, stream culvert)" value="${it.name || ""}" style="flex:1;min-width:160px;">
          <input class="oc-amt" type="number" step="100" placeholder="Cost ($)" value="${it.amount || ""}" style="width:120px;">
          <input class="oc-note" placeholder="Notes" value="${it.note || ""}" style="flex:1;min-width:160px;">
          <button type="button" class="oc-del">Delete</button>
        `;
        row.querySelector(".oc-del").addEventListener("click", () => {
          const next = items.filter((_, i) => i !== idx);
          writeJson(CUSTOM_COST_KEY, next);
          render(next);
        });
        row.querySelectorAll("input").forEach((inp) => {
          inp.addEventListener("input", () => {
            const next = Array.from(listEl.children).map((r) => ({
              name: r.querySelector(".oc-name").value,
              amount: r.querySelector(".oc-amt").value,
              note: r.querySelector(".oc-note").value
            }));
            writeJson(CUSTOM_COST_KEY, next);
          });
        });
        listEl.appendChild(row);
      });
    };
    render(Array.isArray(rows) ? rows : []);

    box.querySelector("#k17AddOtherCost").addEventListener("click", () => {
      const cur = readJson(CUSTOM_COST_KEY, []);
      const next = Array.isArray(cur) ? cur.concat([{ name: "", amount: "", note: "" }]) : [{ name: "", amount: "", note: "" }];
      writeJson(CUSTOM_COST_KEY, next);
      render(next);
    });
  }

  function enforceCapitalInterfaces() {
    const mode = localStorage.getItem(CAP_KEY) || "all_equity";
    const capHost = document.getElementById("k17CapBox")?.parentElement || document.querySelector("[data-section='capital'], #capital-panel, #kigerCapV9");
    if (!capHost) return;

    const lpPanels = capHost.querySelectorAll("[id*='lp-gp'], [class*='lp-gp'], [data-lp-gp], [id*='waterfall'], [class*='waterfall']");
    const debtPanels = capHost.querySelectorAll("[id*='loan'], [class*='loan'], [id*='debt'], [class*='debt'], [data-debt]");

    lpPanels.forEach((el) => {
      if (el.closest("#k17CapBox")) return;
      el.style.display = mode === "lp_gp_loan" || mode === "lp_gp" ? "" : "none";
    });
    debtPanels.forEach((el) => {
      if (el.closest("#k17CapBox")) return;
      el.style.display = mode === "all_equity" ? "none" : "";
    });
  }

  function bridgeUrlImportToSandbox() {
    const origDispatch = window.dispatchEvent.bind(window);
    window.addEventListener("message", (ev) => {
      if (ev.data && ev.data.type === "kiger_parcel_polygon") {
        const store = readJson(POLY_KEY, {});
        store.latest = ev.data.payload;
        writeJson(POLY_KEY, store);
      }
    });
    origDispatch(new CustomEvent("kiger:ready"));
  }

  function tick() {
    scrubSeedAndBindAsk();
    syncSiteBuilderLandShare();
    fixUnderwriteLayoutAndDropTopoTab();
    mountCostsOtherLedger();
    enforceCapitalInterfaces();
  }

  bridgeUrlImportToSandbox();
  setInterval(tick, 500);
  document.addEventListener("DOMContentLoaded", () => setTimeout(tick, 200));
  window.addEventListener("hashchange", () => setTimeout(tick, 200));
})();

(function () {
  if (window.__KIGER_V17_CONGRUENCE_PASS__) return;
  window.__KIGER_V17_CONGRUENCE_PASS__ = true;

  const ACTIVE_DEAL_KEY = "kiger_active_deal_v17";
  const ASK_MAP_KEY = "kiger_scout_ask_by_deal_v17";
  const CUT_MAP_KEY = "kiger_ask_cut_by_deal_v17";
  const CUSTOM_COST_MAP_KEY = "kiger_custom_costs_by_deal_v17";
  const CAP_MAP_KEY = "kiger_capital_mode_by_deal_v17";
  const POLY_KEY = "kiger_scout_polygons_v17";

  function normDeal(v) {
    return String(v || "").replace(/^\d+\s+/, "").trim().toLowerCase();
  }

  function readMap(key) {
    try {
      const v = JSON.parse(localStorage.getItem(key) || "{}");
      return v && typeof v === "object" ? v : {};
    } catch (_) { return {}; }
  }

  function writeMap(key, map) {
    try { localStorage.setItem(key, JSON.stringify(map)); } catch (_) {}
  }

  function getActiveDealKey() {
    const sel = document.getElementById("v8DealSelect");
    const fromSel = normDeal(sel?.value);
    if (fromSel) return fromSel;
    const fromStore = normDeal(localStorage.getItem(ACTIVE_DEAL_KEY));
    if (fromStore) return fromStore;
    const addr = normDeal(document.querySelector("#p-search")?.value);
    return addr || "default-deal";
  }

  function broadcastActiveDeal(dealKey, source) {
    if (!dealKey) return;
    localStorage.setItem(ACTIVE_DEAL_KEY, dealKey);
    const sel = document.getElementById("v8DealSelect");
    if (sel) {
      const match = Array.from(sel.options).find((o) => normDeal(o.value || o.textContent) === dealKey);
      if (match && sel.value !== match.value) {
        sel.value = match.value;
        sel.dispatchEvent(new Event("change", { bubbles: true }));
      }
    }
    document.querySelectorAll("select[id*='deal' i], select[data-role='deal-select']").forEach((s) => {
      if (s === sel) return;
      const match = Array.from(s.options).find((o) => normDeal(o.value || o.textContent) === dealKey);
      if (match && s.value !== match.value) {
        s.value = match.value;
        s.dispatchEvent(new Event("change", { bubbles: true }));
      }
    });
    if (window.KigerStoreV7 && typeof window.KigerStoreV7.setActive === "function") {
      try { window.KigerStoreV7.setActive(dealKey); } catch (_) {}
    }
    window.dispatchEvent(new CustomEvent("kiger:deal-changed", { detail: { dealKey, source } }));
  }

  function triggerLocate(address) {
    const locateBtn = Array.from(document.querySelectorAll("button")).find((b) =>
      /locate|find\s*on\s*map|geocode|search\s*address/i.test((b.textContent || "").trim())
    );
    if (locateBtn) locateBtn.click();
    if (typeof window.geocodeAddress === "function") {
      try { window.geocodeAddress(address); } catch (_) {}
    }
    if (typeof window.locateAddress === "function") {
      try { window.locateAddress(address); } catch (_) {}
    }
  }

  async function importListingUrlFull(rawUrl) {
    const msg = document.getElementById("k17UrlMsg");
    const u = new URL(rawUrl);
    const slug = decodeURIComponent(u.pathname).replace(/[-_/]+/g, " ");
    const m = u.pathname.match(/\/homedetails\/([^/]+)\/\d+_zpid/i);
    const parts = (m ? m[1] : slug).split(/[\s-_]+/).filter(Boolean);
    const zipMatch = slug.match(/\b(\d{5})\b/);
    const stateIdx = parts.findIndex((p) => /^(nc|sc|va|ga|tn)$/i.test(p));
    let address = slug.replace(/\b(homedetails|property|lot|acres?)\b/gi, " ").trim();
    if (stateIdx > 1) {
      address = `${parts.slice(0, stateIdx - 1).join(" ")}, ${parts[stateIdx - 1]}, ${parts[stateIdx].toUpperCase()} ${zipMatch ? zipMatch[1] : ""}`.trim();
    }

    const addrInput = document.querySelector("#p-search, input[placeholder*='address' i]");
    if (addrInput && address) {
      addrInput.value = address;
      addrInput.dispatchEvent(new Event("input", { bubbles: true }));
      addrInput.dispatchEvent(new Event("change", { bubbles: true }));
    }

    const acMatch = rawUrl.match(/([0-9]+(?:\.[0-9]+)?)[_-]?acres?/i);
    const acInput = document.querySelector("#d-acres, input[id*='acre' i], input[name*='acre' i]");
    if (acInput && acMatch) {
      acInput.value = acMatch[1];
      acInput.dispatchEvent(new Event("input", { bubbles: true }));
    }

    const askMatch = rawUrl.match(/(?:price|ask)[=_-]?([0-9]{5,8})/i);
    const askInput = document.querySelector("#a-land, input[id*='ask' i], input[name*='ask' i]");
    const dealKey = normDeal(address) || getActiveDealKey();
    if (askInput && askMatch) {
      askInput.value = askMatch[1];
      askInput.dataset.k17Touched = "1";
      askInput.dataset.k17Cleared = "";
      askInput.dispatchEvent(new Event("input", { bubbles: true }));
      const askMap = readMap(ASK_MAP_KEY);
      askMap[dealKey] = Number(askMatch[1]);
      writeMap(ASK_MAP_KEY, askMap);
    }

    broadcastActiveDeal(dealKey, "url-import");
    triggerLocate(address);

    if (msg) msg.textContent = `Locating "${address}"...`;
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q=${encodeURIComponent(address)}`, {
      headers: { Accept: "application/json" }
    });
    const rows = await res.json();
    if (Array.isArray(rows) && rows.length) {
      const lat = Number(rows[0].lat);
      const lon = Number(rows[0].lon);
      window.lastLatLng = [lat, lon];
      const map = window.gisMap || window.map || null;
      if (map && typeof map.setView === "function") map.setView([lat, lon], 17);
      const d = 0.0008;
      const coords = [[lat + d, lon - d], [lat + d, lon + d], [lat - d, lon + d], [lat - d, lon - d]];
      const polyStore = readMap(POLY_KEY);
      polyStore[dealKey] = { lat, lon, coords, address, updatedAt: Date.now() };
      polyStore.latest = polyStore[dealKey];
      writeMap(POLY_KEY, polyStore);
      if (map && typeof L !== "undefined" && L.polygon) {
        if (window.__k17ZillowPoly) { try { map.removeLayer(window.__k17ZillowPoly); } catch (_) {} }
        window.__k17ZillowPoly = L.polygon(coords, { color: "#0f2342", weight: 2, dashArray: "6 4", fillOpacity: 0.12 }).addTo(map);
      }
      window.dispatchEvent(new CustomEvent("kiger:parcel-imported", { detail: polyStore[dealKey] }));
      if (msg) msg.textContent = `Pinned ${lat.toFixed(5)}, ${lon.toFixed(5)} — ready to draw/adjust lines.`;
    } else if (msg) {
      msg.textContent = "Address placed; click map or draw tool to pin lines manually.";
    }
  }

  function bindUrlButton() {
    const btn = document.getElementById("k17UrlBtn");
    const inp = document.getElementById("k17UrlInput");
    if (!btn || !inp || btn.__k17FullWired) return;
    btn.__k17FullWired = true;
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      const raw = (inp.value || "").trim();
      if (!raw) return;
      importListingUrlFull(raw).catch(() => {
        const msg = document.getElementById("k17UrlMsg");
        if (msg) msg.textContent = "Lookup failed; enter address/acres/ask manually.";
      });
    }, true);
  }

  function syncPerDealValues() {
    const dealKey = getActiveDealKey();
    const askMap = readMap(ASK_MAP_KEY);
    const cutMap = readMap(CUT_MAP_KEY);
    const costMap = readMap(CUSTOM_COST_MAP_KEY);
    const capMap = readMap(CAP_MAP_KEY);

    const cutBox = document.getElementById("k17AskCutBox");
    if (cutBox) {
      const askInput = cutBox.querySelector("#k17AskInput");
      const cutPctEl = cutBox.querySelector("#k17CutPct");
      const outEl = cutBox.querySelector("#k17CutOut");
      const savedCut = cutMap[dealKey] || { ask: askMap[dealKey] || 0, cutPct: 0 };
      if (askInput && document.activeElement !== askInput && !askInput.dataset.k17DealBound) {
        askInput.value = savedCut.ask ? String(savedCut.ask) : "";
      }
      if (cutPctEl && document.activeElement !== cutPctEl) {
        cutPctEl.value = String(savedCut.cutPct || 0);
      }
      if (askInput && !askInput.__k17DealSave) {
        askInput.__k17DealSave = true;
        askInput.addEventListener("input", () => {
          const k = getActiveDealKey();
          const curMap = readMap(CUT_MAP_KEY);
          const pct = Number(cutPctEl?.value || 0);
          const ask = Number(askInput.value || 0);
          curMap[k] = { ask, cutPct: pct, netLand: Math.max(0, ask * (1 - pct / 100)) };
          writeMap(CUT_MAP_KEY, curMap);
        });
      }
      if (outEl) {
        const ask = Number(askInput?.value || 0);
        const pct = Number(cutPctEl?.value || 0);
        const netLand = Math.max(0, ask * (1 - pct / 100));
        outEl.textContent = `[${dealKey}] Target: $${Math.round(netLand).toLocaleString()} (Saved: $${Math.round(ask - netLand).toLocaleString()})`;
      }
    }

    // Tally Other / Custom Line Items into Costs & Bids total readout
    const otherBox = document.getElementById("k17OtherCostsBox");
    if (otherBox) {
      const rows = Array.isArray(costMap[dealKey]) ? costMap[dealKey] : [];
      const totalOther = rows.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
      let tallyEl = otherBox.querySelector("#k17OtherTally");
      if (!tallyEl) {
        tallyEl = document.createElement("div");
        tallyEl.id = "k17OtherTally";
        tallyEl.style.cssText = "margin-top:8px;font-weight:700;color:#0f2342;font-size:12px;";
        otherBox.appendChild(tallyEl);
      }
      tallyEl.textContent = `Custom Line Items Total (${dealKey}): $${Math.round(totalOther).toLocaleString()}`;
    }

    // Capital mode per deal + visible interface switching
    const capBox = document.getElementById("k17CapBox");
    const mode = capMap[dealKey] || localStorage.getItem("kiger_capital_mode_v15") || "all_equity";
    if (capBox) {
      const radio = capBox.querySelector(`input[name="k17Cap"][value="${mode}"]`);
      if (radio && !radio.checked) radio.checked = true;
      if (!capBox.__k17DealCap) {
        capBox.__k17DealCap = true;
        capBox.addEventListener("change", (e) => {
          if (!e.target || e.target.name !== "k17Cap") return;
          const k = getActiveDealKey();
          const m = readMap(CAP_MAP_KEY);
          m[k] = e.target.value;
          writeMap(CAP_MAP_KEY, m);
          localStorage.setItem("kiger_capital_mode_v15", e.target.value);
          applyCapitalModePanels(e.target.value);
        });
      }
    }
    applyCapitalModePanels(mode);
  }

  function applyCapitalModePanels(mode) {
    const capHost = document.getElementById("k17CapBox")?.parentElement || document.querySelector("[data-section='capital'], #capital-panel, #kigerCapV9");
    if (!capHost) return;
    const isEquityOnly = mode === "all_equity";
    const isLpGp = mode === "lp_gp" || mode === "lp_gp_loan";

    capHost.querySelectorAll("[id*='lp-gp'], [class*='lp-gp'], [data-lp-gp], [id*='waterfall'], [class*='waterfall']").forEach((el) => {
      if (el.closest("#k17CapBox")) return;
      el.style.display = isLpGp ? "" : "none";
    });
    capHost.querySelectorAll("[id*='loan'], [class*='loan'], [id*='debt'], [class*='debt'], [data-debt]").forEach((el) => {
      if (el.closest("#k17CapBox")) return;
      el.style.display = isEquityOnly ? "none" : "";
    });
  }

  document.addEventListener("change", (e) => {
    if (e.target && (e.target.id === "v8DealSelect" || /deal/i.test(e.target.id || ""))) {
      broadcastActiveDeal(normDeal(e.target.value), "select-change");
      setTimeout(syncPerDealValues, 80);
    }
  }, true);

  setInterval(() => {
    bindUrlButton();
    syncPerDealValues();
  }, 600);
})();

(function () {
  if (window.__KIGER_HARD_DELETE_V17__) return;
  window.__KIGER_HARD_DELETE_V17__ = true;

  const TOMB_KEY = "kiger_deleted_deals_v12";
  const MAP_KEYS = [
    "kiger_scout_ask_by_deal_v17",
    "kiger_ask_cut_by_deal_v16",
    "kiger_custom_costs_by_deal_v17",
    "kiger_capital_mode_by_deal_v17",
    "kiger_scout_polygons_v17",
    "kiger_parcel_notes_v14",
    "kiger_site_yield_v14"
  ];

  const norm = (v) => String(v || "").replace(/^\d+\s+/, "").trim().toLowerCase();

  window.deleteKigerDeal = async function deleteKigerDeal(dealNameOrId) {
    const target = norm(dealNameOrId);
    if (!target) return false;

    // 1. Record tombstone so re-hydrates skip it
    try {
      const tombs = new Set(JSON.parse(localStorage.getItem(TOMB_KEY) || "[]").map(norm));
      tombs.add(target);
      localStorage.setItem(TOMB_KEY, JSON.stringify(Array.from(tombs)));
    } catch (_) {}

    // 2. Purge per-deal maps
    MAP_KEYS.forEach((key) => {
      try {
        const obj = JSON.parse(localStorage.getItem(key) || "{}");
        if (obj && typeof obj === "object") {
          Object.keys(obj).forEach((k) => {
            if (norm(k) === target) delete obj[k];
          });
          localStorage.setItem(key, JSON.stringify(obj));
        }
      } catch (_) {}
    });

    // 3. Remove from KigerStoreV7 if present
    try {
      if (window.KigerStoreV7 && typeof window.KigerStoreV7.removeDeal === "function") {
        await window.KigerStoreV7.removeDeal(dealNameOrId);
      }
    } catch (_) {}

    // 4. Optional Supabase projects delete if client is exposed
    try {
      const sb = window.supabaseClient || window.sb || null;
      if (sb && typeof sb.from === "function") {
        await sb.from("projects").delete().or(`project_id.eq.${dealNameOrId},name.ilike.${dealNameOrId}`);
      }
    } catch (_) {}

    // 5. Clear active key if it matched
    try {
      if (norm(localStorage.getItem("kiger_active_deal_v17")) === target) {
        localStorage.removeItem("kiger_active_deal_v17");
      }
    } catch (_) {}

    window.dispatchEvent(new CustomEvent("kiger:deal-deleted", { detail: { dealKey: target } }));
    return true;
  };
})();

(function () {
  if (window.__KIGER_DELETE_UI_V17__) return;
  window.__KIGER_DELETE_UI_V17__ = true;

  const TOMB_KEY = "kiger_deleted_deals_v12";
  const norm = (v) => String(v || "").replace(/^\d+\s+/, "").trim().toLowerCase();

  function currentDealTarget() {
    const sel = document.getElementById("v8DealSelect");
    const dealSelect = document.querySelector("#deal-select, select[id*='deal' i]");
    const activeText = (sel?.value || dealSelect?.value || localStorage.getItem("kiger_active_deal_v17") || "").trim();
    return activeText;
  }

  function pruneTombstonedDeals() {
    let tombs = new Set();
    try {
      tombs = new Set(JSON.parse(localStorage.getItem(TOMB_KEY) || "[]").map(norm));
    } catch (_) {}
    if (!tombs.size) return;

    document.querySelectorAll("select[id*='deal' i], #v8DealSelect").forEach((s) => {
      Array.from(s.options).forEach((opt) => {
        if (tombs.has(norm(opt.value || opt.textContent))) opt.remove();
      });
    });

    document.querySelectorAll("tr, [data-deal], .deal-row").forEach((row) => {
      const k = norm(row.dataset?.deal || row.textContent?.split("\n")[0]);
      if (k && tombs.has(k)) row.remove();
    });
  }

  function mountDeleteButton() {
    if (document.getElementById("k17DeleteDealBtn")) return;
    const urlBox = document.getElementById("k17UrlImport");
    const anchor = urlBox || document.getElementById("global-deal")?.closest("section, div") || document.querySelector("main");
    if (!anchor) return;

    const btn = document.createElement("button");
    btn.id = "k17DeleteDealBtn";
    btn.type = "button";
    btn.textContent = "Delete Deal";
    btn.style.cssText = "margin-left:8px;background:#7f1d1d;color:#fff;border:1px solid #7f1d1d;border-radius:6px;padding:5px 10px;font-weight:600;cursor:pointer;";

    btn.addEventListener("click", async () => {
      const target = currentDealTarget();
      if (!target) return;
      const ok = window.confirm(`Delete "${target}" from this browser and purge its saved deal maps?`);
      if (!ok) return;

      if (typeof window.deleteKigerDeal === "function") {
        await window.deleteKigerDeal(target);
      } else {
        const tombs = new Set(JSON.parse(localStorage.getItem(TOMB_KEY) || "[]").map(norm));
        tombs.add(norm(target));
        localStorage.setItem(TOMB_KEY, JSON.stringify(Array.from(tombs)));
      }
      pruneTombstonedDeals();
      if (typeof window.loadDeals === "function") {
        try { await window.loadDeals(); } catch (_) {}
      }
    });

    if (urlBox) {
      urlBox.querySelector("div")?.appendChild(btn);
    } else {
      anchor.prepend(btn);
    }
  }

  function run() {
    mountDeleteButton();
    pruneTombstonedDeals();
  }

  document.addEventListener("DOMContentLoaded", () => setTimeout(run, 200));
  window.addEventListener("hashchange", () => setTimeout(run, 200));
  window.addEventListener("kiger:deal-deleted", pruneTombstonedDeals);
  setInterval(run, 1000);
})();

(function () {
  if (window.__KIGER_DEEP_PURGE_V17__) return;
  window.__KIGER_DEEP_PURGE_V17__ = true;

  const TOMB_KEY = "kiger_deleted_deals_v12";
  const norm = (v) => String(v || "").replace(/^\d+\s+/, "").trim().toLowerCase();

  document.addEventListener("click", (e) => {
    const btn = e.target && e.target.closest && e.target.closest("#k17DeleteDealBtn");
    if (!btn) return;

    setTimeout(() => {
      const tombs = (() => {
        try { return JSON.parse(localStorage.getItem(TOMB_KEY) || "[]").map(norm); } catch (_) { return []; }
      })();
      if (!tombs.length) return;

      // Scrub any Kiger localStorage keys whose JSON or key names match the deleted deal
      Object.keys(localStorage).forEach((k) => {
        if (!/kiger/i.test(k) || k === TOMB_KEY) return;
        try {
          const raw = localStorage.getItem(k);
          if (!raw) return;
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            const filtered = parsed.filter((item) => {
              const label = typeof item === "string" ? item : (item?.name || item?.project_id || item?.id || "");
              return !tombs.includes(norm(label));
            });
            localStorage.setItem(k, JSON.stringify(filtered));
          } else if (parsed && typeof parsed === "object") {
            let changed = false;
            Object.keys(parsed).forEach((prop) => {
              const val = parsed[prop];
              const valName = val && typeof val === "object" ? (val.name || val.project_id || "") : "";
              if (tombs.includes(norm(prop)) || (valName && tombs.includes(norm(valName)))) {
                delete parsed[prop];
                changed = true;
              }
            });
            if (changed) localStorage.setItem(k, JSON.stringify(parsed));
          }
        } catch (_) {}
      });

      if (typeof window.purgeDealFromAllMaps === "function") {
        tombs.forEach((t) => { try { window.purgeDealFromAllMaps(t, t); } catch (_) {} });
      }
      if (typeof window.renderTable === "function") {
        try { window.renderTable(); } catch (_) {}
      }
    }, 150);
  }, true);
})();

(function () {
  if (window.__KIGER_SB_DELETE_V17__) return;
  window.__KIGER_SB_DELETE_V17__ = true;

  const TOMB_KEY = "kiger_deleted_deals_v12";
  const APPROVED_KEY = "kiger_approved_deals_v13";
  const MAP_KEYS = [
    "kiger_site_yield_v14",
    "kiger_scout_polygons_v17",
    "kiger_ask_cut_by_deal_v16",
    "kiger_scout_ask_by_deal_v17",
    "kiger_custom_costs_by_deal_v17",
    "kiger_capital_mode_by_deal_v17"
  ];

  const norm = (v) => String(v || "").replace(/^\d+\s+/, "").trim().toLowerCase();

  function purgeSiteBuilderDeal(rawName) {
    const target = norm(rawName);
    if (!target) return;

    try {
      const tombs = new Set(JSON.parse(localStorage.getItem(TOMB_KEY) || "[]").map(norm));
      tombs.add(target);
      localStorage.setItem(TOMB_KEY, JSON.stringify(Array.from(tombs)));
    } catch (_) {}

    try {
      const arr = JSON.parse(localStorage.getItem(APPROVED_KEY) || "[]");
      if (Array.isArray(arr)) {
        localStorage.setItem(APPROVED_KEY, JSON.stringify(arr.filter((x) => norm(x) !== target)));
      }
    } catch (_) {}

    MAP_KEYS.forEach((key) => {
      try {
        const obj = JSON.parse(localStorage.getItem(key) || "{}");
        if (obj && typeof obj === "object") {
          Object.keys(obj).forEach((k) => { if (norm(k) === target) delete obj[k]; });
          localStorage.setItem(key, JSON.stringify(obj));
        }
      } catch (_) {}
    });

    const sel = document.getElementById("v8DealSelect");
    if (sel) {
      Array.from(sel.options).forEach((opt) => {
        if (norm(opt.value || opt.textContent) === target) opt.remove();
      });
      const nextVal = sel.options[0]?.value || "";
      sel.value = nextVal;
      localStorage.setItem("kiger_active_deal_v17", norm(nextVal));
      sel.dispatchEvent(new Event("change", { bubbles: true }));
    }

    if (typeof window.deleteKigerDeal === "function") {
      try { window.deleteKigerDeal(rawName); } catch (_) {}
    }
    window.dispatchEvent(new CustomEvent("kiger:deal-deleted", { detail: { dealKey: target } }));
  }

  function mountSiteBuilderDelete() {
    const sel = document.getElementById("v8DealSelect");
    if (!sel || document.getElementById("k17SbDeleteBtn")) return;

    const btn = document.createElement("button");
    btn.id = "k17SbDeleteBtn";
    btn.type = "button";
    btn.textContent = "Delete Deal";
    btn.style.cssText = "margin-left:6px;background:#7f1d1d;color:#fff;border:1px solid #7f1d1d;border-radius:6px;padding:5px 10px;font-weight:600;cursor:pointer;";

    btn.addEventListener("click", async () => {
      const current = (sel.value || sel.options[sel.selectedIndex]?.textContent || "").trim();
      if (!current) return;
      if (!window.confirm(`Delete "${current}" from Site Builder and its local deal maps?`)) return;

      if (typeof window.deleteDeal === "function") {
        try { await window.deleteDeal(current); } catch (_) {}
      }
      purgeSiteBuilderDeal(current);
    });

    sel.insertAdjacentElement("afterend", btn);
  }

  document.addEventListener("DOMContentLoaded", () => setTimeout(mountSiteBuilderDelete, 250));
  window.addEventListener("hashchange", () => setTimeout(mountSiteBuilderDelete, 250));
  setInterval(mountSiteBuilderDelete, 1000);
})();

(function () {
  if (window.__KIGER_SB_ROSTER_SYNC_V17__) return;
  window.__KIGER_SB_ROSTER_SYNC_V17__ = true;

  const TOMB_KEY = "kiger_deleted_deals_v12";
  const APPROVED_KEY = "kiger_approved_deals_v13";
  const ACTIVE_KEY = "kiger_active_deal_v17";
  const MAP_KEYS = [
    "kiger_site_yield_v14",
    "kiger_scout_polygons_v17",
    "kiger_ask_cut_by_deal_v16",
    "kiger_scout_ask_by_deal_v17",
    "kiger_custom_costs_by_deal_v17",
    "kiger_capital_mode_by_deal_v17",
    "kiger_parcel_notes_v14"
  ];

  const norm = (v) => String(v || "").replace(/^\d+\s+/, "").trim().toLowerCase();

  function getTombstones() {
    try {
      return new Set(JSON.parse(localStorage.getItem(TOMB_KEY) || "[]").map(norm).filter(Boolean));
    } catch (_) {
      return new Set();
    }
  }

  function collectAllDeals(tombs) {
    const names = new Map();
    const add = (raw) => {
      const clean = String(raw || "").trim();
      const k = norm(clean);
      if (!k || tombs.has(k)) return;
      if (!names.has(k)) names.set(k, clean);
    };

    try {
      const approved = JSON.parse(localStorage.getItem(APPROVED_KEY) || "[]");
      if (Array.isArray(approved)) approved.forEach(add);
    } catch (_) {}

    MAP_KEYS.forEach((key) => {
      try {
        const obj = JSON.parse(localStorage.getItem(key) || "{}");
        if (obj && typeof obj === "object") Object.keys(obj).forEach(add);
      } catch (_) {}
    });

    if (Array.isArray(window.deals)) {
      window.deals.forEach((d) => add(d?.name || d?.project_id || d?.id));
    }

    const sel = document.getElementById("v8DealSelect");
    if (sel) {
      Array.from(sel.options).forEach((opt) => add(opt.value || opt.textContent));
    }

    return Array.from(names.values());
  }

  function syncSiteBuilderRoster() {
    const sel = document.getElementById("v8DealSelect");
    if (!sel) return;

    const tombs = getTombstones();
    const roster = collectAllDeals(tombs);
    if (!roster.length) return;

    try {
      localStorage.setItem(APPROVED_KEY, JSON.stringify(roster));
    } catch (_) {}

    const prevVal = sel.value;
    const existing = new Set(Array.from(sel.options).map((o) => norm(o.value || o.textContent)));

    // Remove tombstoned options
    Array.from(sel.options).forEach((opt) => {
      if (tombs.has(norm(opt.value || opt.textContent))) opt.remove();
    });

    // Add any missing deals that moved downstream
    roster.forEach((label) => {
      const k = norm(label);
      if (!existing.has(k)) {
        const opt = document.createElement("option");
        opt.value = label;
        opt.textContent = label;
        sel.appendChild(opt);
      }
    });

    const activeSaved = localStorage.getItem(ACTIVE_KEY) || "";
    const desired = prevVal || activeSaved;
    if (desired) {
      const match = Array.from(sel.options).find((o) => norm(o.value || o.textContent) === norm(desired));
      if (match && sel.value !== match.value) {
        sel.value = match.value;
      }
    }
  }

  function broadcastParcelEdit() {
    const sel = document.getElementById("v8DealSelect");
    const active = (sel?.value || localStorage.getItem(ACTIVE_KEY) || "").trim();
    if (!active) return;
    localStorage.setItem(ACTIVE_KEY, norm(active));
    window.dispatchEvent(new CustomEvent("kiger:deal-changed", { detail: { dealKey: norm(active), source: "site-builder-sync" } }));
  }

  document.addEventListener("DOMContentLoaded", () => setTimeout(syncSiteBuilderRoster, 250));
  window.addEventListener("hashchange", () => {
    setTimeout(syncSiteBuilderRoster, 120);
    setTimeout(broadcastParcelEdit, 180);
  });
  window.addEventListener("kiger:deal-deleted", () => setTimeout(syncSiteBuilderRoster, 120));
  setInterval(syncSiteBuilderRoster, 1200);
})();

(function () {
  if (window.__KIGER_VIDEO_FIX_V17__) return;
  window.__KIGER_VIDEO_FIX_V17__ = true;

  const COUNTY_NAMES = new Set([
    "alamance","alexander","alleghany","anson","ashe","avery","beaufort","bertie","bladen","brunswick",
    "buncombe","burke","cabarrus","caldwell","camden","carteret","caswell","catawba","chatham","cherokee",
    "chowan","clay","cleveland","columbus","craven","cumberland","currituck","dare","davidson","davie",
    "duplin","durham","edgecombe","forsyth","franklin","gaston","gates","graham","granville","greene",
    "guilford","halifax","harnett","haywood","henderson","hertford","hoke","hyde","iredell","jackson",
    "johnston","jones","lee","lenoir","lincoln","macon","madison","martin","mcdowell","mecklenburg",
    "mitchell","montgomery","moore","nash","new hanover","northampton","onslow","orange","pamlico",
    "pasquotank","pender","perquimans","person","pitt","polk","randolph","richmond","robeson","rockingham",
    "rowan","rutherford","sampson","scotland","stanly","stokes","surry","swain","transylvania","tyrrell",
    "union","vance","wake","warren","washington","watauga","wayne","wilkes","wilson","yadkin","yancey",
    "alex","dennis"
  ]);

  const norm = (v) => String(v || "").replace(/^\d+\s+/, "").trim().toLowerCase();

  function getTombs() {
    try {
      return new Set(JSON.parse(localStorage.getItem("kiger_deleted_deals_v12") || "[]").map(norm).filter(Boolean));
    } catch (_) { return new Set(); }
  }

  function injectStyles() {
    if (document.getElementById("k17VideoFixCss")) return;
    const style = document.createElement("style");
    style.id = "k17VideoFixCss";
    style.textContent = `
      [data-k17-hide="1"] { display: none !important; }
      #k17AskCutBox { transition: none !important; animation: none !important; }
    `;
    document.head.appendChild(style);
  }

  function scrubScoutAndSandbox() {
    // 1. Hide Auto Yield 1/lot (min) bar and starred county chips
    document.querySelectorAll("button, div, span, label").forEach((el) => {
      if (el.closest("#topnav, nav.topnav, table, #v8DealSelect")) return;
      const txt = (el.textContent || "").trim();
      if (/auto\s*yield:\s*1\/lot\s*\(min\)/i.test(txt) && txt.length < 90) {
        (el.closest(".row, .bar, .flex, div") || el).setAttribute("data-k17-hide", "1");
      }
      const chipKey = txt.replace(/^[★☆\s]+/, "").replace(/\s+county$/i, "").trim().toLowerCase();
      if (COUNTY_NAMES.has(chipKey) && el.children.length === 0 && txt.length < 24) {
        el.setAttribute("data-k17-hide", "1");
      }
    });

    // 2. Strip county names and tombstones from #v8DealSelect without fighting user focus
    const sel = document.getElementById("v8DealSelect");
    if (sel && document.activeElement !== sel) {
      const tombs = getTombs();
      const seen = new Set();
      Array.from(sel.options).forEach((opt) => {
        const label = (opt.textContent || opt.value || "").trim();
        const k = norm(label);
        if (!k || COUNTY_NAMES.has(k) || tombs.has(k) || seen.has(k)) {
          opt.remove();
        } else {
          seen.add(k);
        }
      });
    }
  }

  function scrubUnderwritePipeline() {
    const tombs = getTombs();

    // Remove Tiered Lot Exit Pricing (Unequal Topography / Frontage)
    document.querySelectorAll("section, .card, .panel, div").forEach((el) => {
      if (el.id === "uw-card" || el.querySelector("#uw-card")) return;
      const head = (el.textContent || "").slice(0, 140);
      if (/tiered\s*lot\s*exit\s*pricing/i.test(head) && /topography/i.test(head)) {
        el.setAttribute("data-k17-hide", "1");
      }
    });

    // Remove tombstoned rows from Pipeline tables
    if (tombs.size) {
      document.querySelectorAll("table tr").forEach((tr) => {
        if (tr.closest("thead")) return;
        const firstCell = norm(tr.cells?.[0]?.textContent || tr.textContent || "");
        if (firstCell && Array.from(tombs).some((t) => t.length > 3 && firstCell.includes(t))) {
          tr.setAttribute("data-k17-hide", "1");
        }
      });
    }
  }

  function syncCapitalVisibility() {
    const mode = localStorage.getItem("kiger_capital_mode_v15") || "all_equity";
    const showLpGp = mode === "lp_gp" || mode === "lp_gp_loan";
    const showDebt = mode !== "all_equity";

    document.querySelectorAll("section, .card, .panel, div").forEach((el) => {
      if (el.id === "k17CapBox" || el.closest("#k17CapBox")) return;
      const txt = (el.textContent || "").slice(0, 120);
      if (/lp\s*\/\s*gp\s*equity\s*split|promote\s*waterfall/i.test(txt) && el.querySelector("input, select, table, .kpi")) {
        el.style.display = showLpGp ? "" : "none";
      }
      if (/funding\s*stock\s*&\s*draws|debt\s*carry|bank\s*loan/i.test(txt) && el.querySelector("input, select, table, .kpi")) {
        el.style.display = showDebt ? "" : "none";
      }
    });
  }

  function runOnce() {
    injectStyles();
    scrubScoutAndSandbox();
    scrubUnderwritePipeline();
    syncCapitalVisibility();
  }

  document.addEventListener("DOMContentLoaded", () => setTimeout(runOnce, 200));
  window.addEventListener("hashchange", () => setTimeout(runOnce, 120));
  document.addEventListener("change", (e) => {
    if (e.target && (e.target.id === "v8DealSelect" || e.target.name === "k17Cap")) {
      setTimeout(runOnce, 80);
    }
  });
  setTimeout(runOnce, 600);
})();
