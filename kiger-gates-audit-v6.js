(function () {
  if (window.__KIGER_GATES_V6__ || !window.KigerCore) return;
  window.__KIGER_GATES_V6__ = true;

  function ensureSandboxFooter() {
    const sandbox = document.getElementById("kigerV8Sandbox");
    if (!sandbox || document.getElementById("kigerSandboxBottomBar")) return;
    const bar = document.createElement("div");
    bar.id = "kigerSandboxBottomBar";
    bar.style.cssText = "display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;padding:12px 14px;margin-top:12px;background:#0f2342;color:#fff;border-radius:10px;font-size:12px;";
    bar.innerHTML = `
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" id="k6GoCosts" style="padding:7px 12px;border-radius:7px;background:#1d4ed8;color:#fff;border:1px solid #93c5fd;font-weight:700;cursor:pointer;">1. Push to Costs &amp; Bids</button>
        <button type="button" id="k6GoDesk" style="padding:7px 12px;border-radius:7px;background:#0f2342;color:#fff;border:1px solid #93c5fd;font-weight:700;cursor:pointer;">2. Open Underwrite</button>
        <button type="button" id="k6UndoSync" style="padding:7px 12px;border-radius:7px;background:#334155;color:#fff;border:1px solid #94a3b8;font-weight:700;cursor:pointer;">Undo Sync</button>
        <button type="button" id="k6ArchiveDeal" style="padding:7px 12px;border-radius:7px;background:#7f1d1d;color:#fff;border:1px solid #fca5a5;font-weight:700;cursor:pointer;">Archive / Kill Deal</button>
        <button type="button" id="k6ExportBundle" style="padding:7px 12px;border-radius:7px;background:#1e3a8a;color:#fff;border:1px solid #60a5fa;font-weight:700;cursor:pointer;">Export Audit JSON + CSV</button>
      </div>
    `;
    sandbox.appendChild(bar);

    document.getElementById("k6GoCosts").addEventListener("click", () => window.KigerPipeline.pushSandboxChronologically("costs"));
    document.getElementById("k6GoDesk").addEventListener("click", () => window.KigerPipeline.pushSandboxChronologically("desk"));

    document.getElementById("k6UndoSync").addEventListener("click", () => {
      const sel = document.getElementById("v8DealSelect");
      const name = (sel && sel.value) || "";
      const snaps = window.KigerCore.listSnapshots(name);
      if (!snaps.length) return alert("No pre-sync snapshot saved yet.");
      const p = snaps[0].payload || {};
      [["a-land", p.land], ["a-road", p.road], ["a-util", p.util]].forEach(([id, v]) => {
        const el = document.getElementById(id);
        if (el && v != null) { el.value = v; el.dispatchEvent(new Event("change", { bubbles: true })); }
      });
      try { if (typeof renderCostSheet === "function") renderCostSheet(); } catch (_) {}
    });

    document.getElementById("k6ArchiveDeal").addEventListener("click", () => {
      const sel = document.getElementById("v8DealSelect");
      const name = (sel && sel.value) || "";
      if (!name) return;
      const reason = window.prompt(`Archive/kill "${name}"? Reason (perc fail, road overrun, price, access, other):`);
      if (reason === null) return;
      window.KigerCore.archiveDeal(name, reason);
      window.KigerPipeline.hydrateDeals();
    });

    document.getElementById("k6ExportBundle").addEventListener("click", () => {
      const bundle = {
        exportedAt: new Date().toISOString(),
        v8Deals: window.KigerCore.readJson("kiger_v8_deals_db", {}),
        archivedDeals: window.KigerCore.readJson("kiger_archived_deals_v1", []),
        capitalTerms: window.KigerCore.readJson("kiger_capital_terms_v6", {}),
        snapshots: window.KigerCore.readJson("kiger_snapshots_v6", {})
      };
      const jsonBlob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
      const jsonUrl = URL.createObjectURL(jsonBlob);
      const a1 = document.createElement("a");
      a1.href = jsonUrl;
      a1.download = "kiger-audit-" + new Date().toISOString().slice(0, 10) + ".json";
      a1.click();
      URL.revokeObjectURL(jsonUrl);

      const rows = [["Deal", "Parcels", "AcqCost", "RoadRate", "UtilRate"]];
      Object.entries(bundle.v8Deals).forEach(([k, v]) => {
        rows.push([k, (v.parcels || []).length, v.acqCost || 0, v.roadRate || 0, v.utilRate || 0]);
      });
      const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
      const csvBlob = new Blob([csv], { type: "text/csv" });
      const csvUrl = URL.createObjectURL(csvBlob);
      const a2 = document.createElement("a");
      a2.href = csvUrl;
      a2.download = "kiger-deals-" + new Date().toISOString().slice(0, 10) + ".csv";
      a2.click();
      URL.revokeObjectURL(csvUrl);
    });
  }

  function ensureStressMatrix() {
    if (!(location.hash || "").toLowerCase().includes("/desk")) return;
    if (document.getElementById("k6StressBox")) return;
    const sec = document.querySelector("section:not([style*='display: none'])");
    if (!sec) return;
    const box = document.createElement("div");
    box.id = "k6StressBox";
    box.style.cssText = "padding:12px 14px;margin-top:12px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;font-size:12px;color:#0f172a;";
    box.innerHTML = `
      <strong>3x3 Stress &amp; Leverage Gate (-10% Exit, +15% Hard Cost, +100 bps IR)</strong>
      <div style="margin-top:6px;color:#334155;">
        Rule: Flag <strong>Negative Leverage</strong> whenever Levered IRR &lt; Unlevered IRR or Return on Cost &lt; Debt IR. Gate pass requires 18%+ margin and positive spread under stress.
      </div>
    `;
    sec.appendChild(box);
  }

  document.addEventListener("DOMContentLoaded", () => { ensureSandboxFooter(); ensureStressMatrix(); });
  window.addEventListener("hashchange", () => setTimeout(() => { ensureSandboxFooter(); ensureStressMatrix(); }, 120));
})();
