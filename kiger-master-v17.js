(function () {
  if (window.__KIGER_V17_CLEAN__) return;
  window.__KIGER_V17_CLEAN__ = true;

  const ACTIVE_KEY = "kiger_active_deal_v17";
  const ASK_KEY = "kiger_scout_ask_by_deal_v17";
  const CUT_KEY = "kiger_ask_cut_by_deal_v16";
  const COST_KEY = "kiger_custom_costs_by_deal_v17";
  const CAP_KEY = "kiger_capital_mode_by_deal_v17";
  const POLY_KEY = "kiger_scout_polygons_v17";
  const BAD_SEEDS = new Set(["2992300", "2999000", "2960300", "140000"]);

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

  let busy = false;

  const norm = (v) => String(v || "").replace(/^\d+\s+/, "").trim().toLowerCase();
  const digits = (v) => String(v || "").replace(/[^0-9.-]/g, "");

  function readMap(key) {
    try {
      const v = JSON.parse(localStorage.getItem(key) || "{}");
      return v && typeof v === "object" ? v : {};
    } catch (_) { return {}; }
  }

  function writeMap(key, v) {
    try { localStorage.setItem(key, JSON.stringify(v)); } catch (_) {}
  }

  function route() {
    const h = (location.hash || "").toLowerCase();
    for (const r of ["sandbox", "desk", "costs", "capital", "report", "assumptions", "settings", "parcel-notes"]) {
      if (h.includes("/" + r)) return r;
    }
    return "scout";
  }

  function activeDealKey() {
    const sel = document.getElementById("v8DealSelect");
    const k = norm(sel?.value) || norm(localStorage.getItem(ACTIVE_KEY)) || norm(document.querySelector("#p-search")?.value);
    return k || "default-deal";
  }

  function ensureCss() {
    if (document.getElementById("k17CleanCss")) return;
    const s = document.createElement("style");
    s.id = "k17CleanCss";
    s.textContent = `
      #v8DrawStatus, #v8ClipRoadToggle, #v8DropGrid,
      [id*="mode-idle"], [class*="mode-idle"],
      [id*="unequal-topo"], [class*="unequal-topo"],
      [id*="base-util"], [data-testid*="base-util"],
      [id*="comp-per-ac"], [data-testid*="comp-per-ac"] { display: none !important; }
      .k17-card { margin: 10px 0; padding: 10px 12px; border: 1px solid #cbd5e1; border-radius: 8px; background: #f8fafc; color: #0f172a; }
      .k17-card input, .k17-card select { background: #fff; color: #0f172a; border: 1px solid #94a3b8; border-radius: 6px; padding: 5px 8px; }
      .k17-card button { background: #0f2342; color: #fff; border: 1px solid #0f2342; border-radius: 6px; padding: 5px 10px; font-weight: 600; cursor: pointer; }
      .k17-verdict-soft { background: #fef2f2 !important; color: #7f1d1d !important; border: 1px solid #fca5a5 !important; border-radius: 6px !important; padding: 4px 8px !important; font-weight: 700 !important; }
    `;
    document.head.appendChild(s);
  }

  function scrubSeedsAndJunk() {
    document.querySelectorAll("input").forEach((inp) => {
      if (inp.dataset.k17UserEdited) return;
      const clean = digits(inp.value).replace(/[^0-9]/g, "");
      if (BAD_SEEDS.has(clean)) {
        inp.value = "";
        inp.dataset.k17Cleared = "1";
      }
    });

    document.querySelectorAll("button, a, .chip, .pill").forEach((el) => {
      if (el.closest("#topnav, nav.topnav, .k17-card")) return;
      const t = (el.textContent || "").trim().toLowerCase().replace(/\s+county$/, "");
      if (FAV_CHIPS.has(t)) el.style.display = "none";
    });

    const sel = document.getElementById("v8DealSelect");
    if (sel) {
      const seen = new Set();
      Array.from(sel.options).forEach((opt) => {
        const label = (opt.textContent || opt.value || "").trim();
        const k = norm(label);
        if (!k || COUNTIES.has(k) || seen.has(k)) opt.remove();
        else seen.add(k);
      });
    }
  }

  function parseUrl(rawUrl) {
    const u = new URL(rawUrl);
    const m = u.pathname.match(/\/homedetails\/([^/]+)\/\d+_zpid/i);
    const slug = decodeURIComponent(m ? m[1] : u.pathname).replace(/[-_/]+/g, " ");
    const parts = slug.split(/\s+/).filter(Boolean);
    const zip = (slug.match(/\b(\d{5})\b/) || [])[1] || "";
    const stIdx = parts.findIndex((p) => /^(nc|sc|va|ga|tn)$/i.test(p));
    let address = slug.replace(/\b(homedetails|property|lot|acres?)\b/gi, " ").trim();
    if (stIdx > 1) {
      address = `${parts.slice(0, stIdx - 1).join(" ")}, ${parts[stIdx - 1]}, ${parts[stIdx].toUpperCase()} ${zip}`.trim();
    }
    const acres = (rawUrl.match(/([0-9]+(?:\.[0-9]+)?)[_-]?acres?/i) || [])[1] || "";
    const ask = (rawUrl.match(/(?:price|ask)[=_-]?([0-9]{5,8})/i) || [])[1] || "";
    return { address, acres, ask };
  }

  async function importUrl(rawUrl) {
    const msg = document.getElementById("k17UrlMsg");
    const info = parseUrl(rawUrl);
    const addr = document.querySelector("#p-search, input[placeholder*='address' i]");
    if (addr && info.address) {
      addr.value = info.address;
      addr.dispatchEvent(new Event("input", { bubbles: true }));
    }
    const ac = document.querySelector("#d-acres, input[id*='acre' i]");
    if (ac && info.acres) {
      ac.value = info.acres;
      ac.dispatchEvent(new Event("input", { bubbles: true }));
    }
    const k = norm(info.address) || activeDealKey();
    localStorage.setItem(ACTIVE_KEY, k);
    if (info.ask) {
      const m = readMap(ASK_KEY);
      m[k] = Number(info.ask);
      writeMap(ASK_KEY, m);
    }
    if (msg) msg.textContent = `Locating ${info.address}...`;
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q=${encodeURIComponent(info.address)}`);
    const rows = await res.json();
    if (Array.isArray(rows) && rows.length) {
      const lat = Number(rows[0].lat), lon = Number(rows[0].lon);
      window.lastLatLng = [lat, lon];
      const map = window.gisMap || window.map;
      if (map && typeof map.setView === "function") map.setView([lat, lon], 17);
      const d = 0.0008;
      const coords = [[lat + d, lon - d], [lat + d, lon + d], [lat - d, lon + d], [lat - d, lon - d]];
      const poly = readMap(POLY_KEY);
      poly[k] = { lat, lon, coords, address: info.address, updatedAt: Date.now() };
      poly.latest = poly[k];
      writeMap(POLY_KEY, poly);
      if (map && typeof L !== "undefined" && L.polygon) {
        if (window.__k17Poly) { try { map.removeLayer(window.__k17Poly); } catch (_) {} }
        window.__k17Poly = L.polygon(coords, { color: "#0f2342", weight: 2, dashArray: "6 4", fillOpacity: 0.12 }).addTo(map);
      }
      window.dispatchEvent(new CustomEvent("kiger:parcel-imported", { detail: poly[k] }));
      if (msg) msg.textContent = `Pinned ${lat.toFixed(5)}, ${lon.toFixed(5)}. Ready to draw.`;
    } else if (msg) {
      msg.textContent = "Address placed; click map to draw lines.";
    }
  }

  function renderRouteControls(cur) {
    const main = document.querySelector("main") || document.body;

    // Scout URL importer
    let urlBox = document.getElementById("k17UrlImport");
    if (cur === "scout") {
      if (!urlBox) {
        urlBox = document.createElement("div");
        urlBox.id = "k17UrlImport";
        urlBox.className = "k17-card";
        urlBox.innerHTML = `<strong>Listing Link / URL Import</strong><div style="display:flex;gap:8px;margin-top:6px;flex-wrap:wrap;"><input id="k17UrlInput" type="url" placeholder="Paste Zillow or Land.com URL..." style="flex:1;min-width:220px;"><button id="k17UrlBtn" type="button">Import URL</button><span id="k17UrlMsg" style="font-size:12px;"></span></div>`;
        urlBox.querySelector("#k17UrlBtn").addEventListener("click", () => {
          const v = (urlBox.querySelector("#k17UrlInput").value || "").trim();
          if (v) importUrl(v).catch(() => { const m = document.getElementById("k17UrlMsg"); if (m) m.textContent = "Lookup failed."; });
        });
      }
      if (urlBox.parentElement !== main) main.prepend(urlBox);
    } else if (urlBox) urlBox.remove();

    // Site Builder per-deal discount scenario
    let cutBox = document.getElementById("k17AskCutBox");
    if (cur === "sandbox") {
      const k = activeDealKey();
      const askMap = readMap(ASK_KEY);
      const cutMap = readMap(CUT_KEY);
      const saved = cutMap[k] || { ask: askMap[k] || 0, cutPct: 0 };
      if (!cutBox) {
        cutBox = document.createElement("div");
        cutBox.id = "k17AskCutBox";
        cutBox.className = "k17-card";
        cutBox.innerHTML = `<strong>Asking Price Discount Scenario</strong><div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:6px;font-size:12px;"><label>Asking ($): <input id="k17AskInput" type="number" step="1000" style="width:130px;"></label><label>Cut (%): <input id="k17CutPct" type="range" min="0" max="40" step="1"> <span id="k17CutLbl">0%</span></label><span id="k17CutOut" style="font-weight:700;"></span></div>`;
        const recalc = () => {
          const dk = activeDealKey();
          const ask = Number(cutBox.querySelector("#k17AskInput").value || 0);
          const pct = Number(cutBox.querySelector("#k17CutPct").value || 0);
          const target = Math.max(0, ask * (1 - pct / 100));
          cutBox.querySelector("#k17CutLbl").textContent = pct + "%";
          const cm = readMap(CUT_KEY); cm[dk] = { ask, cutPct: pct, netLand: target }; writeMap(CUT_KEY, cm);
          const am = readMap(ASK_KEY); am[dk] = ask; writeMap(ASK_KEY, am);
          cutBox.querySelector("#k17CutOut").textContent = `[${dk}] Target: $${Math.round(target).toLocaleString()}`;
        };
        cutBox.querySelector("#k17AskInput").addEventListener("input", recalc);
        cutBox.querySelector("#k17CutPct").addEventListener("input", recalc);
      }
      if (document.activeElement !== cutBox.querySelector("#k17AskInput")) {
        cutBox.querySelector("#k17AskInput").value = saved.ask ? String(saved.ask) : "";
      }
      cutBox.querySelector("#k17CutPct").value = String(saved.cutPct || 0);
      cutBox.querySelector("#k17CutLbl").textContent = (saved.cutPct || 0) + "%";
      cutBox.querySelector("#k17CutOut").textContent = `[${k}] Target: $${Math.round(Math.max(0, (saved.ask || 0) * (1 - (saved.cutPct || 0) / 100))).toLocaleString()}`;
      if (urlBox) urlBox.remove();
      if (cutBox.parentElement !== main) main.prepend(cutBox);
    } else if (cutBox) cutBox.remove();

    // Costs & Bids custom line items with live total
    let costBox = document.getElementById("k17OtherCostsBox");
    if (cur === "costs") {
      const k = activeDealKey();
      const map = readMap(COST_KEY);
      const rows = Array.isArray(map[k]) ? map[k] : [];
      if (!costBox) {
        costBox = document.createElement("div");
        costBox.id = "k17OtherCostsBox";
        costBox.className = "k17-card";
      }
      const total = rows.reduce((s, r) => s + (Number(r.amount) || 0), 0);
      costBox.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;"><strong>Other / Custom Line Items (${k})</strong><button id="k17AddCost" type="button">+ Add Line Item</button></div><div id="k17CostList" style="margin-top:8px;display:flex;flex-direction:column;gap:6px;"></div><div style="margin-top:8px;font-weight:700;">Custom Total: $${Math.round(total).toLocaleString()}</div>`;
      const list = costBox.querySelector("#k17CostList");
      rows.forEach((r, idx) => {
        const line = document.createElement("div");
        line.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;";
        line.innerHTML = `<input class="c-name" placeholder="Item" value="${r.name || ""}" style="flex:1;"><input class="c-amt" type="number" placeholder="Cost ($)" value="${r.amount || ""}" style="width:120px;"><input class="c-note" placeholder="Note" value="${r.note || ""}" style="flex:1;"><button type="button" class="c-del">Delete</button>`;
        line.querySelector(".c-del").addEventListener("click", () => {
          const curMap = readMap(COST_KEY);
          curMap[k] = (curMap[k] || []).filter((_, i) => i !== idx);
          writeMap(COST_KEY, curMap);
          run();
        });
        line.querySelectorAll("input").forEach((inp) => inp.addEventListener("input", () => {
          const curMap = readMap(COST_KEY);
          const arr = Array.from(list.children).map((el) => ({
            name: el.querySelector(".c-name").value,
            amount: el.querySelector(".c-amt").value,
            note: el.querySelector(".c-note").value
          }));
          curMap[k] = arr;
          writeMap(COST_KEY, curMap);
        }));
        list.appendChild(line);
      });
      costBox.querySelector("#k17AddCost").addEventListener("click", () => {
        const curMap = readMap(COST_KEY);
        curMap[k] = (curMap[k] || []).concat([{ name: "", amount: "", note: "" }]);
        writeMap(COST_KEY, curMap);
        run();
      });
      if (costBox.parentElement !== main) main.prepend(costBox);
    } else if (costBox) costBox.remove();

    // Capital mode switcher
    let capBox = document.getElementById("k17CapBox");
    if (cur === "capital") {
      const k = activeDealKey();
      const map = readMap(CAP_KEY);
      const mode = map[k] || "all_equity";
      if (!capBox) {
        capBox = document.createElement("div");
        capBox.id = "k17CapBox";
        capBox.className = "k17-card";
        capBox.innerHTML = `<strong>Capital Structure:</strong> <label><input type="radio" name="k17Cap" value="all_equity"> All-Equity / Self-Funded</label> <label><input type="radio" name="k17Cap" value="bank_debt"> Self-Funded + Bank Loan</label> <label><input type="radio" name="k17Cap" value="lp_gp"> LP / GP Split</label>`;
        capBox.addEventListener("change", (e) => {
          if (!e.target || e.target.name !== "k17Cap") return;
          const m = readMap(CAP_KEY); m[activeDealKey()] = e.target.value; writeMap(CAP_KEY, m);
          localStorage.setItem("kiger_capital_mode_v15", e.target.value);
          run();
        });
      }
      capBox.querySelectorAll("input[name='k17Cap']").forEach((r) => { r.checked = r.value === mode; });
      if (capBox.parentElement !== main) main.prepend(capBox);
      main.querySelectorAll("[id*='lp-gp'], [class*='lp-gp'], [id*='waterfall'], [class*='waterfall']").forEach((el) => {
        if (!el.closest(".k17-card")) el.style.display = mode === "lp_gp" ? "" : "none";
      });
    } else if (capBox) capBox.remove();
  }

  function run() {
    if (busy) return;
    busy = true;
    try {
      const cur = route();
      document.body.dataset.route = cur;
      ensureCss();
      scrubSeedsAndJunk();
      renderRouteControls(cur);
    } finally {
      busy = false;
    }
  }

  document.addEventListener("DOMContentLoaded", run);
  window.addEventListener("hashchange", () => setTimeout(run, 80));
  document.addEventListener("change", (e) => {
    if (e.target && e.target.id === "v8DealSelect") {
      localStorage.setItem(ACTIVE_KEY, norm(e.target.value));
      setTimeout(run, 80);
    }
  });
  setTimeout(run, 250);
})();
