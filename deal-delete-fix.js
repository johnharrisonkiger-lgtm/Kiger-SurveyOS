(function () {
  const V8_DB_KEY = "kiger_v8_deals_db";
  const BUS_KEY = "kiger_active_deal_bus_v1";
  const HANDOFF_KEY = "kiger_scout_handoff_v1";

  function readJson(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback)); }
    catch (_) { return fallback; }
  }

  function writeJson(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (_) {}
  }

  function getSelectedDealInfo() {
    const gSel = document.getElementById("global-deal");
    const v8Sel = document.getElementById("v8DealSelect");
    const projectId = (gSel && gSel.value) || "";
    const projectName = (gSel && gSel.selectedOptions && gSel.selectedOptions[0] && gSel.selectedOptions[0].textContent.trim()) || "";
    const v8Name = (v8Sel && v8Sel.value) || projectName || "";
    return { projectId, projectName, v8Name };
  }

  function purgeLocalDealRecords(info) {
    const names = new Set([info.projectName, info.v8Name].map((s) => (s || "").trim().toLowerCase()).filter(Boolean));

    // 1. Remove from sandbox v8 DB
    const v8Db = readJson(V8_DB_KEY, {});
    Object.keys(v8Db).forEach((k) => {
      if (names.has(k.trim().toLowerCase())) delete v8Db[k];
    });
    writeJson(V8_DB_KEY, v8Db);

    // 2. Scrub matching keys from deal-desk localStorage maps
    if (info.projectId) {
      Object.keys(localStorage).forEach((k) => {
        if (k.includes(info.projectId)) {
          try { localStorage.removeItem(k); } catch (_) {}
        }
        if (/cost_sheet|gates|tasks|estimates|draws|close_dates/i.test(k)) {
          const obj = readJson(k, null);
          if (obj && typeof obj === "object" && !Array.isArray(obj) && info.projectId in obj) {
            delete obj[info.projectId];
            writeJson(k, obj);
          }
        }
      });
    }

    // 3. Clear stale active pointers if they matched
    const bus = readJson(BUS_KEY, null);
    if (bus && names.has((bus.dealName || "").trim().toLowerCase())) {
      try { localStorage.removeItem(BUS_KEY); } catch (_) {}
    }
    const handoff = readJson(HANDOFF_KEY, null);
    if (handoff && names.has((handoff.dealName || handoff.name || "").trim().toLowerCase())) {
      try { localStorage.removeItem(HANDOFF_KEY); } catch (_) {}
    }
  }

  async function deleteActiveDealEverywhere(opts = {}) {
    const info = getSelectedDealInfo();
    const label = info.projectName || info.v8Name || info.projectId;
    if (!label) return;

    const ok = window.confirm(
      `Delete "${label}" from local sandbox/desk stores across Sections 1-6` +
      (opts.remote ? " AND attempt Supabase projects delete?" : "?")
    );
    if (!ok) return;

    purgeLocalDealRecords(info);

    // Optional Supabase cleanup when sb client and project_id are present
    if (opts.remote && info.projectId && window.sb && typeof window.sb.from === "function") {
      try {
        await window.sb.from("project_quotes").delete().eq("project_id", info.projectId);
        await window.sb.from("project_notes").delete().eq("project_id", info.projectId);
        await window.sb.from("projects").delete().eq("id", info.projectId);
      } catch (err) {
        console.warn("Supabase delete warning:", err);
      }
    }

    // Reset selectors to next remaining deal or blank
    const v8Sel = document.getElementById("v8DealSelect");
    if (v8Sel) {
      const rem = Array.from(v8Sel.options).filter((o) => !label || (o.value || "").toLowerCase() !== label.toLowerCase());
      v8Sel.value = rem[0] ? rem[0].value : "";
      v8Sel.dispatchEvent(new Event("change", { bubbles: true }));
    }

    const gSel = document.getElementById("global-deal");
    if (gSel && info.projectId) {
      const opt = Array.from(gSel.options).find((o) => o.value === info.projectId);
      if (opt) opt.remove();
      gSel.dispatchEvent(new Event("change", { bubbles: true }));
    }

    try { if (typeof window.loadDeals === "function") await window.loadDeals(); } catch (_) {}
    try { if (typeof window.renderUnderwriting === "function") window.renderUnderwriting(); } catch (_) {}
    try { if (typeof window.renderCostSheet === "function") window.renderCostSheet(); } catch (_) {}
    try { if (typeof window.renderEarnings === "function") window.renderEarnings(); } catch (_) {}
    try { if (typeof window.renderReport === "function") window.renderReport(); } catch (_) {}
  }

  function injectDeleteButtons() {
    // 1. Add Delete Deal button next to Refresh/Export toolbar on Sections 2, 3, 4, 5
    document.querySelectorAll("section").forEach((sec) => {
      if (sec.querySelector("[data-kiger-del-deal]")) return;
      const refreshBtn = Array.from(sec.querySelectorAll("button")).find((b) => /refresh/i.test((b.textContent || "").trim()));
      if (!refreshBtn || !refreshBtn.parentElement) return;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.setAttribute("data-kiger-del-deal", "1");
      btn.textContent = "Delete Deal";
      btn.style.cssText = "padding:6px 10px;border-radius:6px;border:1px solid #dc2626;background:#fff;color:#b91c1c;font-weight:700;cursor:pointer;margin-left:6px;";
      btn.addEventListener("click", () => deleteActiveDealEverywhere({ remote: true }));
      refreshBtn.parentElement.appendChild(btn);
    });

    // 2. Add Delete Deal button inside 1.5 Site Sandbox bottom bar
    const bottomBar = document.getElementById("kigerSandboxBottomBar");
    if (bottomBar && !bottomBar.querySelector("[data-kiger-del-deal]")) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.setAttribute("data-kiger-del-deal", "1");
      btn.textContent = "Delete Deal";
      btn.style.cssText = "padding:7px 12px;border-radius:7px;border:1px solid #f87171;background:#7f1d1d;color:#fff;font-weight:700;cursor:pointer;";
      btn.addEventListener("click", () => deleteActiveDealEverywhere({ remote: true }));
      bottomBar.appendChild(btn);
    }

    // 3. Add Delete Deal button inside 6. Assumptions header
    const assumpHeader = document.querySelector("#kigerAssumptionsSection > div:first-child > div:last-child");
    if (assumpHeader && !assumpHeader.querySelector("[data-kiger-del-deal]")) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.setAttribute("data-kiger-del-deal", "1");
      btn.textContent = "Delete Active Deal";
      btn.style.cssText = "padding:7px 12px;border-radius:7px;border:1px solid #f87171;background:#7f1d1d;color:#fff;font-weight:700;cursor:pointer;";
      btn.addEventListener("click", () => deleteActiveDealEverywhere({ remote: true }));
      assumpHeader.appendChild(btn);
    }
  }

  window.kigerDeleteActiveDeal = deleteActiveDealEverywhere;
  setInterval(injectDeleteButtons, 600);
})();
