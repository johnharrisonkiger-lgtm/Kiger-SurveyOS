(function () {
  if (window.__KIGER_GEOMETRY_V6__ || !window.KigerCore) return;
  window.__KIGER_GEOMETRY_V6__ = true;

  const V8_DB_KEY = "kiger_v8_deals_db";

  function getActiveName() {
    const sel = document.getElementById("v8DealSelect");
    if (sel && sel.value) return sel.value.trim();
    const g = document.getElementById("global-deal");
    return (g && g.selectedOptions && g.selectedOptions[0] && g.selectedOptions[0].textContent.trim()) || "Active Deal";
  }

  function ensureParcelControls() {
    const body = document.getElementById("v8SheetBody");
    const sandbox = document.getElementById("kigerV8Sandbox");
    if (!body || !sandbox || document.getElementById("kigerParcelToolsV6")) return;

    const bar = document.createElement("div");
    bar.id = "kigerParcelToolsV6";
    bar.style.cssText = "display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;padding:10px 12px;margin:10px 0;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;font-size:12px;color:#0f172a;";
    bar.innerHTML = `
      <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
        <span class="kiger-dirty-banner">PRE-BID SKETCH ONLY</span>
        <label>Slope % <input id="k6Slope" type="number" step="0.5" value="4" style="width:58px;padding:3px 6px;border:1px solid #94a3b8;border-radius:5px;"></label>
        <label>Crossings <input id="k6Crossings" type="number" step="1" value="0" style="width:52px;padding:3px 6px;border:1px solid #94a3b8;border-radius:5px;"></label>
        <label>Culverts <input id="k6Culverts" type="number" step="1" value="1" style="width:52px;padding:3px 6px;border:1px solid #94a3b8;border-radius:5px;"></label>
        <label style="display:flex;align-items:center;gap:4px;"><input id="k6LockLots" type="checkbox" checked> Lock Manual Lots (Block Auto-Yield)</label>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;">
        <button type="button" id="k6SplitLot" style="padding:5px 10px;border-radius:6px;border:1px solid #1e3a8a;background:#fff;color:#0f2342;font-weight:700;cursor:pointer;">Split Last Lot</button>
        <button type="button" id="k6MergeLots" style="padding:5px 10px;border-radius:6px;border:1px solid #64748b;background:#fff;color:#0f172a;font-weight:700;cursor:pointer;">Merge Last 2</button>
        <button type="button" id="k6FreezeLayout" style="padding:5px 10px;border-radius:6px;border:1px solid #0f2342;background:#0f2342;color:#fff;font-weight:700;cursor:pointer;">Freeze Layout Snapshot</button>
      </div>
    `;
    body.parentElement.parentElement.insertBefore(bar, body.parentElement);

    const mutateParcels = (fn) => {
      const name = getActiveName();
      const db = window.KigerCore.readJson(V8_DB_KEY, {});
      const rec = db[name] || { parcels: [] };
      rec.parcels = Array.isArray(rec.parcels) ? rec.parcels.slice() : [];
      rec.manualLotLock = Boolean(document.getElementById("k6LockLots")?.checked);
      rec.topo = {
        slopePct: Number(document.getElementById("k6Slope")?.value) || 0,
        streamCrossings: Number(document.getElementById("k6Crossings")?.value) || 0,
        culverts: Number(document.getElementById("k6Culverts")?.value) || 0
      };
      fn(rec.parcels);
      db[name] = rec;
      window.KigerCore.writeJson(V8_DB_KEY, db);
      window.KigerCore.markDirty(true);
      if (typeof window.renderV8Sheet === "function") window.renderV8Sheet();
    };

    document.getElementById("k6SplitLot").addEventListener("click", () => mutateParcels((p) => {
      if (!p.length) return;
      const last = p[p.length - 1];
      const halfAc = Number(((Number(last.acres) || 1) / 2).toFixed(2));
      last.acres = halfAc;
      p.push(Object.assign({}, last, { name: (last.name || "Lot") + " B", acres: halfAc }));
    }));

    document.getElementById("k6MergeLots").addEventListener("click", () => mutateParcels((p) => {
      if (p.length < 2) return;
      const b = p.pop();
      const a = p[p.length - 1];
      a.acres = Number(((Number(a.acres) || 0) + (Number(b.acres) || 0)).toFixed(2));
      a.exitPrice = (Number(a.exitPrice) || 0) + (Number(b.exitPrice) || 0);
    }));

    document.getElementById("k6FreezeLayout").addEventListener("click", () => {
      const name = getActiveName();
      const db = window.KigerCore.readJson(V8_DB_KEY, {});
      const rec = db[name] || {};
      const snap = window.KigerCore.saveSnapshot("v2_sandbox_frozen", name, rec);
      alert("Froze layout snapshot " + snap.id + ' for "' + name + '".');
    });
  }

  function wireLayerButtons() {
    document.querySelectorAll("button").forEach((btn) => {
      if (btn.dataset.k6Wired) return;
      const t = (btn.textContent || "").trim().toLowerCase();
      if (t.startsWith("pull section 1 lines")) {
        btn.dataset.k6Wired = "1";
        btn.addEventListener("click", () => {
          if (typeof window.redrawParcelPolygon === "function") window.redrawParcelPolygon();
          window.KigerCore.refreshUI();
        });
      }
    });
  }

  document.addEventListener("DOMContentLoaded", () => { ensureParcelControls(); wireLayerButtons(); });
  window.addEventListener("hashchange", () => setTimeout(() => { ensureParcelControls(); wireLayerButtons(); }, 120));
})();
