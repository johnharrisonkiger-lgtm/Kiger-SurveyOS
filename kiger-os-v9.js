(function () {
  if (window.__KIGER_OS_V9__) return;
  window.__KIGER_OS_V9__ = true;

  const DEALS_KEY = "kiger_deals_v7";
  const CAP_KEY = "kiger_capital_v9";
  const AUDIT_KEY = "kiger_audit_log_v9";

  const TAB_LABELS = {
    scout: "Scout",
    sandbox: "Site Builder",
    desk: "Underwrite",
    costs: "Costs & Bids",
    capital: "Capital",
    report: "Memo",
    assumptions: "Assumptions",
    settings: "Settings"
  };

  function readJson(k, fb) {
    try { return JSON.parse(localStorage.getItem(k) || JSON.stringify(fb)); }
    catch (_) { return fb; }
  }
  function writeJson(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {}
  }
  function logAudit(dealId, action, detail) {
    const log = readJson(AUDIT_KEY, []);
    log.unshift({ at: new Date().toISOString(), dealId: dealId || "global", action, detail });
    writeJson(AUDIT_KEY, log.slice(0, 250));
  }

  function applyStylesAndNav() {
    if (!document.getElementById("kigerOsV9Css")) {
      const s = document.createElement("style");
      s.id = "kigerOsV9Css";
      s.textContent = `
        nav.topnav button[data-tab], #topnav button[data-tab] { border-radius: 6px; font-weight: 600; }
        nav.topnav button[data-tab].active, #topnav button[data-tab][aria-pressed="true"] {
          background: #0f2342 !important; color: #ffffff !important; border-color: #0f2342 !important;
        }
        [data-kiger-org-county-table="1"] { display: none !important; }
        .kiger-gate-fail { background: #7f1d1d !important; color: #ffffff !important; font-weight: 800 !important; }
        @media print {
          nav.topnav, #topnav, [data-kiger-step-back], .re-agent-widget { display: none !important; }
        }
      `;
      document.head.appendChild(s);
    }

    const h = (location.hash || "").toLowerCase();
    let active = "scout";
    for (const k of ["sandbox", "desk", "costs", "capital", "report", "assumptions", "settings"]) {
      if (h.includes("/" + k)) { active = k; break; }
    }
    document.querySelectorAll("nav.topnav button[data-tab], #topnav button[data-tab]").forEach((btn) => {
      const k = btn.getAttribute("data-tab");
      if (TAB_LABELS[k] && btn.textContent.trim() !== TAB_LABELS[k]) btn.textContent = TAB_LABELS[k];
      const on = k === active;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function enforceHonestVerdicts() {
    document.querySelectorAll("*").forEach((el) => {
      if (el.children.length > 0) return;
      const t = (el.textContent || "").trim();
      if (/^(PASS|GREAT DEAL|GOOD DEAL)$/i.test(t)) {
        const host = el.closest(".card, section, tr, .memo-banner, [data-uw-panel]") || document.body;
        const txt = host.textContent || "";
        const negMoney = /-\$[0-9,]+/.test(txt);
        const negPct = /-\d+(\.\d+)?%/.test(txt);
        const zeroBasis = /ALL-IN BASIS\s*\$0\b|TRUE ALL-IN BASIS\s*\$0\b/i.test(txt);
        if (negMoney || negPct || zeroBasis) {
          el.textContent = zeroBasis ? "UNVERIFIED (0 BASIS)" : "FAIL / HOLD";
          el.classList.add("kiger-gate-fail");
        }
      }
    });
  }

  function dedupeDealRecords() {
    const map = readJson(DEALS_KEY, {});
    const seen = new Map();
    Object.entries(map).forEach(([id, rec]) => {
      const norm = String((rec && rec.name) || id).replace(/^\d+\s+/, "").trim().toLowerCase();
      if (!norm) return;
      if (!seen.has(norm)) seen.set(norm, { id, rec });
      else logAudit(id, "dedupe_flagged", "Duplicate of " + seen.get(norm).id);
    });
  }

  function injectCapitalStructureBar() {
    if (!(location.hash || "").toLowerCase().includes("/capital")) return;
    if (document.getElementById("kigerCapV9")) return;
    const sec = document.querySelector("section:not([style*='display: none'])");
    if (!sec) return;
    const cfg = readJson(CAP_KEY, { mode: "self_bank", ltc: 65, rate: 7.0, orig: 1.0, reserveMonths: 6 });
    const bar = document.createElement("div");
    bar.id = "kigerCapV9";
    bar.style.cssText = "padding:10px 14px;margin-bottom:12px;background:#0f2342;color:#fff;border-radius:8px;font-size:12px;display:flex;flex-wrap:wrap;gap:12px;align-items:center;";
    bar.innerHTML = `
      <strong>Capital Mode:</strong>
      <label><input type="radio" name="k9Cap" value="self_bank" ${cfg.mode === "self_bank" ? "checked" : ""}> Self-Funded + Bank (John &amp; Mason)</label>
      <label><input type="radio" name="k9Cap" value="cash" ${cfg.mode === "cash" ? "checked" : ""}> 100% Cash</label>
      <label><input type="radio" name="k9Cap" value="lp_gp" ${cfg.mode === "lp_gp" ? "checked" : ""}> LP / GP Syndication</label>
      <label>LTC % <input id="k9Ltc" type="number" value="${cfg.ltc}" style="width:56px;color:#0f172a;"></label>
      <label>Rate % <input id="k9Rate" type="number" step="0.1" value="${cfg.rate}" style="width:60px;color:#0f172a;"></label>
      <label>Orig % <input id="k9Orig" type="number" step="0.25" value="${cfg.orig}" style="width:58px;color:#0f172a;"></label>
      <label>Reserve Mo <input id="k9Res" type="number" value="${cfg.reserveMonths}" style="width:52px;color:#0f172a;"></label>
    `;
    sec.prepend(bar);
    bar.addEventListener("change", () => {
      const mode = bar.querySelector("input[name='k9Cap']:checked")?.value || "self_bank";
      const next = {
        mode,
        ltc: mode === "cash" ? 0 : Number(document.getElementById("k9Ltc")?.value || 65),
        rate: Number(document.getElementById("k9Rate")?.value || 7.0),
        orig: Number(document.getElementById("k9Orig")?.value || 1.0),
        reserveMonths: Number(document.getElementById("k9Res")?.value || 6)
      };
      writeJson(CAP_KEY, next);
      logAudit("capital", "mode_change", JSON.stringify(next));
    });
  }

  function syncAll() {
    applyStylesAndNav();
    enforceHonestVerdicts();
    dedupeDealRecords();
    injectCapitalStructureBar();
  }

  window.KigerOSV9 = { syncAll, logAudit, auditLog: () => readJson(AUDIT_KEY, []) };
  if (window.KigerStoreV7 && typeof window.KigerStoreV7.subscribe === "function") {
    window.KigerStoreV7.subscribe(syncAll);
  }
  document.addEventListener("DOMContentLoaded", syncAll);
  window.addEventListener("hashchange", () => setTimeout(syncAll, 120));
})();
