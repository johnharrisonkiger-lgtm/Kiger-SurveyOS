(function () {
  const TAB_ID = "kigerAssumptionsSection";

  function ensureAssumptionsTab() {
    const nav = document.querySelector("nav.topnav");
    if (nav && !document.getElementById("kigerAssumptionsNavBtn")) {
      const memoBtn = nav.querySelector('button[data-tab="memo"], button[data-tab="rollup"]') || Array.from(nav.querySelectorAll("button")).find((b) => /memo|rollup/i.test(b.textContent || ""));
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
    sec.style.cssText = "display:none;padding:16px;margin:14px auto 84px auto;max-width:1180px;background:#fff;border:1px solid #cbd5e1;border-radius:14px;font-size:12px;color:#0f172a;";
    sec.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;padding:12px 14px;background:#0f172a;color:#fff;border-radius:10px;margin-bottom:14px;">
        <div>
          <strong style="font-size:14px;">Website Assumptions Codebook</strong>
          <div style="font-size:11px;color:#cbd5e1;">Single source of truth for inflation buckets, road/utility rates, comp $/ac, and debt/exit gates.</div>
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
      document.getElementById("aCompAc").value = site.defaultCompPerAc ?? raw.defaultCompPerAc ?? 185000;
      document.getElementById("aLtc").value = debt.ltcPct ?? 0.65;
      document.getElementById("aRate").value = debt.interestRatePct ?? 6.0;
      document.getElementById("aHold").value = debt.holdMonths ?? 18;
      document.getElementById("aCap").value = debt.exitCapRatePct ?? 6.75;
      document.getElementById("aSellPct").value = debt.sellingCostPct ?? 2.5;
      document.getElementById("assumpStatus").textContent = "Codebook version: " + (raw.version || "2026.12-v2");
    }

    document.getElementById("assumpSaveBtn").addEventListener("click", () => {
      if (!window.KigerAssumptions) return;
      const patch = {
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
          defaultCompPerAc: Number(document.getElementById("aCompAc").value) || 185000
        },
        debtAndExit: {
          ltcPct: Number(document.getElementById("aLtc").value) || 0.65,
          interestRatePct: Number(document.getElementById("aRate").value) || 6.0,
          holdMonths: Number(document.getElementById("aHold").value) || 18,
          exitCapRatePct: Number(document.getElementById("aCap").value) || 6.75,
          sellingCostPct: Number(document.getElementById("aSellPct").value) || 2.5
        }
      };
      window.KigerAssumptions.set(patch, true);
      document.getElementById("assumpStatus").textContent = "Saved to local override & broadcast to all tabs.";
    });

    document.getElementById("assumpResetBtn").addEventListener("click", () => {
      if (!window.KigerAssumptions) return;
      window.KigerAssumptions.resetToFile();
      setTimeout(hydrate, 150);
    });

    hydrate();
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
