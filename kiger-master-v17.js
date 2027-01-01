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
  if (window.__KIGER_V17_UNIFIED_FIX__) return;
  window.__KIGER_V17_UNIFIED_FIX__ = true;

  const TOMB_KEY = "kiger_deleted_deals_v12";
  const APPROVED_KEY = "kiger_approved_deals_v13";
  const ACTIVE_KEY = "kiger_active_deal_v17";
  const CAP_KEY = "kiger_capital_mode_by_deal_v17";
  const ASK_KEY = "kiger_scout_ask_by_deal_v17";
  const CUT_KEY = "kiger_ask_cut_by_deal_v16";
  const COST_KEY = "kiger_custom_costs_by_deal_v17";
  const POLY_KEY = "kiger_scout_polygons_v17";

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
    "union","vance","wake","warren","washington","watauga","wayne","wilkes","wilson","yadkin","yancey",
    "alex","dennis"
  ]);

  const norm = (v) => String(v || "").replace(/^\d+\s+/, "").trim().toLowerCase();
  const readJson = (k, fb) => { try { return JSON.parse(localStorage.getItem(k) || JSON.stringify(fb)); } catch (_) { return fb; } };
  const writeJson = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
  const tombs = () => new Set(readJson(TOMB_KEY, []).map(norm).filter(Boolean));

  function ensureStyle() {
    if (document.getElementById("k17UnifiedCss")) return;
    const st = document.createElement("style");
    st.id = "k17UnifiedCss";
    st.textContent = [
      ".k17-hide { display: none !important; }",
      "#k17AskCutBox, #k17AskCutBox * { transition: none !important; animation: none !important; }"
    ].join("\n");
    document.head.appendChild(st);
  }

  function scrubNoise() {
    const t = tombs();
    document.querySelectorAll("button, a, span, div, label").forEach((el) => {
      if (el.closest("#topnav, nav.topnav, table, #v8DealSelect, .k17-card")) return;
      const txt = (el.textContent || "").trim();
      if (/auto\s*yield:\s*1\/lot\s*\(min\)/i.test(txt) && txt.length < 100) {
        (el.closest(".row, .bar, .flex, div") || el).classList.add("k17-hide");
      }
      const chip = txt.replace(/^[★☆\s]+/, "").replace(/\s+county$/i, "").trim().toLowerCase();
      if (COUNTIES.has(chip) && el.children.length === 0 && txt.length < 24) {
        el.classList.add("k17-hide");
      }
    });

    document.querySelectorAll("section, .card, .panel, div").forEach((el) => {
      if (el.id === "uw-card" || el.querySelector("#uw-card")) return;
      const head = (el.textContent || "").slice(0, 140);
      if (/tiered\s*lot\s*exit\s*pricing/i.test(head) && /topography/i.test(head)) {
        el.classList.add("k17-hide");
      }
    });

    if (t.size) {
      document.querySelectorAll("table tr").forEach((tr) => {
        if (tr.closest("thead")) return;
        const key = norm(tr.cells && tr.cells[0] ? tr.cells[0].textContent : tr.textContent);
        if (key && Array.from(t).some((d) => d.length > 3 && key.includes(d))) tr.classList.add("k17-hide");
      });
    }
  }

  function syncSandboxRoster() {
    const sel = document.getElementById("v8DealSelect");
    if (!sel || document.activeElement === sel) return;
    const t = tombs();
    const map = new Map();
    const add = (raw) => {
      const s = String(raw || "").trim();
      const k = norm(s);
      if (!k || COUNTIES.has(k) || t.has(k)) return;
      if (!map.has(k)) map.set(k, s);
    };
    readJson(APPROVED_KEY, []).forEach(add);
    (Array.isArray(window.__KIGER_DEALS__) ? window.__KIGER_DEALS__ : []).forEach((d) => add(d && (d.name || d.project_id || d.id)));
    [ASK_KEY, CUT_KEY, COST_KEY, CAP_KEY, POLY_KEY].forEach((k) => {
      const o = readJson(k, {});
      if (o && typeof o === "object") Object.keys(o).forEach(add);
    });
    Array.from(sel.options).forEach((o) => add(o.value || o.textContent));

    const roster = Array.from(map.values());
    writeJson(APPROVED_KEY, roster);

    const prev = sel.value;
    sel.innerHTML = "";
    roster.forEach((label) => {
      const opt = document.createElement("option");
      opt.value = label;
      opt.textContent = label;
      sel.appendChild(opt);
    });
    const desired = prev || localStorage.getItem(ACTIVE_KEY) || "";
    const match = Array.from(sel.options).find((o) => norm(o.value) === norm(desired));
    if (match) sel.value = match.value;
  }

  function syncCapitalPanels() {
    const sel = document.getElementById("v8DealSelect");
    const dk = norm((sel && sel.value) || localStorage.getItem(ACTIVE_KEY) || "default");
    const capMap = readJson(CAP_KEY, {});
    const mode = capMap[dk] || localStorage.getItem("kiger_capital_mode_v15") || "all_equity";
    const showLpGp = mode === "lp_gp" || mode === "lp_gp_loan";
    const showDebt = mode !== "all_equity";

    document.querySelectorAll("section, .card, .panel, div").forEach((el) => {
      if (el.id === "k17CapBox" || el.closest("#k17CapBox")) return;
      const head = (el.textContent || "").slice(0, 120);
      if (/lp\s*\/\s*gp\s*equity\s*split|promote\s*waterfall/i.test(head) && el.querySelector("input, select, table, .kpi")) {
        el.style.display = showLpGp ? "" : "none";
      }
      if (/funding\s*stock\s*&\s*draws|debt\s*carry|bank\s*loan/i.test(head) && el.querySelector("input, select, table, .kpi")) {
        el.style.display = showDebt ? "" : "none";
      }
    });
  }

  let rafId = 0;
  function scheduleSync() {
    if (rafId) return;
    rafId = requestAnimationFrame(() => {
      rafId = 0;
      ensureStyle();
      scrubNoise();
      syncSandboxRoster();
      syncCapitalPanels();
    });
  }

  window.addEventListener("DOMContentLoaded", scheduleSync);
  window.addEventListener("hashchange", scheduleSync);
  window.addEventListener("kiger:deals-loaded", scheduleSync);
  window.addEventListener("kiger:deal-deleted", scheduleSync);
  document.addEventListener("change", (e) => {
    const t = e.target;
    if (!t) return;
    if (t.id === "v8DealSelect") {
      localStorage.setItem(ACTIVE_KEY, norm(t.value));
      window.dispatchEvent(new CustomEvent("kiger:deal-changed", { detail: { dealKey: norm(t.value) } }));
      scheduleSync();
    } else if (t.name === "k17Cap") {
      const dk = norm((document.getElementById("v8DealSelect") && document.getElementById("v8DealSelect").value) || localStorage.getItem(ACTIVE_KEY) || "default");
      const m = readJson(CAP_KEY, {});
      m[dk] = t.value;
      writeJson(CAP_KEY, m);
      localStorage.setItem("kiger_capital_mode_v15", t.value);
      scheduleSync();
    }
  });
  setTimeout(scheduleSync, 300);
})();

(function () {
  if (window.__KIGER_V17_ALL_IN_ONE__) return;
  window.__KIGER_V17_ALL_IN_ONE__ = true;

  const TOMB_KEY = "kiger_deleted_deals_v12";
  const APPROVED_KEY = "kiger_approved_deals_v13";
  const ACTIVE_KEY = "kiger_active_deal_v17";
  const CAP_KEY = "kiger_capital_mode_by_deal_v17";
  const ASK_KEY = "kiger_scout_ask_by_deal_v17";
  const CUT_KEY = "kiger_ask_cut_by_deal_v16";
  const COST_KEY = "kiger_custom_costs_by_deal_v17";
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
    "union","vance","wake","warren","washington","watauga","wayne","wilkes","wilson","yadkin","yancey",
    "alex","dennis"
  ]);

  const norm = (v) => String(v || "").replace(/^[★☆\s]+/, "").replace(/^\d+\s+/, "").replace(/\s+county$/i, "").trim().toLowerCase();
  const readJson = (k, fb) => { try { const v = JSON.parse(localStorage.getItem(k) || "null"); return v ?? fb; } catch (_) { return fb; } };
  const writeJson = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
  const tombs = () => new Set((readJson(TOMB_KEY, []) || []).map(norm).filter(Boolean));

  function ensureCss() {
    if (document.getElementById("k17AllOneCss")) return;
    const s = document.createElement("style");
    s.id = "k17AllOneCss";
    s.textContent = ".k17-hide{display:none!important;}#k17AskCutBox,#k17AskCutBox *{transition:none!important;animation:none!important;}";
    document.head.appendChild(s);
  }

  function scrubSeedsAndJunk() {
    document.querySelectorAll("input").forEach((inp) => {
      if (inp.dataset.k17Edited) return;
      const digits = String(inp.value || "").replace(/[^0-9]/g, "");
      if (BAD_SEEDS.has(digits)) inp.value = "";
    });

    document.querySelectorAll("button, a, span, div, label").forEach((el) => {
      if (el.closest("#topnav, nav.topnav, table, #v8DealSelect, .k17-card")) return;
      const txt = (el.textContent || "").trim();
      if (/auto\s*yield:\s*1\/lot\s*\(min\)/i.test(txt) && txt.length < 110) {
        (el.closest(".row, .bar, .flex, div") || el).classList.add("k17-hide");
      }
      const k = norm(txt);
      if (COUNTIES.has(k) && el.children.length === 0 && txt.length < 28) {
        el.classList.add("k17-hide");
      }
    });

    document.querySelectorAll("section, .card, .panel, div").forEach((el) => {
      if (el.id === "uw-card" || el.querySelector("#uw-card")) return;
      const head = (el.textContent || "").slice(0, 140);
      if (/tiered\s*lot\s*exit\s*pricing/i.test(head) && /topography/i.test(head)) {
        el.classList.add("k17-hide");
      }
    });

    const t = tombs();
    if (t.size) {
      document.querySelectorAll("table tr").forEach((tr) => {
        if (tr.closest("thead")) return;
        const k = norm(tr.cells && tr.cells[0] ? tr.cells[0].textContent : tr.textContent);
        if (k && Array.from(t).some((d) => d.length > 3 && k.includes(d))) tr.classList.add("k17-hide");
      });
    }
  }

  function syncRosterAndDeleteButtons() {
    const sel = document.getElementById("v8DealSelect");
    if (sel && document.activeElement !== sel) {
      const t = tombs();
      const map = new Map();
      const add = (raw) => {
        const s = String(raw || "").trim();
        const k = norm(s);
        if (!k || COUNTIES.has(k) || t.has(k)) return;
        if (!map.has(k)) map.set(k, s);
      };
      (readJson(APPROVED_KEY, []) || []).forEach(add);
      (Array.isArray(window.__KIGER_DEALS__) ? window.__KIGER_DEALS__ : []).forEach((d) => add(d && (d.name || d.project_id || d.id)));
      [ASK_KEY, CUT_KEY, COST_KEY, CAP_KEY, POLY_KEY].forEach((k) => {
        const o = readJson(k, {});
        if (o && typeof o === "object") Object.keys(o).forEach(add);
      });
      Array.from(sel.options).forEach((o) => add(o.value || o.textContent));

      const roster = Array.from(map.values());
      writeJson(APPROVED_KEY, roster);
      const prev = sel.value;
      sel.innerHTML = "";
      roster.forEach((label) => {
        const opt = document.createElement("option");
        opt.value = label;
        opt.textContent = label;
        sel.appendChild(opt);
      });
      const desired = prev || localStorage.getItem(ACTIVE_KEY) || "";
      const match = Array.from(sel.options).find((o) => norm(o.value) === norm(desired));
      if (match) sel.value = match.value;

      if (!document.getElementById("k17SbDeleteBtn")) {
        const btn = document.createElement("button");
        btn.id = "k17SbDeleteBtn";
        btn.type = "button";
        btn.textContent = "Delete Deal";
        btn.style.cssText = "margin-left:6px;background:#7f1d1d;color:#fff;border:1px solid #7f1d1d;border-radius:6px;padding:5px 10px;font-weight:600;cursor:pointer;";
        btn.addEventListener("click", async () => {
          const cur = (sel.value || "").trim();
          if (!cur) return;
          if (typeof window.deleteDeal === "function") await window.deleteDeal(cur);
          const next = tombs();
          next.add(norm(cur));
          writeJson(TOMB_KEY, Array.from(next));
          [ASK_KEY, CUT_KEY, COST_KEY, CAP_KEY, POLY_KEY].forEach((key) => {
            const o = readJson(key, {});
            if (o && typeof o === "object") {
              Object.keys(o).forEach((prop) => { if (norm(prop) === norm(cur)) delete o[prop]; });
              writeJson(key, o);
            }
          });
          window.dispatchEvent(new CustomEvent("kiger:deal-deleted", { detail: { dealKey: norm(cur) } }));
          schedule();
        });
        sel.insertAdjacentElement("afterend", btn);
      }
    }
  }

  function syncCapitalPanels() {
    const sel = document.getElementById("v8DealSelect");
    const dk = norm((sel && sel.value) || localStorage.getItem(ACTIVE_KEY) || "default");
    const capMap = readJson(CAP_KEY, {});
    const mode = capMap[dk] || localStorage.getItem("kiger_capital_mode_v15") || "all_equity";
    const showLpGp = mode === "lp_gp" || mode === "lp_gp_loan";
    const showDebt = mode !== "all_equity";
    document.querySelectorAll("section, .card, .panel, div").forEach((el) => {
      if (el.id === "k17CapBox" || el.closest("#k17CapBox")) return;
      const head = (el.textContent || "").slice(0, 120);
      if (/lp\s*\/\s*gp\s*equity\s*split|promote\s*waterfall/i.test(head) && el.querySelector("input, select, table, .kpi")) {
        el.style.display = showLpGp ? "" : "none";
      }
      if (/funding\s*stock\s*&\s*draws|debt\s*carry|bank\s*loan/i.test(head) && el.querySelector("input, select, table, .kpi")) {
        el.style.display = showDebt ? "" : "none";
      }
    });
  }

  let raf = 0;
  function schedule() {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      ensureCss();
      scrubSeedsAndJunk();
      syncRosterAndDeleteButtons();
      syncCapitalPanels();
    });
  }

  document.addEventListener("input", (e) => { if (e.target && e.target.tagName === "INPUT") e.target.dataset.k17Edited = "1"; }, true);
  window.addEventListener("DOMContentLoaded", schedule);
  window.addEventListener("hashchange", schedule);
  window.addEventListener("kiger:deals-loaded", schedule);
  window.addEventListener("kiger:deal-deleted", schedule);
  document.addEventListener("change", (e) => {
    const t = e.target;
    if (!t) return;
    if (t.id === "v8DealSelect") {
      localStorage.setItem(ACTIVE_KEY, norm(t.value));
      window.dispatchEvent(new CustomEvent("kiger:deal-changed", { detail: { dealKey: norm(t.value) } }));
      schedule();
    } else if (t.name === "k17Cap") {
      const dk = norm((document.getElementById("v8DealSelect") && document.getElementById("v8DealSelect").value) || localStorage.getItem(ACTIVE_KEY) || "default");
      const m = readJson(CAP_KEY, {});
      m[dk] = t.value;
      writeJson(CAP_KEY, m);
      localStorage.setItem("kiger_capital_mode_v15", t.value);
      schedule();
    }
  });
  setTimeout(schedule, 300);
})();

(function () {
  if (window.__KIGER_PER_TAB_DELETE_V17__) return;
  window.__KIGER_PER_TAB_DELETE_V17__ = true;

  const TOMB_KEY = "kiger_deleted_deals_v12";
  const APPROVED_KEY = "kiger_approved_deals_v13";
  const ACTIVE_KEY = "kiger_active_deal_v17";
  const BTN_ID = "k17TabDeleteDealBtn";

  const norm = (v) => String(v || "").replace(/^\d+\s+/, "").trim().toLowerCase();

  function getActiveTabName() {
    const active = document.querySelector("#topnav .active, nav.topnav .active, [aria-current='page']");
    const txt = (active && active.textContent ? active.textContent : "").trim().toLowerCase();
    if (txt) return txt;
    const h = (location.hash || "").toLowerCase();
    if (h.includes("scout")) return "scout";
    if (h.includes("sandbox") || h.includes("site")) return "site builder";
    if (h.includes("underwrite")) return "underwrite";
    if (h.includes("cost")) return "costs & bids";
    if (h.includes("capital")) return "capital";
    if (h.includes("memo")) return "memo";
    if (h.includes("assumption")) return "assumptions";
    if (h.includes("setting")) return "settings";
    return "";
  }

  function findDealSelector() {
    const byId = document.getElementById("v8DealSelect");
    if (byId) return byId;
    const selects = Array.from(document.querySelectorAll("select"));
    return selects.find((s) => /active\s*deal/i.test(s.previousElementSibling?.textContent || s.parentElement?.textContent || "")) || null;
  }

  function purgePipelineRow(dealLabel) {
    const target = norm(dealLabel);
    if (!target) return;
    document.querySelectorAll("table tr").forEach((tr) => {
      if (tr.closest("thead")) return;
      const cellText = norm(tr.cells && tr.cells[0] ? tr.cells[0].textContent : tr.textContent);
      if (cellText && (cellText === target || cellText.includes(target) || target.includes(cellText))) {
        tr.remove();
      }
    });
  }

  function recordTombstone(dealLabel) {
    const target = norm(dealLabel);
    if (!target) return;
    try {
      const list = JSON.parse(localStorage.getItem(TOMB_KEY) || "[]");
      const set = new Set((Array.isArray(list) ? list : []).map(norm).filter(Boolean));
      set.add(target);
      localStorage.setItem(TOMB_KEY, JSON.stringify(Array.from(set)));
    } catch (_) {}

    try {
      const approved = JSON.parse(localStorage.getItem(APPROVED_KEY) || "[]");
      if (Array.isArray(approved)) {
        localStorage.setItem(APPROVED_KEY, JSON.stringify(approved.filter((x) => norm(x) !== target)));
      }
    } catch (_) {}

    if (Array.isArray(window.__KIGER_DEALS__)) {
      window.__KIGER_DEALS__ = window.__KIGER_DEALS__.filter((d) => {
        const vals = [d?.id, d?.project_id, d?.name].map(norm);
        return !vals.includes(target);
      });
    }
  }

  async function handleDeleteCurrentDeal(sel) {
    const raw = (sel?.value || sel?.options?.[sel.selectedIndex]?.textContent || "").trim();
    if (!raw) return;
    if (!window.confirm('Delete "' + raw + '" from the system and remove it from the pipeline?')) return;

    recordTombstone(raw);

    if (typeof window.deleteDeal === "function") {
      try { await window.deleteDeal(raw); } catch (_) {}
    } else if (typeof window.deleteKigerDeal === "function") {
      try { await window.deleteKigerDeal(raw); } catch (_) {}
    }

    if (sel) {
      Array.from(sel.options).forEach((opt) => {
        if (norm(opt.value || opt.textContent) === norm(raw)) opt.remove();
      });
      const nextVal = sel.options[0]?.value || "";
      sel.value = nextVal;
      localStorage.setItem(ACTIVE_KEY, norm(nextVal));
      sel.dispatchEvent(new Event("change", { bubbles: true }));
    }

    purgePipelineRow(raw);

    ["renderUnderwriting", "renderWaterfall", "renderEarnings", "renderReport", "renderTable"].forEach((fn) => {
      if (typeof window[fn] === "function") {
        try { window[fn](); } catch (_) {}
      }
    });

    window.dispatchEvent(new CustomEvent("kiger:deal-deleted", { detail: { dealKey: norm(raw) } }));
  }

  function mountDeleteButton() {
    const tab = getActiveTabName();
    const existing = document.getElementById(BTN_ID);
    if (tab === "scout") {
      if (existing) existing.remove();
      return;
    }

    const sel = findDealSelector();
    if (!sel) return;

    if (!existing) {
      const btn = document.createElement("button");
      btn.id = BTN_ID;
      btn.type = "button";
      btn.textContent = "Delete Deal";
      btn.style.cssText = "margin-left:8px;background:#8f1d1d;color:#fff;border:1px solid #8f1d1d;border-radius:6px;padding:5px 10px;font-weight:600;cursor:pointer;";
      btn.addEventListener("click", () => handleDeleteCurrentDeal(findDealSelector()));
      sel.insertAdjacentElement("afterend", btn);
    } else if (existing.previousElementSibling !== sel) {
      sel.insertAdjacentElement("afterend", existing);
    }
  }

  document.addEventListener("DOMContentLoaded", () => setTimeout(mountDeleteButton, 200));
  window.addEventListener("hashchange", () => setTimeout(mountDeleteButton, 200));
  document.addEventListener("click", (e) => {
    if (e.target && e.target.closest("#topnav a, #topnav button, nav.topnav a, nav.topnav button")) {
      setTimeout(mountDeleteButton, 150);
    }
  }, true);
  setTimeout(mountDeleteButton, 600);
})();

(function () {
  if (window.__KIGER_ALL_SELECT_DELETE_V17__) return;
  window.__KIGER_ALL_SELECT_DELETE_V17__ = true;

  const TOMB_KEY = "kiger_deleted_deals_v12";
  const norm = (v) => String(v || "").replace(/^\d+\s+/, "").trim().toLowerCase();

  function isScoutTab() {
    const active = (document.querySelector("#topnav .active, nav.topnav .active, [aria-current='page']")?.textContent || "").trim().toLowerCase();
    return active === "scout" || /#\/?scout/i.test(location.hash || "");
  }

  function looksLikeDealSelect(sel) {
    if (!sel || sel.options.length === 0) return false;
    if (/county|state|year|month|mode|capital|stage|gate|owner|bucket|status|cat/i.test(sel.id || "")) return false;
    const ctx = ((sel.closest("label, div, section, header")?.textContent || "") + " " + (sel.id || "")).toLowerCase();
    return /deal|project|v8dealselect|active/i.test(ctx) || sel.options.length >= 2;
  }

  function dropPipelineMatches(raw) {
    const target = norm(raw);
    if (!target) return;
    document.querySelectorAll("tbody tr, table tr").forEach((tr) => {
      if (tr.closest("thead")) return;
      const txt = norm(tr.textContent || "");
      if (txt && txt.includes(target)) tr.remove();
    });
  }

  function mountAll() {
    const scout = isScoutTab();
    document.querySelectorAll("[data-k17-row-del='1']").forEach((b) => b.remove());
    if (scout) return;

    document.querySelectorAll("select").forEach((sel) => {
      if (!looksLikeDealSelect(sel)) return;
      if (sel.nextElementSibling && sel.nextElementSibling.dataset && sel.nextElementSibling.dataset.k17RowDel === "1") return;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = "Delete Deal";
      btn.dataset.k17RowDel = "1";
      btn.style.cssText = "margin-left:6px;background:#8f1d1d;color:#fff;border:1px solid #8f1d1d;border-radius:6px;padding:4px 9px;font-weight:600;cursor:pointer;";

      btn.addEventListener("click", async () => {
        const raw = (sel.value || sel.options[sel.selectedIndex]?.textContent || "").trim();
        if (!raw) return;
        if (!window.confirm('Delete "' + raw + '"?')) return;

        try {
          const cur = JSON.parse(localStorage.getItem(TOMB_KEY) || "[]");
          const set = new Set((Array.isArray(cur) ? cur : []).map(norm).filter(Boolean));
          set.add(norm(raw));
          localStorage.setItem(TOMB_KEY, JSON.stringify(Array.from(set)));
        } catch (_) {}

        if (typeof window.deleteDeal === "function") {
          try { await window.deleteDeal(raw); } catch (_) {}
        }

        Array.from(sel.options).forEach((o) => { if (norm(o.value || o.textContent) === norm(raw)) o.remove(); });
        sel.value = sel.options[0]?.value || "";
        sel.dispatchEvent(new Event("change", { bubbles: true }));
        dropPipelineMatches(raw);
        window.dispatchEvent(new CustomEvent("kiger:deal-deleted", { detail: { dealKey: norm(raw) } }));
      });

      sel.insertAdjacentElement("afterend", btn);
    });
  }

  document.addEventListener("DOMContentLoaded", () => setTimeout(mountAll, 250));
  window.addEventListener("hashchange", () => setTimeout(mountAll, 250));
  document.addEventListener("click", (e) => {
    if (e.target && e.target.closest("#topnav a, #topnav button, nav.topnav a, nav.topnav button")) setTimeout(mountAll, 200);
  }, true);
  setTimeout(mountAll, 700);
})();

(function () {
  if (window.__KIGER_GLOBAL_DEAL_DELETE__) return;
  window.__KIGER_GLOBAL_DEAL_DELETE__ = true;

  const TOMB_KEY = "kiger_deleted_deals_v12";
  const norm = (v) => String(v || "").replace(/^[★☆\s]+/, "").replace(/^\d+\s+/, "").trim().toLowerCase();

  function isScoutActive() {
    const view = document.body?.dataset?.activeView || "";
    if (view === "scout") return true;
    const active = (document.querySelector("#topnav .active, nav.topnav .active")?.textContent || "").trim().toLowerCase();
    return active === "scout" || /#\/?scout/i.test(location.hash || "");
  }

  function addTombstone(val) {
    const k = norm(val);
    if (!k) return;
    try {
      const cur = JSON.parse(localStorage.getItem(TOMB_KEY) || "[]");
      const set = new Set((Array.isArray(cur) ? cur : []).map(norm).filter(Boolean));
      set.add(k);
      localStorage.setItem(TOMB_KEY, JSON.stringify(Array.from(set)));
    } catch (_) {}
  }

  function purgeRow(pid, label) {
    const keys = [norm(pid), norm(label)].filter(Boolean);
    document.querySelectorAll("tbody tr, table tr").forEach((tr) => {
      if (tr.closest("thead")) return;
      const txt = norm(tr.textContent || "");
      if (keys.some((k) => k.length > 2 && txt.includes(k))) tr.remove();
    });
  }

  function mountGlobalDelete() {
    const sel = document.getElementById("global-deal");
    const existing = document.getElementById("k17GlobalDeleteBtn");
    if (!sel || isScoutActive()) {
      if (existing) existing.remove();
      return;
    }
    if (existing) {
      if (existing.previousElementSibling !== sel) sel.insertAdjacentElement("afterend", existing);
      return;
    }
    const btn = document.createElement("button");
    btn.id = "k17GlobalDeleteBtn";
    btn.type = "button";
    btn.textContent = "Delete Deal";
    btn.style.cssText = "margin-left:6px;background:#8f1d1d;color:#fff;border:1px solid #8f1d1d;border-radius:6px;padding:4px 10px;font-weight:600;cursor:pointer;";
    btn.addEventListener("click", async () => {
      const pid = sel.value || "";
      const label = sel.options[sel.selectedIndex]?.textContent || pid;
      if (!pid && !label) return;
      if (!window.confirm("Delete " + label + " from the pipeline and system?")) return;

      addTombstone(pid);
      addTombstone(label);

      if (typeof window.deleteDeal === "function") {
        try { await window.deleteDeal(pid || label); } catch (_) {}
      }
      if (Array.isArray(window.currentDeals)) {
        window.currentDeals = window.currentDeals.filter((d) => norm(d.project_id) !== norm(pid) && norm(d.name) !== norm(label));
      }
      if (Array.isArray(window.__KIGER_DEALS__)) {
        window.__KIGER_DEALS__ = window.__KIGER_DEALS__.filter((d) => norm(d.project_id) !== norm(pid) && norm(d.name) !== norm(label));
      }

      sel.querySelector(`option[value="${CSS.escape(pid)}"]`)?.remove();
      sel.value = sel.options[0]?.value || "";
      sel.dispatchEvent(new Event("change", { bubbles: true }));
      purgeRow(pid, label);

      ["renderUnderwriting", "renderTable", "renderWaterfall", "renderEarnings", "renderReport"].forEach((fn) => {
        if (typeof window[fn] === "function") { try { window[fn](); } catch (_) {} }
      });
    });
    sel.insertAdjacentElement("afterend", btn);
  }

  document.addEventListener("DOMContentLoaded", () => setTimeout(mountGlobalDelete, 250));
  window.addEventListener("hashchange", () => setTimeout(mountGlobalDelete, 200));
  document.addEventListener("click", (e) => {
    if (e.target && e.target.closest("#topnav button, #topnav a")) setTimeout(mountGlobalDelete, 200);
  }, true);
  setTimeout(mountGlobalDelete, 700);
})();

(function () {
  if (window.__KIGER_DOWNSTREAM_TRUTH_V18__) return;
  window.__KIGER_DOWNSTREAM_TRUTH_V18__ = true;

  const norm = (v) => String(v || "").replace(/^[★☆\s]+/, "").replace(/^\d+\s+/, "").trim().toLowerCase();
  const money = (v) => "$" + Math.round(Number(v) || 0).toLocaleString("en-US");

  function dedupeDeleteButtons() {
    const btns = Array.from(document.querySelectorAll("button")).filter((b) =>
      /^delete\s*deal$/i.test((b.textContent || "").trim())
    );
    const seenParents = new Set();
    btns.forEach((btn) => {
      const host = btn.closest(".toolbar, .bar, .row, .flex, header, section, div") || btn.parentElement;
      const key = host ? (host.id || host.dataset.view || Array.from(host.classList).join(".")) : "root";
      if (btn.id === "k17GlobalDeleteBtn") return;
      if (seenParents.has(key) || btns.length > 1 && btn.dataset.k17RowDel === "1") {
        btn.remove();
      } else {
        seenParents.add(key);
      }
    });
  }

  function scrubHardcodedComps() {
    document.querySelectorAll("input, span, div, td, strong").forEach((el) => {
      if (el.children.length > 0) return;
      const txt = (el.value !== undefined && el.tagName === "INPUT" ? el.value : el.textContent) || "";
      if (/\$?140,?800/.test(txt)) {
        if (el.tagName === "INPUT") el.value = "";
        else el.textContent = "$0";
      }
    });
  }

  function applyParcelTruthDownstream() {
    dedupeDeleteButtons();
    scrubHardcodedComps();

    let truth = window.__KIGER_PARCEL_TRUTH__;
    if (!truth) {
      try {
        const store = JSON.parse(localStorage.getItem("kiger_parcel_truth_v18") || "{}");
        const sel = document.getElementById("global-deal");
        const activeLabel = sel?.options?.[sel.selectedIndex]?.textContent || "";
        truth = store[norm(activeLabel)] || store.__latest || null;
      } catch (_) {}
    }
    if (!truth) return;

    // Sync land bid & road base inputs where present
    const landInput = document.getElementById("d-land") || document.getElementById("a-land");
    if (landInput && truth.askingPrice > 0 && document.activeElement !== landInput) {
      landInput.value = Math.round(truth.askingPrice);
    }
    const roadInput = document.getElementById("a-road");
    if (roadInput && truth.roadCost > 0 && document.activeElement !== roadInput) {
      roadInput.value = Math.round(truth.roadCost);
    }

    // Replace stale lot count labels with parcel count in Memo / Underwrite summaries
    document.querySelectorAll("[data-parcel-count], .memo-lots, .uw-lots").forEach((el) => {
      el.textContent = truth.parcelCount + " parcels";
    });

    // Update top KPI mirrors if tagged
    const kpiDev = document.querySelector("[data-kpi=\"dev\"]");
    const kpiExit = document.querySelector("[data-kpi=\"exit\"]");
    const kpiNet = document.querySelector("[data-kpi=\"net\"]");
    if (kpiDev) kpiDev.textContent = money(truth.totalDevCost);
    if (kpiExit) kpiExit.textContent = money(truth.totalExits);
    if (kpiNet) kpiNet.textContent = money(truth.netProfit);
  }

  window.addEventListener("kiger:parcel-truth-updated", () => setTimeout(applyParcelTruthDownstream, 50));
  window.addEventListener("hashchange", () => setTimeout(applyParcelTruthDownstream, 150));
  document.addEventListener("DOMContentLoaded", () => setTimeout(applyParcelTruthDownstream, 250));
  setTimeout(applyParcelTruthDownstream, 500);
})();
