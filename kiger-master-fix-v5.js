(function () {
  if (window.__KIGER_MASTER_FIX_V5__) return;
  window.__KIGER_MASTER_FIX_V5__ = true;

  const V8_DB_KEY = "kiger_v8_deals_db";
  const SNAP_KEY = "kiger_pre_sync_snapshot_v1";
  const ARCHIVE_KEY = "kiger_archived_deals_v1";

  const TAB_LABELS = {
    scout: "Scout",
    sandbox: "Site Builder",
    costs: "Costs & Bids",
    capital: "Capital",
    desk: "Underwrite",
    report: "Memo",
    assumptions: "Assumptions",
    settings: "Settings"
  };

  function escHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function safeReadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : fallback;
    } catch (err) {
      try { localStorage.setItem(key + "_corrupt_" + Date.now(), localStorage.getItem(key) || ""); } catch (_) {}
      return fallback;
    }
  }

  function safeWriteJson(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (_) {}
  }

  function injectMasterCss() {
    if (document.getElementById("kigerMasterCssV5")) return;
    const st = document.createElement("style");
    st.id = "kigerMasterCssV5";
    st.textContent = `
      nav.topnav button[data-tab] {
        border-radius: 6px;
        font-weight: 600;
        transition: background-color 120ms ease, color 120ms ease;
      }
      nav.topnav button[data-tab].active,
      nav.topnav button[data-tab][aria-pressed="true"] {
        background: #0f2342 !important;
        color: #ffffff !important;
        border-color: #0f2342 !important;
      }
      #kigerLiveDealBar, #kigerSandboxBottomBar, #kigerS1BoundaryBar {
        background: #0f2342 !important;
        color: #f8fafc !important;
        border: 1px solid #1e3a8a !important;
        border-radius: 10px !important;
      }
      #kigerAssumptionsSection {
        background: #ffffff;
        border: 1px solid #cbd5e1;
        border-radius: 10px;
      }
      @media print {
        nav.topnav, #kigerLiveDealBar, #kigerSandboxBottomBar, #kigerS1BoundaryBar, [data-kiger-del-deal], [data-kiger-step-back] {
          display: none !important;
        }
      }
    `;
    document.head.appendChild(st);
  }

  function syncTabsAndSections() {
    const h = (location.hash || "").toLowerCase();
    let active = "scout";
    if (h.includes("/sandbox")) active = "sandbox";
    else if (h.includes("/costs")) active = "costs";
    else if (h.includes("/capital")) active = "capital";
    else if (h.includes("/desk")) active = "desk";
    else if (h.includes("/report")) active = "report";
    else if (h.includes("/assumptions")) active = "assumptions";
    else if (h.includes("/settings")) active = "settings";

    document.querySelectorAll("nav.topnav button[data-tab]").forEach((btn) => {
      const key = btn.getAttribute("data-tab");
      if (TAB_LABELS[key] && btn.textContent.trim() !== TAB_LABELS[key]) {
        btn.textContent = TAB_LABELS[key];
      }
      const isAct = key === active;
      btn.classList.toggle("active", isAct);
      btn.setAttribute("aria-pressed", isAct ? "true" : "false");
    });

    const assumpSec = document.getElementById("kigerAssumptionsSection");
    if (assumpSec) {
      assumpSec.style.setProperty("display", active === "assumptions" ? "block" : "none", "important");
    }
  }

  function applyCodebookDefaultsToCosts() {
    const book = window.KigerAssumptions && typeof window.KigerAssumptions.get === "function"
      ? window.KigerAssumptions.get()
      : null;
    if (!book) return;
    const contEl = document.getElementById("a-cont-pct");
    const taxEl = document.getElementById("a-tax");
    if (contEl && !contEl.dataset.userEdited && book.site && book.site.contingencyPct != null) {
      contEl.value = Math.round(Number(book.site.contingencyPct) * (Number(book.site.contingencyPct) <= 1 ? 100 : 1));
    }
    if (taxEl && !taxEl.dataset.userEdited && book.site && book.site.propertyTaxPerYr != null) {
      taxEl.value = Number(book.site.propertyTaxPerYr) || 3200;
    }
  }

  function capturePreSyncSnapshot() {
    const snap = {
      at: new Date().toISOString(),
      land: document.getElementById("a-land")?.value ?? "",
      road: document.getElementById("a-road")?.value ?? "",
      util: document.getElementById("a-util")?.value ?? "",
      acres: document.getElementById("d-acres")?.value ?? "",
      lots: document.getElementById("d-lots")?.value ?? ""
    };
    safeWriteJson(SNAP_KEY, snap);
  }

  function restorePreSyncSnapshot() {
    const snap = safeReadJson(SNAP_KEY, null);
    if (!snap) return;
    [["a-land", snap.land], ["a-road", snap.road], ["a-util", snap.util], ["d-acres", snap.acres], ["d-lots", snap.lots]].forEach(([id, val]) => {
      const el = document.getElementById(id);
      if (el && val !== "") {
        el.value = val;
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
      }
    });
    try { if (typeof renderCostSheet === "function") renderCostSheet(); } catch (_) {}
    try { if (typeof renderUnderwriting === "function") renderUnderwriting(); } catch (_) {}
  }

  function injectUndoAndBundleControls() {
    const bar = document.getElementById("kigerSandboxBottomBar");
    if (!bar) return;

    if (!bar.querySelector("#kigerUndoSyncBtn")) {
      const undo = document.createElement("button");
      undo.id = "kigerUndoSyncBtn";
      undo.type = "button";
      undo.textContent = "Undo Last Sync";
      undo.style.cssText = "padding:7px 11px;border-radius:7px;border:1px solid #94a3b8;background:#334155;color:#fff;font-weight:700;cursor:pointer;";
      undo.addEventListener("click", restorePreSyncSnapshot);
      bar.appendChild(undo);
    }

    if (!bar.querySelector("#kigerExportBundleBtn")) {
      const exp = document.createElement("button");
      exp.id = "kigerExportBundleBtn";
      exp.type = "button";
      exp.textContent = "Export Audit JSON";
      exp.style.cssText = "padding:7px 11px;border-radius:7px;border:1px solid #60a5fa;background:#1e3a8a;color:#fff;font-weight:700;cursor:pointer;";
      exp.addEventListener("click", () => {
        const bundle = {
          exportedAt: new Date().toISOString(),
          v8Deals: safeReadJson(V8_DB_KEY, {}),
          archivedDeals: safeReadJson(ARCHIVE_KEY, []),
          assumptions: window.KigerAssumptions ? window.KigerAssumptions.get() : {},
          preSyncSnapshot: safeReadJson(SNAP_KEY, null)
        };
        const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "kiger-land-studio-audit-" + new Date().toISOString().slice(0, 10) + ".json";
        a.click();
        URL.revokeObjectURL(url);
      });
      bar.appendChild(exp);
    }

    const origPush = window.kigerPushSandboxToCostsAndDesk;
    if (typeof origPush === "function" && !origPush.__kigerWrapped) {
      const wrapped = function (tab) {
        capturePreSyncSnapshot();
        return origPush(tab);
      };
      wrapped.__kigerWrapped = true;
      window.kigerPushSandboxToCostsAndDesk = wrapped;
    }
  }

  function quarantineArchivedDeals() {
    const archived = new Set(safeReadJson(ARCHIVE_KEY, []).map((x) => String(x).toLowerCase()));
    if (!archived.size) return;
    if (Array.isArray(window.currentDeals)) {
      window.currentDeals = window.currentDeals.filter((d) => !archived.has(String(d.name || "").toLowerCase()));
    }
    const gSel = document.getElementById("global-deal");
    if (gSel) {
      Array.from(gSel.options).forEach((o) => {
        if (archived.has((o.textContent || "").trim().toLowerCase())) o.remove();
      });
    }
  }

  document.addEventListener("input", (e) => {
    if (e.target && (e.target.id === "a-cont-pct" || e.target.id === "a-tax")) {
      e.target.dataset.userEdited = "1";
    }
  });

  window.addEventListener("beforeunload", () => {
    const v8 = safeReadJson(V8_DB_KEY, {});
    safeWriteJson(V8_DB_KEY, v8);
  });

  injectMasterCss();
  setInterval(() => {
    syncTabsAndSections();
    applyCodebookDefaultsToCosts();
    injectUndoAndBundleControls();
    quarantineArchivedDeals();
  }, 750);

  window.__kigerEscHtml = escHtml;
})();
