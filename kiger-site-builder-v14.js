(function () {
  if (window.__KIGER_SITE_BUILDER_V14__) return;
  window.__KIGER_SITE_BUILDER_V14__ = true;

  const APPROVED_KEY = "kiger_approved_deals_v13";
  const TOMB_KEY = "kiger_deleted_deals_v12";
  const NOTES_KEY = "kiger_parcel_notes_v14";
  const YIELD_KEY = "kiger_site_yield_v14";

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

  function norm(v) {
    return String(v || "").replace(/^\d+\s+/, "").trim().toLowerCase();
  }

  function readSet(key) {
    try {
      const arr = JSON.parse(localStorage.getItem(key) || "[]");
      return new Set(Array.isArray(arr) ? arr.map(norm).filter(Boolean) : []);
    } catch (_) {
      return new Set();
    }
  }

  function readJson(key, fallback) {
    try {
      const raw = JSON.parse(localStorage.getItem(key) || "null");
      return raw && typeof raw === "object" ? raw : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function writeJson(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (_) {}
  }

  function applyThemeAndHideIdle() {
    if (document.getElementById("k14ThemeCss")) return;
    const style = document.createElement("style");
    style.id = "k14ThemeCss";
    style.textContent = `
      [id*="mode-idle"], [class*="mode-idle"], .mode-badge, #v8DrawStatus { display: none !important; }
      button[id*="pull"], button[class*="pull"], #v8ClipRoadToggle, #v8DropGrid {
        background: #0f2342 !important;
        color: #ffffff !important;
        border: 1px solid #334155 !important;
      }
      #k14ParcelNotesPanel {
        margin-top: 12px;
        padding: 12px;
        border: 1px solid #cbd5e1;
        border-radius: 8px;
        background: #f8fafc;
        color: #0f172a;
      }
      #k14ParcelNotesPanel table { width: 100%; border-collapse: collapse; font-size: 12px; }
      #k14ParcelNotesPanel th, #k14ParcelNotesPanel td { border: 1px solid #cbd5e1; padding: 6px; text-align: left; }
      #k14ParcelNotesPanel input, #k14ParcelNotesPanel select { width: 100%; padding: 4px 6px; font-size: 12px; }
    `;
    document.head.appendChild(style);
  }

  function renameSiteBuilderTitle() {
    document.querySelectorAll("button, a, h1, h2, h3, label, span").forEach((el) => {
      if (el.children.length > 0) return;
      const t = (el.textContent || "").trim();
      if (/1\.5\s*sandbox\s*(lite)?/i.test(t)) {
        el.textContent = t.replace(/1\.5\s*sandbox\s*(lite)?/i, "Site Builder");
      }
    });
  }

  function lockBuilderSelectToApprovedDeals() {
    const sel = document.getElementById("v8DealSelect");
    if (!sel) return;
    const approved = readSet(APPROVED_KEY);
    const tombs = readSet(TOMB_KEY);

    Array.from(sel.options).forEach((opt) => {
      const label = (opt.textContent || opt.value || "").trim();
      const key = norm(label);
      const isCounty = COUNTIES.has(key);
      const isJunk = !key || isCounty || /^(no parcel boundary|no estimates|needs audit|in progress|active deal)/i.test(label);
      if (isJunk || tombs.has(key)) {
        opt.remove();
        return;
      }
      if (approved.size > 0 && !approved.has(key)) {
        opt.hidden = true;
        opt.disabled = true;
      } else {
        opt.hidden = false;
        opt.disabled = false;
      }
    });
  }

  function disableRuleOfThumbAssumption() {
    if (typeof window.estimateLotsFromAcres === "function") {
      window.__KIGER_ORIG_LOT_EST__ = window.estimateLotsFromAcres;
      window.estimateLotsFromAcres = function () {
        return null;
      };
    }
    const yieldMap = readJson(YIELD_KEY, {});
    const sel = document.getElementById("v8DealSelect");
    const activeKey = norm(sel && sel.value);
    const lotCount = Number(yieldMap[activeKey] || 0);

    const targets = ["a-lots", "assump-lots", "uw-lots", "cost-lot-count"];
    targets.forEach((id) => {
      const el = document.getElementById(id);
      if (el && lotCount > 0) {
        if ("value" in el) el.value = String(lotCount);
        else el.textContent = String(lotCount);
        el.dispatchEvent(new Event("change", { bubbles: true }));
      }
    });
  }

  function ensureParcelNotesTabAndPanel() {
    const nav = document.querySelector("#topnav, nav.topnav");
    if (nav && !document.getElementById("k14NotesTabBtn")) {
      const btn = document.createElement("button");
      btn.id = "k14NotesTabBtn";
      btn.type = "button";
      btn.textContent = "Parcel Notes";
      btn.addEventListener("click", () => {
        const panel = document.getElementById("k14ParcelNotesPanel");
        if (panel) panel.scrollIntoView({ behavior: "smooth", block: "start" });
      });
      nav.appendChild(btn);
    }

    const host = document.getElementById("v8Cards")?.parentElement || document.querySelector("main");
    if (!host || document.getElementById("k14ParcelNotesPanel")) return;

    const sel = document.getElementById("v8DealSelect");
    const dealKey = norm((sel && sel.value) || "active-deal") || "active-deal";
    const notesStore = readJson(NOTES_KEY, {});
    const rows = Array.isArray(notesStore[dealKey]) && notesStore[dealKey].length
      ? notesStore[dealKey]
      : [{ parcel: "Parcel 1", condition: "Walked", estValue: "", issue: "", action: "" }];

    const panel = document.createElement("section");
    panel.id = "k14ParcelNotesPanel";
    panel.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
        <strong>MECE Parcel Notes & Value Overrides (No Auto 1.5 Ac Rule)</strong>
        <div style="display:flex;gap:6px;">
          <input id="k14LotCountInput" type="number" min="0" placeholder="Approved Lots" style="width:120px;">
          <button id="k14AddRowBtn" type="button">+ Parcel Note</button>
          <button id="k14SaveNotesBtn" type="button">Sync Lots & Notes</button>
        </div>
      </div>
      <table>
        <thead>
          <tr>
            <th>Parcel</th>
            <th>MECE Bucket</th>
            <th>Est. Value ($)</th>
            <th>Field Observation (Slope / Ditch / Perc)</th>
            <th>Required Action</th>
          </tr>
        </thead>
        <tbody id="k14NotesBody"></tbody>
      </table>
    `;
    host.appendChild(panel);

    const tbody = panel.querySelector("#k14NotesBody");
    const renderRows = (data) => {
      tbody.innerHTML = "";
      data.forEach((r) => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td><input class="p-parcel" value="${r.parcel || ""}"></td>
          <td>
            <select class="p-cond">
              <option ${r.condition === "Walked" ? "selected" : ""}>Walked</option>
              <option ${r.condition === "Slope / Ditch" ? "selected" : ""}>Slope / Ditch</option>
              <option ${r.condition === "Perc / Soil Risk" ? "selected" : ""}>Perc / Soil Risk</option>
              <option ${r.condition === "Access / Buffer" ? "selected" : ""}>Access / Buffer</option>
              <option ${r.condition === "Subpar / Discount" ? "selected" : ""}>Subpar / Discount</option>
            </select>
          </td>
          <td><input class="p-val" type="number" placeholder="0" value="${r.estValue || ""}"></td>
          <td><input class="p-issue" placeholder="Ditch, rock, wet draw..." value="${r.issue || ""}"></td>
          <td><input class="p-action" placeholder="Discount bid, re-grade, hold..." value="${r.action || ""}"></td>
        `;
        tbody.appendChild(tr);
      });
    };
    renderRows(rows);

    const yieldMap = readJson(YIELD_KEY, {});
    const lotInput = panel.querySelector("#k14LotCountInput");
    if (lotInput && yieldMap[dealKey]) lotInput.value = String(yieldMap[dealKey]);

    panel.querySelector("#k14AddRowBtn").addEventListener("click", () => {
      const idx = tbody.children.length + 1;
      const cur = Array.from(tbody.querySelectorAll("tr")).map((tr) => ({
        parcel: tr.querySelector(".p-parcel").value,
        condition: tr.querySelector(".p-cond").value,
        estValue: tr.querySelector(".p-val").value,
        issue: tr.querySelector(".p-issue").value,
        action: tr.querySelector(".p-action").value
      }));
      cur.push({ parcel: "Parcel " + idx, condition: "Slope / Ditch", estValue: "", issue: "", action: "" });
      renderRows(cur);
    });

    panel.querySelector("#k14SaveNotesBtn").addEventListener("click", () => {
      const data = Array.from(tbody.querySelectorAll("tr")).map((tr) => ({
        parcel: tr.querySelector(".p-parcel").value.trim(),
        condition: tr.querySelector(".p-cond").value,
        estValue: tr.querySelector(".p-val").value.trim(),
        issue: tr.querySelector(".p-issue").value.trim(),
        action: tr.querySelector(".p-action").value.trim()
      }));
      const nextNotes = readJson(NOTES_KEY, {});
      nextNotes[dealKey] = data;
      writeJson(NOTES_KEY, nextNotes);

      const nextYield = readJson(YIELD_KEY, {});
      const parsedLots = Math.max(0, parseInt(lotInput.value || "0", 10) || 0);
      nextYield[dealKey] = parsedLots;
      writeJson(YIELD_KEY, nextYield);

      disableRuleOfThumbAssumption();
    });
  }

  function run() {
    applyThemeAndHideIdle();
    renameSiteBuilderTitle();
    lockBuilderSelectToApprovedDeals();
    disableRuleOfThumbAssumption();
    ensureParcelNotesTabAndPanel();
  }

  document.addEventListener("DOMContentLoaded", run);
  window.addEventListener("hashchange", () => setTimeout(run, 140));
  setTimeout(run, 450);
})();
