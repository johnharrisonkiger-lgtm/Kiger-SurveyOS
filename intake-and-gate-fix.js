(function () {
  const TARGET_WS = "c08781fd-6695-45b5-911f-57bc8589a4cb";
  const COUNTY_MAP = {
    "forsyth":  { county: "Forsyth",  territory: "Piedmont Triad" },
    "guilford": { county: "Guilford", territory: "Piedmont Triad" },
    "davie":    { county: "Davie",    territory: "Piedmont Triad" },
    "davidson": { county: "Davidson", territory: "Piedmont Triad" },
    "alamance": { county: "Alamance", territory: "Piedmont Triad" },
    "randolph": { county: "Randolph", territory: "Piedmont Triad" },
    "stokes":   { county: "Stokes",   territory: "Piedmont Triad" }
  };

  function setSelectMatch(sel, targetText) {
    if (!sel || !targetText) return;
    const t = String(targetText).toLowerCase();
    const opt = Array.from(sel.options).find((o) =>
      (o.value || o.textContent || "").toLowerCase().includes(t)
    );
    if (opt) {
      sel.value = opt.value;
      sel.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }

  function relaxDealFormValidation() {
    const form = document.getElementById("deal-form");
    if (!form) return;
    ["d-acres", "d-lots", "d-land", "d-hard", "d-ltc", "d-ir", "d-hold"].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.required = false;
      el.removeAttribute("required");
      el.removeAttribute("min");
      el.removeAttribute("step");
    });
  }

  async function syncIntakeFromAddress(query) {
    const q = (query || "").trim();
    if (!q) return;
    try {
      const url = "https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=1&countrycodes=us&q=" + encodeURIComponent(q);
      const res = await fetch(url, { headers: { "Accept": "application/json" } });
      const rows = await res.json();
      if (!Array.isArray(rows) || !rows.length) return;
      const hit = rows[0];
      const addr = hit.address || {};
      const rawCounty = String(addr.county || "").replace(/\s+county$/i, "").trim().toLowerCase();
      const match = COUNTY_MAP[rawCounty];

      const nameInp = document.getElementById("d-name");
      if (nameInp) {
        const shortAddr = [addr.house_number, addr.road, addr.city || addr.town || addr.village].filter(Boolean).join(", ");
        nameInp.value = shortAddr || q;
        nameInp.dispatchEvent(new Event("input", { bubbles: true }));
      }

      if (match) {
        setSelectMatch(document.getElementById("d-county"), match.county);
        setSelectMatch(document.getElementById("d-territory"), match.territory);
      }

      const lat = parseFloat(hit.lat);
      const lon = parseFloat(hit.lon);
      if (Number.isFinite(lat) && Number.isFinite(lon) && typeof gisMap !== "undefined" && gisMap) {
        gisMap.setView([lat, lon], 16);
      }
    } catch (_) {}
  }

  function patchSupabaseInsertDefaults() {
    if (typeof sb === "undefined" || !sb || typeof sb.from !== "function" || sb._kigerDefaultsPatched) return;
    sb._kigerDefaultsPatched = true;
    const origFrom = sb.from.bind(sb);
    sb.from = function (table) {
      const q = origFrom(table);
      if (table === "projects") {
        const origInsert = q.insert.bind(q);
        q.insert = function (rows) {
          const list = (Array.isArray(rows) ? rows : [rows]).map((r) => ({
            workspace_id: TARGET_WS,
            is_locked: false,
            source_type: "manual",
            record_year: Number(r.record_year) || new Date().getFullYear(),
            acres: Number(r.acres) || 0,
            lots: Math.max(1, Number(r.lots) || 1),
            desktop_land_bid: Number(r.desktop_land_bid) || 0,
            desktop_hard_cost_per_lot: Number(r.desktop_hard_cost_per_lot) || 0,
            ltc_pct: Number(r.ltc_pct) || 0,
            debt_ir_pct: Number(r.debt_ir_pct) || 0,
            hold_months: Number(r.hold_months) || 0,
            ...r
          }));
          return origInsert(list);
        };
      }
      return q;
    };
  }

  document.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    if (/^Locate$/i.test((btn.textContent || "").trim())) {
      const inp = document.querySelector('input[placeholder*="Oak Ridge"], input[id*="addr"], input[id*="locate"]');
      setTimeout(() => syncIntakeFromAddress(inp ? inp.value : ""), 60);
    }
  });

  window.addEventListener("DOMContentLoaded", () => {
    relaxDealFormValidation();
    patchSupabaseInsertDefaults();
  });
})();
