(function () {
  if (window.__KIGER_STUDIO_V16__) return;
  window.__KIGER_STUDIO_V16__ = true;

  const YIELD_KEY = "kiger_site_yield_v14";
  const CUT_KEY = "kiger_ask_cut_v16";
  const CAP_KEY = "kiger_capital_mode_v15";

  function route() {
    const h = (location.hash || "").toLowerCase();
    for (const r of ["sandbox", "desk", "costs", "capital", "report", "assumptions", "settings", "parcel-notes"]) {
      if (h.includes("/" + r)) return r;
    }
    return "scout";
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
    if (document.getElementById("k16Css")) return;
    const s = document.createElement("style");
    s.id = "k16Css";
    s.textContent = `
      #k14ParcelNotesPanel, #k15ParcelNotesTabView, #k15LandSensitivity,
      [id*="mode-idle"], [class*="mode-idle"], #v8DrawStatus,
      [id*="unequal-topo"], [class*="unequal-topo"] { display: none !important; }

      #k16UrlImport {
        display: none;
        margin: 10px 0;
        padding: 10px 12px;
        border: 1px solid #cbd5e1;
        border-radius: 8px;
        background: #f8fafc;
        color: #0f172a;
      }
      body[data-route="scout"] #k16UrlImport { display: block; }

      #k16AskCutBox {
        display: none;
        margin: 10px 0;
        padding: 10px 12px;
        border: 1px solid #cbd5e1;
        border-radius: 8px;
        background: #f8fafc;
        color: #0f172a;
      }
      body[data-route="sandbox"] #k16AskCutBox { display: block; }

      #k16CapBox {
        display: none;
        margin: 10px 0;
        padding: 10px 12px;
        border: 1px solid #cbd5e1;
        border-radius: 8px;
        background: #f8fafc;
        color: #0f172a;
      }
      body[data-route="capital"] #k16CapBox { display: block; }

      .k16-verdict-soft {
        background: #fef2f2 !important;
        color: #7f1d1d !important;
        border: 1px solid #fca5a5 !important;
        border-radius: 6px !important;
        padding: 4px 8px !important;
        font-weight: 700 !important;
      }
    `;
    document.head.appendChild(s);
  }

  function purgeLeakedWidgets() {
    if (document.getElementById("k15LinkImporter")) {
      document.getElementById("k15LinkImporter").remove();
    }
    document.querySelectorAll("section, div, p, span, strong").forEach((el) => {
      if (el.children.length > 0) return;
      const t = (el.textContent || "").trim();
      if (/mece\s*parcel\s*notes|shared\s*parcel\s*notes|approved\s*lot\s*yields|no\s*auto\s*1\.5/i.test(t)) {
        const host = el.closest("section, div") || el;
        if (!["BODY", "MAIN"].includes(host.tagName)) host.remove();
      }
    });
  }

  function mountScoutUrlImport() {
    if (document.getElementById("k16UrlImport")) return;
    const anchor = document.getElementById("global-deal")?.closest("section, div") || document.querySelector("main");
    if (!anchor) return;
    const box = document.createElement("div");
    box.id = "k16UrlImport";
    box.innerHTML = `
      <strong>Listing Link / URL Import</strong>
      <div style="display:flex;gap:8px;margin-top:6px;flex-wrap:wrap;">
        <input id="k16UrlInput" type="url" placeholder="Paste Zillow, Land.com, LandWatch, Crexi, or LoopNet URL..." style="flex:1;min-width:240px;padding:6px 8px;">
        <button id="k16UrlBtn" type="button">Import URL</button>
        <span id="k16UrlMsg" style="font-size:12px;align-self:center;color:#334155;"></span>
      </div>
    `;
    anchor.prepend(box);
    box.querySelector("#k16UrlBtn").addEventListener("click", () => {
      const raw = (box.querySelector("#k16UrlInput").value || "").trim();
      if (!raw) return;
      try {
        const u = new URL(raw);
        const slug = decodeURIComponent(u.pathname).replace(/[-_/]+/g, " ").replace(/\b(nc|homedetails|property|lot|acres?)\b/gi, " ").trim();
        const addr = document.querySelector("#p-search, input[placeholder*='address' i]");
        if (addr && slug) {
          addr.value = slug.slice(0, 80);
          addr.dispatchEvent(new Event("input", { bubbles: true }));
        }
        const askMatch = raw.match(/(?:price|ask)[=_-]?([0-9]{5,8})/i);
        const ask = document.querySelector("input[id*='ask' i], input[name*='ask' i]");
        if (ask && askMatch) {
          ask.value = askMatch[1];
          ask.dispatchEvent(new Event("input", { bubbles: true }));
        }
        box.querySelector("#k16UrlMsg").textContent = "Imported URL fields. Enter hold, LTC, IR, and lots manually.";
      } catch (_) {
        box.querySelector("#k16UrlMsg").textContent = "Enter a valid listing URL.";
      }
    });
  }

  function mountBuilderAskCut() {
    if (document.getElementById("k16AskCutBox")) return;
    const host = document.getElementById("v8Cards")?.parentElement;
    if (!host) return;
    const saved = readJson(CUT_KEY, { ask: 0, cutPct: 0 });
    const box = document.createElement("div");
    box.id = "k16AskCutBox";
    box.innerHTML = `
      <strong>Asking Price Discount Scenario</strong>
      <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:6px;font-size:12px;">
        <label>Asking Price ($): <input id="k16AskInput" type="number" step="1000" value="${saved.ask || ""}" style="width:130px;padding:4px;"></label>
        <label>Price Cut (%): <input id="k16CutPct" type="range" min="0" max="40" step="1" value="${saved.cutPct || 0}"> <span id="k16CutLbl">${saved.cutPct || 0}%</span></label>
        <span id="k16CutOut" style="font-weight:700;color:#0f2342;"></span>
      </div>
    `;
    host.prepend(box);
    const recalc = () => {
      const ask = num(box.querySelector("#k16AskInput")) || num(document.getElementById("a-land"));
      const cutPct = Number(box.querySelector("#k16CutPct").value || 0);
      box.querySelector("#k16CutLbl").textContent = cutPct + "%";
      const target = Math.max(0, ask * (1 - cutPct / 100));
      const savings = Math.max(0, ask - target);
      writeJson(CUT_KEY, { ask, cutPct });
      box.querySelector("#k16CutOut").textContent = `Target Price: $${Math.round(target).toLocaleString()} (Savings: $${Math.round(savings).toLocaleString()})`;
    };
    box.querySelector("#k16AskInput").addEventListener("input", recalc);
    box.querySelector("#k16CutPct").addEventListener("input", recalc);
    recalc();
  }

  function orderUnderwriteAndSoftenVerdict() {
    const uw = document.getElementById("uw-card")?.closest("section, div");
    const pipe = document.querySelector("[id*='pipeline'], [data-section='pipeline']");
    if (uw && pipe && uw.parentElement === pipe.parentElement) {
      if (pipe.compareDocumentPosition(uw) & Node.DOCUMENT_POSITION_FOLLOWING) {
        pipe.parentElement.appendChild(uw);
      }
    }

    document.querySelectorAll("*").forEach((el) => {
      if (el.children.length > 0) return;
      const t = (el.textContent || "").trim();
      if (/VERDICT:\s*FAIL\s*\/\s*HOLD/i.test(t) || /^FAIL\s*\/\s*HOLD$/i.test(t)) {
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

  function mountCapitalModes() {
    if (document.getElementById("k16CapBox")) return;
    const capHost = document.querySelector("[data-section='capital'], #capital-panel, #kigerCapV9");
    if (!capHost) return;
    const cur = localStorage.getItem(CAP_KEY) || "all_equity";
    const box = document.createElement("div");
    box.id = "k16CapBox";
    box.innerHTML = `
      <strong>Capital Structure:</strong>
      <label style="margin-left:8px;"><input type="radio" name="k16Cap" value="all_equity" ${cur === "all_equity" ? "checked" : ""}> All-Equity / Self-Funded</label>
      <label style="margin-left:8px;"><input type="radio" name="k16Cap" value="bank_debt" ${cur === "bank_debt" ? "checked" : ""}> Self-Funded + Bank Loan</label>
      <label style="margin-left:8px;"><input type="radio" name="k16Cap" value="lp_gp" ${cur === "lp_gp" ? "checked" : ""}> LP / GP Split</label>
    `;
    capHost.prepend(box);
    box.addEventListener("change", (e) => {
      if (e.target && e.target.name === "k16Cap") {
        localStorage.setItem(CAP_KEY, e.target.value);
        const lp = capHost.querySelector("[id*='lp-gp'], [class*='lp-gp'], [data-lp-gp]");
        if (lp) lp.style.display = e.target.value === "lp_gp" ? "" : "none";
      }
    });
  }

  function run() {
    document.body.dataset.route = route();
    injectCss();
    purgeLeakedWidgets();
    mountScoutUrlImport();
    mountBuilderAskCut();
    orderUnderwriteAndSoftenVerdict();
    mountCapitalModes();
  }

  document.addEventListener("DOMContentLoaded", run);
  window.addEventListener("hashchange", () => setTimeout(run, 140));
  setTimeout(run, 400);
})();
