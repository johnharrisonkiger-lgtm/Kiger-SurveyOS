(function () {
  const TAB_ID = "kigerAssumptionsSection";
  const COUNTIES_100 = [
    "Alamance","Alexander","Alleghany","Anson","Ashe","Avery","Beaufort","Bertie","Bladen","Brunswick",
    "Buncombe","Burke","Cabarrus","Caldwell","Camden","Carteret","Caswell","Catawba","Chatham","Cherokee",
    "Chowan","Clay","Cleveland","Columbus","Craven","Cumberland","Currituck","Dare","Davidson","Davie",
    "Duplin","Durham","Edgecombe","Forsyth","Franklin","Gaston","Gates","Graham","Granville","Greene",
    "Guilford","Halifax","Harnett","Haywood","Henderson","Hertford","Hoke","Hyde","Iredell","Jackson",
    "Johnston","Jones","Lee","Lenoir","Lincoln","Macon","Madison","Martin","McDowell","Mecklenburg",
    "Mitchell","Montgomery","Moore","Nash","New Hanover","Northampton","Onslow","Orange","Pamlico","Pasquotank",
    "Pender","Perquimans","Person","Pitt","Polk","Randolph","Richmond","Robeson","Rockingham","Rowan",
    "Rutherford","Sampson","Scotland","Stanly","Stokes","Surry","Swain","Transylvania","Tyrrell","Union",
    "Vance","Wake","Warren","Washington","Watauga","Wayne","Wilkes","Wilson","Yadkin","Yancey"
  ];

  function ensureAssumptionsTab() {
    const nav = document.querySelector("nav.topnav");
    if (nav && !document.getElementById("kigerAssumptionsNavBtn")) {
      const memoBtn = nav.querySelector('button[data-tab="memo"], button[data-tab="rollup"]') ||
        Array.from(nav.querySelectorAll("button")).find((b) => /memo|rollup/i.test(b.textContent || ""));
      const btn = document.createElement("button");
      btn.id = "kigerAssumptionsNavBtn";
      btn.type = "button";
      btn.setAttribute("data-tab", "assumptions");
      btn.textContent = "6. Assumptions";
      if (memoBtn && memoBtn.nextSibling) nav.insertBefore(btn, memoBtn.nextSibling);
      else nav.appendChild(btn);
    }

    if (document.getElementById(TAB_ID)) return;
    const sec = document.createElement("section");
    sec.id = TAB_ID;
    sec.style.cssText = "display:none;padding:16px;margin:14px auto 84px auto;max-width:1220px;background:#fff;border:1px solid #cbd5e1;border-radius:14px;font-size:12px;color:#0f172a;";
    sec.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;padding:12px 14px;background:#0f172a;color:#fff;border-radius:10px;margin-bottom:14px;">
        <div>
          <strong style="font-size:14px;">Website Assumptions Codebook</strong>
          <div style="font-size:11px;color:#cbd5e1;">Single source of truth for inflation buckets, road/utility rates, 100-county land basis, and debt/exit gates.</div>
        </div>
        <div style="display:flex;gap:8px;">
          <button type="button" id="assumpSaveBtn" style="padding:7px 12px;border:none;border-radius:7px;background:#16a34a;color:#fff;font-weight:800;cursor:pointer;">Save &amp; Apply All</button>
          <button type="button" id="assumpResetBtn" style="padding:7px 12px;border:1px solid #94a3b8;border-radius:7px;background:#1e293b;color:#fff;font-weight:700;cursor:pointer;">Reset to JSON</button>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:12px;">
        <div style="border:1px solid #cbd5e1;border-radius:10px;padding:12px;background:#f8fafc;">
          <strong>Inflation Buckets (Multipliers)</strong>
          <label style="display:flex;justify-content:space-between;margin-top:8px;">Civil / Paving <input id="aIdxCivil" type="number" step="0.01" style="width:90px;"></label>
          <label style="display:flex;justify-content:space-between;margin-top:6px;">Utilities / Taps <input id="aIdxUtil" type="number" step="0.01" style="width:90px;"></label>
          <label style="display:flex;justify-content:space-between;margin-top:6px;">Soft Costs <input id="aIdxSoft" type="number" step="0.01" style="width:90px;"></label>
          <label style="display:flex;justify-content:space-between;margin-top:6px;">Land Comps ($/Ac) <input id="aIdxComp" type="number" step="0.01" style="width:90px;"></label>
        </div>
        <div style="border:1px solid #cbd5e1;border-radius:10px;padding:12px;background:#f8fafc;">
          <strong>Base Site &amp; Comp Defaults</strong>
          <label style="display:flex;justify-content:space-between;margin-top:8px;">Road ROW (ft) <input id="aRoadRow" type="number" step="any" style="width:90px;"></label>
          <label style="display:flex;justify-content:space-between;margin-top:6px;">Road $/LF <input id="aRoadRate" type="number" step="any" style="width:90px;"></label>
          <label style="display:flex;justify-content:space-between;margin-top:6px;">Utility $/Lot <input id="aUtilLot" type="number" step="any" style="width:90px;"></label>
          <label style="display:flex;justify-content:space-between;margin-top:6px;">Soft Cost % <input id="aSoftPct" type="number" step="0.01" style="width:90px;"></label>
          <label style="display:flex;justify-content:space-between;margin-top:6px;">Default Comp $/Ac <input id="aCompAc" type="number" step="any" style="width:105px;"></label>
        </div>
        <div style="border:1px solid #cbd5e1;border-radius:10px;padding:12px;background:#f8fafc;">
          <strong>Debt &amp; Exit Gates</strong>
          <label style="display:flex;justify-content:space-between;margin-top:8px;">LTC % <input id="aLtc" type="number" step="0.01" style="width:90px;"></label>
          <label style="display:flex;justify-content:space-between;margin-top:6px;">Interest Rate % <input id="aRate" type="number" step="0.05" style="width:90px;"></label>
          <label style="display:flex;justify-content:space-between;margin-top:6px;">Hold Months <input id="aHold" type="number" step="1" style="width:90px;"></label>
          <label style="display:flex;justify-content:space-between;margin-top:6px;">Exit Cap Rate % <input id="aCap" type="number" step="0.05" style="width:90px;"></label>
          <label style="display:flex;justify-content:space-between;margin-top:6px;">Selling Cost % <input id="aSellPct" type="number" step="0.1" style="width:90px;"></label>
        </div>
      </div>

      <div style="margin-top:14px;border:1px solid #cbd5e1;border-radius:10px;padding:12px;background:#f8fafc;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
          <div>
            <strong>All 100 NC Counties — Manual Pre-Dev Land Basis, Avg Exit $/Ac &amp; % Adjust</strong>
            <div style="font-size:10.5px;color:#475569;">Starts at 0 so you enter your own verified comps. Active County drives default Pre-Dev Land Share and Exit $/Ac in 1.5 Site Sandbox.</div>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <label style="font-weight:600;color:#1e3a8a;">Active County: <select id="aActiveCounty" style="padding:4px 7px;border:1px solid #94a3b8;border-radius:5px;background:#fff;"></select></label>
            <input id="aCountyFilter" type="text" placeholder="Filter county (e.g. Forsyth, Davie)..." style="padding:5px 8px;border:1px solid #cbd5e1;border-radius:6px;width:210px;">
          </div>
        </div>
        <div style="max-height:380px;overflow:auto;border:1px solid #cbd5e1;border-radius:8px;background:#fff;">
          <table id="kigerCountyTable" style="width:100%;border-collapse:collapse;font-size:11.5px;">
            <thead><tr style="position:sticky;top:0;background:#0f172a;color:#fff;">
              <th style="padding:6px 8px;text-align:left;">County</th>
              <th style="padding:6px 8px;text-align:left;">Pre-Dev Land $/Ac</th>
              <th style="padding:6px 8px;text-align:left;">Avg Exit $/Ac</th>
              <th style="padding:6px 8px;text-align:left;">% Adjust (+/-)</th>
              <th style="padding:6px 8px;text-align:left;">Effective Exit $/Ac</th>
            </tr></thead>
            <tbody id="aCountyBody"></tbody>
          </table>
        </div>
      </div>
      <div id="assumpStatus" style="margin-top:10px;font-size:11.5px;color:#334155;"></div>
    `;
    document.body.insertBefore(sec, document.querySelector("footer") || null);

    function hydrate() {
      const raw = window.KigerAssumptions ? window.KigerAssumptions.get() : {};
      const idx = raw.indices || {};
      const site = raw.site || {};
      const debt = raw.debtAndExit || {};
      document.getElementById("aIdxCivil").value = idx.civil ?? raw.inflationIndex ?? 1.0;
      document.getElementById("aIdxUtil").value = idx.utility ?? raw.inflationIndex ?? 1.0;
      document.getElementById("aIdxSoft").value = idx.soft ?? raw.inflationIndex ?? 1.0;
      document.getElementById("aIdxComp").value = idx.comp ?? raw.inflationIndex ?? 1.0;
      document.getElementById("aRoadRow").value = site.roadRowFt ?? raw.roadRowFt ?? 50;
      document.getElementById("aRoadRate").value = site.roadRatePerLf ?? raw.roadRatePerLf ?? 115;
      document.getElementById("aUtilLot").value = site.utilPerLot ?? raw.utilPerLot ?? 9200;
      document.getElementById("aSoftPct").value = site.softCostPct ?? raw.softCostPct ?? 0.16;
      document.getElementById("aCompAc").value = site.defaultCompPerAc ?? raw.defaultCompPerAc ?? 0;
      document.getElementById("aLtc").value = debt.ltcPct ?? 0.65;
      document.getElementById("aRate").value = debt.interestRatePct ?? 6.5;
      document.getElementById("aHold").value = debt.holdMonths ?? 18;
      document.getElementById("aCap").value = debt.exitCapRatePct ?? 6.75;
      document.getElementById("aSellPct").value = debt.sellingCostPct ?? 3.0;

      const sel = document.getElementById("aActiveCounty");
      if (sel) {
        sel.innerHTML = COUNTIES_100.map((n) => `<option value="${n}"${raw.activeCounty === n ? " selected" : ""}>${n}</option>`).join("");
        if (!sel.dataset.wired) {
          sel.dataset.wired = "1";
          sel.addEventListener("change", () => {
            const curr = window.KigerAssumptions.get();
            const cObj = (curr.counties && curr.counties[sel.value]) || {};
            const eff = Math.round((Number(cObj.exitPerAc) || 0) * (1 + (Number(cObj.adjPct) || 0) / 100));
            window.KigerAssumptions.set({
              activeCounty: sel.value,
              site: Object.assign({}, curr.site, { defaultCompPerAc: eff })
            }, true);
            hydrate();
          });
        }
      }
      document.getElementById("assumpStatus").textContent = "Codebook version: " + (raw.version || "2026.12-v3") + " · 100 NC counties loaded";
    }

    function renderCounties(filterText) {
      const tbody = document.getElementById("aCountyBody");
      if (!tbody) return;
      const raw = window.KigerAssumptions ? window.KigerAssumptions.get() : {};
      const countyMap = raw.counties || {};
      const q = String(filterText || "").trim().toLowerCase();
      const names = COUNTIES_100.filter((n) => !q || n.toLowerCase().includes(q));
      tbody.innerHTML = names.map((n) => {
        const saved = countyMap[n] || {};
        const preDev = Number(saved.preDevPerAc ?? 0) || 0;
        const exitAc = Number(saved.exitPerAc ?? 0) || 0;
        const adjPct = Number(saved.adjPct ?? 0) || 0;
        const eff = Math.round(exitAc * (1 + adjPct / 100));
        return `<tr data-county-row="${n}">
          <td style="border-top:1px solid #e2e8f0;padding:5px 8px;font-weight:600;">${n}</td>
          <td style="border-top:1px solid #e2e8f0;padding:4px 8px;"><input data-c-predev="${n}" type="number" step="any" value="${preDev}" style="width:95px;padding:3px 5px;border:1px solid #cbd5e1;border-radius:4px;"></td>
          <td style="border-top:1px solid #e2e8f0;padding:4px 8px;"><input data-c-exit="${n}" type="number" step="any" value="${exitAc}" style="width:95px;padding:3px 5px;border:1px solid #cbd5e1;border-radius:4px;"></td>
          <td style="border-top:1px solid #e2e8f0;padding:4px 8px;"><input data-c-adj="${n}" type="number" step="1" value="${adjPct}" style="width:72px;padding:3px 5px;border:1px solid #cbd5e1;border-radius:4px;"> %</td>
          <td style="border-top:1px solid #e2e8f0;padding:5px 8px;font-weight:700;color:#0f172a;">$${eff.toLocaleString()}/ac</td>
        </tr>`;
      }).join("");

      const saveCounty = (n) => {
        const pre = Number(tbody.querySelector(`[data-c-predev="${n}"]`)?.value) || 0;
        const ex = Number(tbody.querySelector(`[data-c-exit="${n}"]`)?.value) || 0;
        const adj = Number(tbody.querySelector(`[data-c-adj="${n}"]`)?.value) || 0;
        const curr = window.KigerAssumptions.get();
        const nextCounties = Object.assign({}, curr.counties || {});
        nextCounties[n] = { preDevPerAc: pre, exitPerAc: ex, adjPct: adj };
        const patch = { counties: nextCounties };
        if (curr.activeCounty === n) {
          patch.site = Object.assign({}, curr.site, { defaultCompPerAc: Math.round(ex * (1 + adj / 100)) });
        }
        window.KigerAssumptions.set(patch, true);
        const row = tbody.querySelector(`tr[data-county-row="${n}"] td:last-child`);
        if (row) row.textContent = "$" + Math.round(ex * (1 + adj / 100)).toLocaleString() + "/ac";
      };

      tbody.querySelectorAll("[data-c-predev],[data-c-exit],[data-c-adj]").forEach((inp) => {
        inp.addEventListener("change", () => saveCounty(inp.dataset.cPredev || inp.dataset.cExit || inp.dataset.cAdj));
      });
    }

    document.getElementById("assumpSaveBtn").addEventListener("click", () => {
      if (!window.KigerAssumptions) return;
      const curr = window.KigerAssumptions.get();
      const patch = {
        version: "2026.12-v3",
        indices: {
          civil: Number(document.getElementById("aIdxCivil").value) || 1.0,
          utility: Number(document.getElementById("aIdxUtil").value) || 1.0,
          soft: Number(document.getElementById("aIdxSoft").value) || 1.0,
          comp: Number(document.getElementById("aIdxComp").value) || 1.0
        },
        site: {
          roadRowFt: Number(document.getElementById("aRoadRow").value) || 50,
          roadRatePerLf: Number(document.getElementById("aRoadRate").value) || 115,
          utilPerLot: Number(document.getElementById("aUtilLot").value) || 9200,
          softCostPct: Number(document.getElementById("aSoftPct").value) || 0.16,
          defaultCompPerAc: Number(document.getElementById("aCompAc").value) || 0
        },
        debtAndExit: {
          ltcPct: Number(document.getElementById("aLtc").value) || 0.65,
          interestRatePct: Number(document.getElementById("aRate").value) || 6.5,
          holdMonths: Number(document.getElementById("aHold").value) || 18,
          exitCapRatePct: Number(document.getElementById("aCap").value) || 6.75,
          sellingCostPct: Number(document.getElementById("aSellPct").value) || 3.0
        },
        counties: curr.counties || {}
      };
      window.KigerAssumptions.set(patch, true);
      document.getElementById("assumpStatus").textContent = "Saved & broadcast to all tabs (v3).";
    });

    document.getElementById("assumpResetBtn").addEventListener("click", () => {
      if (!window.KigerAssumptions) return;
      window.KigerAssumptions.resetToFile();
      setTimeout(() => { hydrate(); renderCounties(document.getElementById("aCountyFilter")?.value || ""); }, 150);
    });

    const filterInp = document.getElementById("aCountyFilter");
    if (filterInp) filterInp.addEventListener("input", () => renderCounties(filterInp.value));

    hydrate();
    renderCounties("");
  }

  function showAssumptionsTab() {
    ensureAssumptionsTab();
    document.querySelectorAll("#kigerV8Sandbox, #kigerSandboxView, #kigerUnifiedSandbox, #kigerJpoSandbox, main, .workspace, #app-content").forEach((el) => {
      el.style.setProperty("display", "none", "important");
    });
    document.body.setAttribute("data-active-view", "assumptions");
    document.getElementById(TAB_ID).style.setProperty("display", "block", "important");
  }

  document.addEventListener("click", (e) => {
    const btn = e.target.closest("nav.topnav button[data-tab]");
    if (!btn) return;
    const tab = btn.getAttribute("data-tab");
    const sec = document.getElementById(TAB_ID);
    if (tab === "assumptions") {
      e.preventDefault();
      e.stopImmediatePropagation();
      showAssumptionsTab();
    } else if (sec) {
      sec.style.setProperty("display", "none", "important");
    }
  }, true);

  window.addEventListener("DOMContentLoaded", () => {
    ensureAssumptionsTab();
    if (location.hash.includes("/assumptions")) setTimeout(showAssumptionsTab, 150);
  });
})();

// SETTINGS_HIDE_FIX
document.addEventListener("click", (e) => {
  const btn = e.target.closest("nav.topnav button, header button");
  if (!btn) return;
  const label = (btn.textContent || "").trim().toLowerCase();
  const sec = document.getElementById("kigerAssumptionsSection");
  if (!sec) return;
  if (btn.getAttribute("data-tab") === "assumptions" || label.includes("6. assumptions")) {
    sec.style.setProperty("display", "block", "important");
  } else {
    sec.style.setProperty("display", "none", "important");
  }
}, false);
