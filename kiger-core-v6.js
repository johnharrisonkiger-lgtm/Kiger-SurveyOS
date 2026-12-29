(function () {
  if (window.__KIGER_CORE_V6__) return;
  window.__KIGER_CORE_V6__ = true;

  const V8_DB_KEY = "kiger_v8_deals_db";
  const SNAP_KEY = "kiger_snapshots_v6";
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

  function slugify(s) {
    return String(s || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
  }

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function writeJson(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (_) {}
  }

  function canonicalId(name, projectId) {
    if (projectId && String(projectId).trim()) return String(projectId).trim();
    return "local_" + slugify(name || "untitled_deal");
  }

  function applyThemeAndNav() {
    if (!document.getElementById("kigerCoreCssV6")) {
      const st = document.createElement("style");
      st.id = "kigerCoreCssV6";
      st.textContent = `
        nav.topnav button[data-tab] { border-radius: 6px; font-weight: 600; }
        nav.topnav button[data-tab].active,
        nav.topnav button[data-tab][aria-pressed="true"] {
          background: #0f2342 !important; color: #ffffff !important; border-color: #0f2342 !important;
        }
        [data-kiger-org-county-table="1"] { display: none !important; }
        .kiger-dirty-banner {
          display: inline-flex; align-items: center; gap: 6px; padding: 3px 8px;
          border-radius: 999px; background: #fef3c7; color: #92400e; font-size: 11px; font-weight: 700;
        }
        @media print {
          nav.topnav, #kigerLiveDealBar, #kigerSandboxBottomBar, #kigerS1BoundaryBar,
          [data-kiger-del-deal], [data-kiger-step-back] { display: none !important; }
        }
      `;
      document.head.appendChild(st);
    }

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
      if (TAB_LABELS[key] && btn.textContent.trim() !== TAB_LABELS[key]) btn.textContent = TAB_LABELS[key];
      const isAct = key === active;
      btn.classList.toggle("active", isAct);
      btn.setAttribute("aria-pressed", isAct ? "true" : "false");
    });

    const assump = document.getElementById("kigerAssumptionsSection");
    if (assump) assump.style.setProperty("display", active === "assumptions" ? "block" : "none", "important");

    document.querySelectorAll("section, div").forEach((el) => {
      if (el.id === "kigerAssumptionsSection" || el.dataset.kigerDeduped) return;
      const hEl = el.querySelector("h2, h3, h4, strong");
      if (hEl && /org county baseline/i.test(hEl.textContent || "")) {
        el.dataset.kigerDeduped = "1";
        const tbl = el.querySelector("table");
        if (tbl) tbl.setAttribute("data-kiger-org-county-table", "1");
      }
    });
  }

  let dirtyState = false;
  window.KigerCore = {
    slugify,
    readJson,
    writeJson,
    canonicalId,
    markDirty(v) { dirtyState = Boolean(v); },
    isDirty() { return dirtyState; },
    saveSnapshot(stage, dealKey, payload) {
      const snaps = readJson(SNAP_KEY, {});
      const id = canonicalId(dealKey);
      snaps[id] = snaps[id] || [];
      snaps[id].unshift({ id: stage + "_" + Date.now(), stage, at: new Date().toISOString(), payload });
      snaps[id] = snaps[id].slice(0, 15);
      writeJson(SNAP_KEY, snaps);
      return snaps[id][0];
    },
    listSnapshots(dealKey) {
      const snaps = readJson(SNAP_KEY, {});
      return snaps[canonicalId(dealKey)] || [];
    },
    archiveDeal(dealName, reason) {
      const list = readJson(ARCHIVE_KEY, []);
      const entry = { name: String(dealName || "").trim(), reason: String(reason || "Archived").trim(), at: new Date().toISOString() };
      if (entry.name && !list.some((x) => x.name.toLowerCase() === entry.name.toLowerCase())) list.push(entry);
      writeJson(ARCHIVE_KEY, list);
      const v8 = readJson(V8_DB_KEY, {});
      Object.keys(v8).forEach((k) => { if (k.toLowerCase() === entry.name.toLowerCase()) delete v8[k]; });
      writeJson(V8_DB_KEY, v8);
    },
    refreshUI: applyThemeAndNav
  };

  document.addEventListener("input", (e) => {
    if (e.target && e.target.closest("#kigerV8Sandbox, #gis-map, section")) dirtyState = true;
  });
  window.addEventListener("beforeunload", (e) => {
    if (!dirtyState) return;
    e.preventDefault();
    e.returnValue = "";
  });
  window.addEventListener("hashchange", () => requestAnimationFrame(applyThemeAndNav));
  document.addEventListener("DOMContentLoaded", applyThemeAndNav);
  setTimeout(applyThemeAndNav, 250);
})();
