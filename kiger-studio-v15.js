(function () {
  if (window.__KIGER_STUDIO_V15__) return;
  window.__KIGER_STUDIO_V15__ = true;

  const NOTES_KEY = "kiger_parcel_notes_v14";
  const YIELD_KEY = "kiger_site_yield_v14";
  const SENS_KEY = "kiger_land_sens_v15";
  const CAP_MODE_KEY = "kiger_capital_mode_v15";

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

  function injectStyles() {
    if (document.getElementById("k15Styles")) return;
    const s = document.createElement("style");
    s.id = "k15Styles";
    s.textContent = `
      [id*="mode-idle"], [class*="mode-idle"], #v8DrawStatus,
      [id*="unequal-topo"], [class*="unequal-topo"],
      [id*="base-util"], [data-testid*="base-util"],
      [id*="comp-per-ac"], [data-testid*="comp-per-ac"] { display: none !important; }

      .k15-hide-chip { display: none !important; }
      #v8ClipRoadToggle, #v8DropGrid { display: none !important; }
      button[id*="pull"], button[class*="pull"] {
        background: #0f2342 !important;
        color: #ffffff !important;
        border: 1px solid #1e3a8a !important;
        border-radius: 6px !important;
      }

      /* Costs & Bids spacing fix */
      table[id*="cost"] td, table[id*="cost"] th,
      [class*="cost-row"] > * {
        color: #0f172a;
        vertical-align: middle;
        padding: 6px 8px;
      }

      /* Settings contrast & single-panel cleanup */
      [data-panel="settings"], #settings-panel, #assumptions-settings {
        background: #ffffff !important;
        color: #0f172a !important;
      }
      [data-panel="settings"] *, #settings-panel * {
        color: #0f172a;
      }

      #k15LinkImporter, #k15LandSensitivity, #k15CapModeBox, #k15ParcelNotesTabView {
        margin: 10px 0;
        padding: 12px;
        border: 1px solid #94a3b8;
        border-radius: 8px;
        background: #f8fafc;
        color: #0f172a;
      }
      #k15ParcelNotesTabView table { width: 100%; border-collapse: collapse; font-size: 12px; }
      #k15ParcelNotesTabView th, #k15ParcelNotesTabView td { border: 1px solid #cbd5e1; padding: 6px; }
    `;
    document.head.appendChild(s);
  }

  function scrubScoutDefaults() {
    // Remove hardcoded $2,999,000 / 2999000 values
    document.querySelectorAll("input, span, div, p, strong").forEach((el) => {
      if (el.tagName === "INPUT") {
        const raw = String(el.value || "").replace(/[^0-9]/g, "");
        if (raw === "2999000" || raw === "2960300") {
          el.value = "";
          el.placeholder = "Enter ask ($)";
          el.dispatchEvent(new Event("input", { bubbles: true }));
        }
      } else if (el.children.length === 0 && /\$?\s*2,999,000/.test(el.textContent || "")) {
        el.textContent = (el.textContent || "").replace(/\$?\s*2,999,000/g, "$0");
      }
    });

    // Uncheck / disable Auto Yield
    document.querySelectorAll("input[type='checkbox']").forEach((cb) => {
      const lbl = (cb.closest("label")?.textContent || cb.id || cb.name || "").toLowerCase();
      if (/auto\s*yield|auto-subdivide/.test(lbl) && cb.checked) {
        cb.checked = false;
        cb.dispatchEvent(new Event("change", { bubbles: true }));
      }
    });

    // Hide the 7 quick-county chips on Scout
    const favCounties = ["forsyth", "guilford", "davie", "davidson", "alamance", "randolph", "stokes"];
    document.querySelectorAll("button, a, .chip, .pill").forEach((el) => {
      const t = (el.textContent || "").trim().toLowerCase();
      if (favCounties.includes(t) || favCounties.includes(t.replace(/\s+county$/, ""))) {
        if (el.closest("#topnav, nav.topnav")) return;
        el.classList.add("k15-hide-chip");
      }
    });

    // Hide "no automatic 1.5 acreage rule" banner on Page 1 / cards
    document.querySelectorAll("*").forEach((el) => {
      if (el.children.length === 0 && /no automatic 1\.5\s*(ac|acreage)/i.test(el.textContent || "")) {
        const box = el.closest("section, div, p") || el;
        box.style.display = "none";
      }
    });

    // Add Listing URL / QR-link importer on Scout
    const scoutHost = document.getElementById("global-deal")?.closest("section, div") || document.querySelector("main");
    if (scoutHost && !document.getElementById("k15LinkImporter")) {
      const box = document.createElement("div");
      box.id = "k15LinkImporter";
      box.innerHTML = `
        <strong>Listing Link / QR URL Import (Zillow, Land.com, LandWatch, Crexi, LoopNet)</strong>
        <div style="display:flex;gap:8px;margin-top:6px;flex-wrap:wrap;">
          <input id="k15ListingUrl" type="url" placeholder="Paste listing URL or decoded QR link..." style="flex:1;min-width:240px;padding:6px 8px;">
          <button id="k15ParseUrlBtn" type="button">Prefill Land Fields</button>
          <span id="k15UrlStatus" style="font-size:12px;align-self:center;color:#334155;"></span>
        </div>
        <div style="font-size:11px;color:#475569;margin-top:4px;">
          Extracts address/slug & optional ask/acreage hints only; leaves Hold Months, LTC, Debt IR, Close Date, and Lot Count blank for manual entry.
        </div>
      `;
      scoutHost.prepend(box);

      box.querySelector("#k15ParseUrlBtn").addEventListener("click", () => {
        const raw = (box.querySelector("#k15ListingUrl").value || "").trim();
        if (!raw) return;
        try {
          const u = new URL(raw);
          const slug = decodeURIComponent(u.pathname).replace(/[-_/]+/g, " ").replace(/\b(nc|homedetails|property|lot|acres?)\b/gi, " ").trim();
          const priceMatch = raw.match(/(?:price|ask)[=_-]?([0-9]{5,8})/i);
          const acreMatch = raw.match(/([0-9]+(?:\.[0-9]+)?)[_-]?acres?/i);

          const addrInput = document.querySelector("#p-search, input[placeholder*='address' i], input[name*='address' i]");
          if (addrInput && slug) {
            addrInput.value = slug.slice(0, 80);
            addrInput.dispatchEvent(new Event("input", { bubbles: true }));
          }
          const askInput = document.querySelector("input[id*='ask' i], input[id*='land-bid' i], input[name*='ask' i]");
          if (askInput && priceMatch) {
            askInput.value = priceMatch[1];
            askInput.dispatchEvent(new Event("input", { bubbles: true }));
          }
          const acInput = document.querySelector("input[id*='acre' i], input[name*='acre' i]");
          if (acInput && acreMatch) {
            acInput.value = acreMatch[1];
            acInput.dispatchEvent(new Event("input", { bubbles: true }));
          }
          box.querySelector("#k15UrlStatus").textContent = "Prefilled from URL (verify ask, acreage, hold, LTC, IR & lots manually).";
        } catch (_) {
          box.querySelector("#k15UrlStatus").textContent = "Invalid URL format.";
        }
      });
    }
  }

  function addLandSensitivityAndSyncSubparcels() {
    const builderHost = document.getElementById("v8Cards")?.parentElement;
    if (builderHost && !document.getElementById("k15LandSensitivity")) {
      const saved = readJson(SENS_KEY, { discountPct: 0, termsCredit: 0 });
      const panel = document.createElement("div");
      panel.id = "k15LandSensitivity";
      panel.innerHTML = `
        <strong>MECE Land Price & Terms Sensitivity</strong>
        <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin-top:6px;font-size:12px;">
          <label>Negotiated Price Cut (%):
            <input id="k15DiscPct" type="range" min="0" max="35" step="1" value="${saved.discountPct || 0}">
            <span id="k15DiscVal">${saved.discountPct || 0}%</span>
          </label>
          <label>Seller Terms / Carry Credit ($):
            <input id="k15TermsCredit" type="number" step="1000" value="${saved.termsCredit || 0}" style="width:110px;padding:4px;">
          </label>
          <span id="k15SensOut" style="font-weight:700;color:#0f2342;"></span>
        </div>
      `;
      builderHost.prepend(panel);

      const recalc = () => {
        const disc = Number(panel.querySelector("#k15DiscPct").value || 0);
        const credit = Number(panel.querySelector("#k15TermsCredit").value || 0);
        panel.querySelector("#k15DiscVal").textContent = disc + "%";
        writeJson(SENS_KEY, { discountPct: disc, termsCredit: credit });

        const landEl = document.getElementById("a-land");
        const baseLand = Number(String(landEl?.value || landEl?.textContent || "0").replace(/[^0-9.-]/g, "")) || 0;
        const adjLand = Math.max(0, baseLand * (1 - disc / 100) - credit);
        const savings = baseLand - adjLand;
        panel.querySelector("#k15SensOut").textContent =
          `Adj. Land: $${Math.round(adjLand).toLocaleString()} (Savings: $${Math.round(savings).toLocaleString()})`;
      };
      panel.querySelector("#k15DiscPct").addEventListener("input", recalc);
      panel.querySelector("#k15TermsCredit").addEventListener("input", recalc);
      recalc();
    }

    // Mirror Site Builder subparcels into Underwrite & Parcel Notes
    const notesStore = readJson(NOTES_KEY, {});
    const yieldStore = readJson(YIELD_KEY, {});
    const sel = document.getElementById("v8DealSelect");
    const activeKey = String(sel?.value || "active-deal").replace(/^\d+\s+/, "").trim().toLowerCase() || "active-deal";

    const v8Rows = Array.from(document.querySelectorAll("#v8Cards [data-parcel], #v8Cards .v8-parcel-card, #v8Cards tr"));
    if (v8Rows.length) {
      const mapped = v8Rows.slice(0, 24).map((r, i) => ({
        parcel: (r.querySelector("input, strong, .title")?.value || r.querySelector("strong, .title")?.textContent || `Parcel ${i + 1}`).trim(),
        condition: "Synced from Site Builder",
        estValue: (r.querySelector("input[type='number']")?.value || "").trim(),
        issue: "",
        action: ""
      })).filter((x) => x.parcel);
      if (mapped.length && (!notesStore[activeKey] || !notesStore[activeKey].length)) {
        notesStore[activeKey] = mapped;
        writeJson(NOTES_KEY, notesStore);
      }
    }

    // Reorder Underwrite so Pipeline sits above Active Deal + Verdict
    const uwPanel = document.getElementById("uw-card")?.closest("section, div");
    const pipeEl = document.querySelector("[id*='pipeline'], [data-section='pipeline']");
    if (uwPanel && pipeEl && uwPanel.parentElement === pipeEl.parentElement) {
      if (uwPanel.compareDocumentPosition(pipeEl) & Node.DOCUMENT_POSITION_FOLLOWING) {
        uwPanel.parentElement.insertBefore(pipeEl, uwPanel);
      }
    }
  }

  function addCapitalEquityModeAndDedupeSettings() {
    const capSection = document.querySelector("[data-section='capital'], #capital-panel, #kigerCapV9");
    if (capSection && !document.getElementById("k15CapModeBox")) {
      const savedMode = localStorage.getItem(CAP_MODE_KEY) || "all_equity";
      const box = document.createElement("div");
      box.id = "k15CapModeBox";
      box.innerHTML = `
        <strong>Funding Structure:</strong>
        <label style="margin-left:8px;"><input type="radio" name="k15CapMode" value="all_equity" ${savedMode === "all_equity" ? "checked" : ""}> All-Equity / Self-Funded (No LP/GP)</label>
        <label style="margin-left:8px;"><input type="radio" name="k15CapMode" value="bank_debt" ${savedMode === "bank_debt" ? "checked" : ""}> Self-Funded + Bank Loan</label>
        <label style="margin-left:8px;"><input type="radio" name="k15CapMode" value="lp_gp" ${savedMode === "lp_gp" ? "checked" : ""}> LP / GP JV</label>
      `;
      capSection.prepend(box);
      box.addEventListener("change", (e) => {
        if (e.target && e.target.name === "k15CapMode") {
          localStorage.setItem(CAP_MODE_KEY, e.target.value);
          const lpBox = capSection.querySelector("[id*='lp-gp'], [class*='lp-gp'], [data-lp-gp]");
          if (lpBox) lpBox.style.display = e.target.value === "lp_gp" ? "" : "none";
        }
      });
    }

    // Remove stray parcel notes inside Capital
    document.querySelectorAll("[data-section='capital'] #k14ParcelNotesPanel, #capital-panel #k14ParcelNotesPanel").forEach((el) => el.remove());

    // Collapse duplicate Settings buttons
    const settingsBtns = Array.from(document.querySelectorAll("button, a")).filter((el) =>
      /company\s*(and\s*)?buy\s*box|county\s*baseline\s*comps/i.test((el.textContent || "").trim())
    );
    if (settingsBtns.length > 1) {
      settingsBtns.slice(1).forEach((el) => el.remove());
      settingsBtns[0].textContent = "Organization & County Settings";
    }

    // Populate Parcel Notes tab view so it is never empty
    const notesHost = document.querySelector("[data-section='parcel-notes'], #parcel-notes-panel") || document.querySelector("main");
    if (notesHost && !document.getElementById("k15ParcelNotesTabView")) {
      const notesStore = readJson(NOTES_KEY, {});
      const yieldStore = readJson(YIELD_KEY, {});
      const rows = Object.entries(notesStore).flatMap(([deal, arr]) =>
        (Array.isArray(arr) ? arr : []).map((r) => ({ deal, ...r }))
      );
      const view = document.createElement("section");
      view.id = "k15ParcelNotesTabView";
      view.innerHTML = `
        <strong>Shared Parcel Notes & Approved Lot Yields</strong>
        <div style="font-size:12px;margin:4px 0 8px;">Yield records saved: ${Object.keys(yieldStore).length} | Parcel rows: ${rows.length}</div>
        <table>
          <thead><tr><th>Deal</th><th>Parcel</th><th>Bucket</th><th>Est. Value</th><th>Notes / Action</th></tr></thead>
          <tbody>
            ${
              rows.length
                ? rows.map((r) => `<tr><td>${r.deal || ""}</td><td>${r.parcel || ""}</td><td>${r.condition || ""}</td><td>${r.estValue || ""}</td><td>${r.issue || ""} ${r.action || ""}</td></tr>`).join("")
                : `<tr><td colspan="5">No parcel notes synced yet. Add rows in Site Builder to populate this ledger.</td></tr>`
            }
          </tbody>
        </table>
      `;
      notesHost.appendChild(view);
    }
  }

  function run() {
    injectStyles();
    scrubScoutDefaults();
    addLandSensitivityAndSyncSubparcels();
    addCapitalEquityModeAndDedupeSettings();
  }

  document.addEventListener("DOMContentLoaded", run);
  window.addEventListener("hashchange", () => setTimeout(run, 140));
  setTimeout(run, 450);
})();
