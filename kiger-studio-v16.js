(function () {
  if (window.__KIGER_STUDIO_V16_FIXED__) return;
  window.__KIGER_STUDIO_V16_FIXED__ = true;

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

  let syncing = false;

  function route() {
    const h = (location.hash || "").toLowerCase();
    for (const r of ["sandbox", "desk", "costs", "capital", "report", "assumptions", "settings", "parcel-notes"]) {
      if (h.includes("/" + r)) return r;
    }
    const activeTab = document.querySelector("#topnav button.active, nav.topnav button.active");
    const t = (activeTab?.getAttribute("data-tab") || activeTab?.textContent || "").toLowerCase();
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
    const candidates = Array.from(document.querySelectorAll("section, [role='tabpanel'], .tab-pane, .view, main > div"));
    const vis = candidates.filter((el) => {
      const st = getComputedStyle(el);
      return st.display !== "none" && st.visibility !== "hidden" && el.offsetHeight > 120;
    });
    for (const kw of fallbackKeywords) {
      const hit = vis.find((el) => kw.test((el.id + " " + el.className + " " + (el.dataset?.section || "")).toLowerCase()));
      if (hit) return hit;
    }
    return vis[0] || document.querySelector("main") || document.body;
  }

  function readJson(key, fb) {
    try {
      const v = JSON.parse(localStorage.getItem(key) || "null");
      return v && typeof v === "object" ? v : fb;
    } catch (_) {
      return fb;
    }
  }

  function writeJson(key, v) {
    try {
      localStorage.setItem(key, JSON.stringify(v));
    } catch (_) {}
  }

  function num(el) {
    if (!el) return 0;
    const raw = "value" in el ? el.value : el.textContent;
    const n = Number(String(raw || "").replace(/[^0-9.-]/g, ""));
    return Number.isFinite(n) ? n : 0;
  }

  function injectCss() {
    if (document.getElementById("k16FixedCss")) return;
    const s = document.createElement("style");
    s.id = "k16FixedCss";
    s.textContent = `
      #k14ParcelNotesPanel, #k15ParcelNotesTabView, #k15LandSensitivity, #k15LinkImporter,
      #v8DrawStatus, #v8ClipRoadToggle, #v8DropGrid,
      [id*="mode-idle"], [class*="mode-idle"], [id*="unequal-topo"], [class*="unequal-topo"] {
        display: none !important;
      }
      .k16-card {
        margin: 10px 0;
        padding: 10px 12px;
        border: 1px solid #cbd5e1;
        border-radius: 8px;
        background: #f8fafc;
        color: #0f172a;
      }
      .k16-card input, .k16-card select {
        background: #ffffff;
        color: #0f172a;
        border: 1px solid #94a3b8;
        border-radius: 6px;
      }
      .k16-card button {
        background: #0f2342;
        color: #ffffff;
        border: 1px solid #0f2342;
        border-radius: 6px;
        padding: 5px 10px;
        font-weight: 600;
        cursor: pointer;
      }
      .k16-verdict-soft {
        background: #fef2f2 !important;
        color: #7f1d1d !important;
        border: 1px solid #fca5a5 !important;
        border-radius: 6px !important;
        padding: 4px 8px !important;
        font-weight: 700 !important;
      }
      [data-panel="settings"], #settings-panel, #assumptions-settings {
        background: #ffffff !important;
        color: #0f172a !important;
      }
      [data-panel="settings"] *, #settings-panel * { color: #0f172a !important; }
    `;
    document.head.appendChild(s);
  }

  function scrubJunkTextAndSelectors() {
    document.querySelectorAll("input").forEach((inp) => {
      const clean = String(inp.value || "").replace(/[^0-9]/g, "");
      if (clean === "2999000" || clean === "2960300") {
        inp.value = "";
        inp.placeholder = "Enter ask ($)";
      }
    });

    document.querySelectorAll("input[type='checkbox']").forEach((cb) => {
      const lbl = (cb.closest("label")?.textContent || cb.id || "").toLowerCase();
      if (/auto\s*yield|auto-subdivide/.test(lbl) && cb.checked) cb.checked = false;
    });

    const fav = new Set(["forsyth","guilford","davie","davidson","alamance","randolph","stokes"]);
    document.querySelectorAll("button, a, .chip, .pill").forEach((el) => {
      if (el.closest("#topnav, nav.topnav, .k16-card")) return;
      const t = (el.textContent || "").trim().toLowerCase().replace(/\s+county$/, "");
      if (fav.has(t)) el.style.display = "none";
    });

    const sel = document.getElementById("v8DealSelect");
    if (sel) {
      const seen = new Set();
      Array.from(sel.options).forEach((opt) => {
        const label = (opt.textContent || opt.value || "").trim();
        const key = label.replace(/^\d+\s+/, "").trim().toLowerCase();
        if (!key || COUNTIES.has(key) || seen.has(key) || /^(no estimates|needs audit|in progress|active deal)/i.test(label)) {
          opt.remove();
        } else {
          seen.add(key);
        }
      });
    }
  }

  function placeRouteWidgets(curRoute) {
    // 1. Listing Link / URL Import strictly on Scout
    let urlBox = document.getElementById("k16UrlImport");
    if (curRoute === "scout") {
      const host = visibleSection(["scout-view", "global-deal"], [/scout/]);
      if (!urlBox) {
        urlBox = document.createElement("div");
        urlBox.id = "k16UrlImport";
        urlBox.className = "k16-card";
        urlBox.innerHTML = `
          <strong>Listing Link / URL Import</strong>
          <div style="display:flex;gap:8px;margin-top:6px;flex-wrap:wrap;">
            <input id="k16UrlInput" type="url" placeholder="Paste Zillow, Land.com, LandWatch, Crexi, or LoopNet URL..." style="flex:1;min-width:240px;padding:6px 8px;">
            <button id="k16UrlBtn" type="button">Import URL</button>
            <span id="k16UrlMsg" style="font-size:12px;align-self:center;color:#334155;"></span>
          </div>
        `;
        urlBox.querySelector("#k16UrlBtn").addEventListener("click", () => {
          const raw = (urlBox.querySelector("#k16UrlInput").value || "").trim();
          if (!raw) return;
          try {
            const u = new URL(raw);
            const slug = decodeURIComponent(u.pathname).replace(/[-_/]+/g, " ").replace(/\b(nc|homedetails|property|lot|acres?)\b/gi, " ").trim();
            const addr = document.querySelector("#p-search, input[placeholder*='address' i]");
            if (addr && slug) { addr.value = slug.slice(0, 80); addr.dispatchEvent(new Event("input", { bubbles: true })); }
            const askMatch = raw.match(/(?:price|ask)[=_-]?([0-9]{5,8})/i);
            const ask = document.querySelector("input[id*='ask' i], input[name*='ask' i]");
            if (ask && askMatch) { ask.value = askMatch[1]; ask.dispatchEvent(new Event("input", { bubbles: true })); }
            urlBox.querySelector("#k16UrlMsg").textContent = "Imported URL hints. Enter hold, LTC, IR, and lots manually.";
          } catch (_) {
            urlBox.querySelector("#k16UrlMsg").textContent = "Enter a valid listing URL.";
          }
        });
      }
      if (urlBox.parentElement !== host) host.prepend(urlBox);
    } else if (urlBox) {
      urlBox.remove();
    }

    // 2. Asking Price Discount Scenario strictly on Site Builder
    let cutBox = document.getElementById("k16AskCutBox");
    if (curRoute === "sandbox") {
      const host = visibleSection(["sandbox-view", "v8Cards"], [/sandbox|builder/]);
      if (!cutBox) {
        const saved = readJson(CUT_KEY, { ask: 0, cutPct: 0 });
        cutBox = document.createElement("div");
        cutBox.id = "k16AskCutBox";
        cutBox.className = "k16-card";
        cutBox.innerHTML = `
          <strong>Asking Price Discount Scenario</strong>
          <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:6px;font-size:12px;">
            <label>Asking Price ($): <input id="k16AskInput" type="number" step="1000" value="${saved.ask || ""}" style="width:130px;padding:4px;"></label>
            <label>Price Cut (%): <input id="k16CutPct" type="range" min="0" max="40" step="1" value="${saved.cutPct || 0}"> <span id="k16CutLbl">${saved.cutPct || 0}%</span></label>
            <span id="k16CutOut" style="font-weight:700;color:#0f2342;"></span>
          </div>
        `;
        const recalc = () => {
          const ask = num(cutBox.querySelector("#k16AskInput")) || num(document.getElementById("a-land"));
          const cutPct = Number(cutBox.querySelector("#k16CutPct").value || 0);
          cutBox.querySelector("#k16CutLbl").textContent = cutPct + "%";
          const target = Math.max(0, ask * (1 - cutPct / 100));
          const savings = Math.max(0, ask - target);
          writeJson(CUT_KEY, { ask, cutPct });
          cutBox.querySelector("#k16CutOut").textContent = `Target Price: $${Math.round(target).toLocaleString()} (Savings: $${Math.round(savings).toLocaleString()})`;
        };
        cutBox.querySelector("#k16AskInput").addEventListener("input", recalc);
        cutBox.querySelector("#k16CutPct").addEventListener("input", recalc);
        recalc();
      }
      if (cutBox.parentElement !== host) host.prepend(cutBox);
    } else if (cutBox) {
      cutBox.remove();
    }

    // 3. Capital Structure strictly on Capital
    let capBox = document.getElementById("k16CapBox");
    if (curRoute === "capital") {
      const host = visibleSection(["capital-view", "capital-panel", "kigerCapV9"], [/capital/]);
      if (!capBox) {
        const cur = localStorage.getItem(CAP_KEY) || "all_equity";
        capBox = document.createElement("div");
        capBox.id = "k16CapBox";
        capBox.className = "k16-card";
        capBox.innerHTML = `
          <strong>Capital Structure:</strong>
          <label style="margin-left:8px;"><input type="radio" name="k16Cap" value="all_equity" ${cur === "all_equity" ? "checked" : ""}> All-Equity / Self-Funded</label>
          <label style="margin-left:8px;"><input type="radio" name="k16Cap" value="bank_debt" ${cur === "bank_debt" ? "checked" : ""}> Self-Funded + Bank Loan</label>
          <label style="margin-left:8px;"><input type="radio" name="k16Cap" value="lp_gp" ${cur === "lp_gp" ? "checked" : ""}> LP / GP Split</label>
        `;
        capBox.addEventListener("change", (e) => {
          if (e.target && e.target.name === "k16Cap") {
            localStorage.setItem(CAP_KEY, e.target.value);
            const lp = host.querySelector("[id*='lp-gp'], [class*='lp-gp'], [data-lp-gp]");
            if (lp) lp.style.display = e.target.value === "lp_gp" ? "" : "none";
          }
        });
      }
      if (capBox.parentElement !== host) host.prepend(capBox);
    } else if (capBox) {
      capBox.remove();
    }

    // 4. Underwrite ordering, soft verdict badge, and lot sync
    if (curRoute === "desk") {
      const uw = document.getElementById("uw-card")?.closest("section, div");
      const pipe = document.querySelector("[id*='pipeline'], [data-section='pipeline']");
      if (uw && pipe && uw.parentElement === pipe.parentElement && (pipe.compareDocumentPosition(uw) & Node.DOCUMENT_POSITION_FOLLOWING)) {
        pipe.parentElement.appendChild(uw);
      }
      document.querySelectorAll("*").forEach((el) => {
        if (el.children.length > 0) return;
        const t = (el.textContent || "").trim();
        if (/VERDICT:\s*FAIL\s*\/\s*HOLD|^FAIL\s*\/\s*HOLD$/i.test(t)) {
          el.classList.add("k16-verdict-soft");
          el.style.background = "";
        }
      });
      const yields = readJson(YIELD_KEY, {});
      const sel = document.getElementById("v8DealSelect");
      const key = String(sel?.value || "").replace(/^\d+\s+/, "").trim().toLowerCase();
      const lots = yields[key] || document.querySelectorAll("#v8Cards [data-parcel], #v8Cards tr").length || 0;
      const lotOut = document.getElementById("uw-lots") || document.getElementById("a-lots");
      if (lotOut && lots > 0) {
        if ("value" in lotOut) lotOut.value = String(lots);
        else lotOut.textContent = String(lots);
      }
    }
  }

  function run() {
    if (syncing) return;
    syncing = true;
    try {
      const cur = route();
      document.body.dataset.route = cur;
      injectCss();
      scrubJunkTextAndSelectors();
      placeRouteWidgets(cur);
    } finally {
      syncing = false;
    }
  }

  const obs = new MutationObserver(() => {
    clearTimeout(window.__K16_OBS_T__);
    window.__K16_OBS_T__ = setTimeout(run, 120);
  });

  document.addEventListener("DOMContentLoaded", () => {
    run();
    obs.observe(document.body, { childList: true, subtree: true });
  });
  window.addEventListener("hashchange", () => setTimeout(run, 120));
  setTimeout(run, 350);
})();

(function () {
  if (window.__KIGER_V16_PARITY_TAIL__) return;
  window.__KIGER_V16_PARITY_TAIL__ = true;

  const YIELD_KEY = "kiger_site_yield_v14";
  const CUT_KEY = "kiger_ask_cut_v16";
  const CAP_KEY = "kiger_capital_mode_v15";

  function readJson(key, fb) {
    try {
      const v = JSON.parse(localStorage.getItem(key) || "null");
      return v && typeof v === "object" ? v : fb;
    } catch (_) {
      return fb;
    }
  }

  function syncEconomicsAcrossTabs() {
    const sel = document.getElementById("v8DealSelect");
    const key = String(sel?.value || "").replace(/^\d+\s+/, "").trim().toLowerCase();
    const yields = readJson(YIELD_KEY, {});
    const cut = readJson(CUT_KEY, { ask: 0, cutPct: 0 });
    const capMode = localStorage.getItem(CAP_KEY) || "all_equity";

    const lots = Number(yields[key] || 0);
    if (lots > 0) {
      ["a-lots", "assump-lots", "uw-lots", "cost-lot-count"].forEach((id) => {
        const el = document.getElementById(id);
        if (!el) return;
        if ("value" in el && String(el.value) !== String(lots)) {
          el.value = String(lots);
          el.dispatchEvent(new Event("change", { bubbles: true }));
        }
      });
    }

    if (cut.ask > 0) {
      const target = Math.max(0, cut.ask * (1 - (Number(cut.cutPct) || 0) / 100));
      const landEl = document.getElementById("a-land");
      if (landEl && "value" in landEl && !landEl.dataset.k16Locked) {
        landEl.dataset.k16Target = String(Math.round(target));
      }
    }

    const capHost = document.querySelector("[data-section='capital'], #capital-panel, #kigerCapV9");
    if (capHost) {
      const lp = capHost.querySelector("[id*='lp-gp'], [class*='lp-gp'], [data-lp-gp]");
      if (lp) lp.style.display = capMode === "lp_gp" ? "" : "none";
    }
  }

  document.addEventListener("DOMContentLoaded", () => setTimeout(syncEconomicsAcrossTabs, 250));
  window.addEventListener("hashchange", () => setTimeout(syncEconomicsAcrossTabs, 200));
  document.addEventListener("input", (e) => {
    if (e.target && (e.target.id === "k16AskInput" || e.target.id === "k16CutPct" || e.target.id === "k14LotCountInput")) {
      setTimeout(syncEconomicsAcrossTabs, 80);
    }
  });
})();
