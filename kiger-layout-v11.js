(function () {
  if (window.__KIGER_LAYOUT_V11__) return;
  window.__KIGER_LAYOUT_V11__ = true;

  function currentRoute() {
    const h = (location.hash || "").toLowerCase();
    for (const r of ["sandbox", "desk", "costs", "capital", "report", "assumptions", "settings"]) {
      if (h.includes("/" + r)) return r;
    }
    return "scout";
  }

  function quarantineInjectedBars() {
    const route = currentRoute();
    const capBar = document.getElementById("kigerCapV9") || document.getElementById("k6CapBar");
    if (capBar) capBar.style.display = route === "capital" ? "flex" : "none";

    const cssId = "kigerLayoutV11Css";
    if (!document.getElementById(cssId)) {
      const s = document.createElement("style");
      s.id = cssId;
      s.textContent = `
        #topnav button, nav.topnav button { padding: 6px 12px; border-radius: 7px; font-weight: 600; transition: all .15s ease; }
        #topnav button.active, nav.topnav button.active { background: #0f2342 !important; color: #fff !important; box-shadow: 0 1px 4px rgba(15,35,66,.35); }
        .re-agent-widget, [id*="re-agent"], [class*="re-agent"] { opacity: 0.28; transition: opacity .15s ease; }
        .re-agent-widget:hover, [id*="re-agent"]:hover, [class*="re-agent"]:hover { opacity: 1; }
        #kigerCmdStripV11 { display:flex; flex-wrap:wrap; gap:8px; align-items:center; padding:8px 12px; margin:8px 0; background:#f8fafc; border:1px solid #cbd5e1; border-radius:8px; font-size:12px; }
        #kigerCmdStripV11 input, #kigerCmdStripV11 select { padding:4px 8px; border:1px solid #94a3b8; border-radius:6px; font-size:12px; }
      `;
      document.head.appendChild(s);
    }
  }

  function ensureDealCommandStrip() {
    const route = currentRoute();
    if (!["sandbox", "desk", "costs", "capital", "report"].includes(route)) return;
    if (document.getElementById("kigerCmdStripV11")) return;
    const anchor = document.getElementById("v8DealSelect")?.closest("div, section") || document.querySelector("main, section:not([style*='display: none'])");
    if (!anchor || !anchor.parentElement) return;

    const strip = document.createElement("div");
    strip.id = "kigerCmdStripV11";
    strip.innerHTML = `
      <strong>Deal Ops:</strong>
      <input id="k11DealFilter" type="search" placeholder="Filter deals..." style="width:160px;">
      <input id="k11RenameInput" type="text" placeholder="Rename active deal..." style="width:190px;">
      <button id="k11RenameBtn" type="button">Rename</button>
      <button id="k11DedupeBtn" type="button">Merge Dupes</button>
      <button id="k11ArchiveBtn" type="button">Archive</button>
      <span id="k11Status" style="color:#334155;font-weight:600;"></span>
    `;
    anchor.parentElement.insertBefore(strip, anchor);

    const setStatus = (msg) => {
      const el = document.getElementById("k11Status");
      if (el) el.textContent = msg;
    };

    document.getElementById("k11DealFilter").addEventListener("input", (e) => {
      const q = (e.target.value || "").trim().toLowerCase();
      const sel = document.getElementById("v8DealSelect");
      if (!sel) return;
      Array.from(sel.options).forEach((opt) => {
        const match = !q || (opt.textContent || "").toLowerCase().includes(q);
        opt.hidden = !match;
      });
    });

    document.getElementById("k11RenameBtn").addEventListener("click", () => {
      const newName = (document.getElementById("k11RenameInput").value || "").trim();
      if (!newName) return setStatus("Enter a new deal name.");
      const sel = document.getElementById("v8DealSelect");
      const oldName = sel ? sel.value : "";
      if (window.KigerStoreV7) {
        const matches = window.KigerStoreV7.list().filter((d) => d.name === oldName || d.id === oldName);
        if (matches.length) {
          const rec = Object.assign({}, matches[0], { name: newName, updatedAt: new Date().toISOString() });
          window.KigerStoreV7.upsert(rec);
        }
      }
      if (sel && sel.selectedOptions[0]) {
        sel.selectedOptions[0].value = newName;
        sel.selectedOptions[0].textContent = newName;
      }
      setStatus("Renamed to " + newName);
    });

    document.getElementById("k11DedupeBtn").addEventListener("click", () => {
      if (!window.KigerStoreV7) return;
      const all = window.KigerStoreV7.list();
      const seen = new Map();
      let merged = 0;
      all.forEach((d) => {
        const key = String(d.name || d.id || "").replace(/^\d+\s+/, "").trim().toLowerCase();
        if (!key) return;
        if (!seen.has(key)) seen.set(key, d);
        else {
          window.KigerStoreV7.archive(d.id, "Merged into " + seen.get(key).id);
          merged += 1;
        }
      });
      setStatus("Merged " + merged + " duplicate(s).");
    });

    document.getElementById("k11ArchiveBtn").addEventListener("click", () => {
      const sel = document.getElementById("v8DealSelect");
      const target = sel ? sel.value : "";
      if (!target || !window.KigerStoreV7) return;
      const rec = window.KigerStoreV7.list().find((d) => d.name === target || d.id === target);
      if (rec) {
        window.KigerStoreV7.archive(rec.id, "Archived from Deal Ops strip");
        setStatus("Archived " + rec.name);
      }
    });
  }

  function fixNavRouteSync() {
    const route = currentRoute();
    document.querySelectorAll("#topnav button[data-tab], nav.topnav button[data-tab]").forEach((btn) => {
      const t = btn.getAttribute("data-tab");
      btn.classList.toggle("active", t === route);
    });
  }

  function sync() {
    quarantineInjectedBars();
    ensureDealCommandStrip();
    fixNavRouteSync();
  }

  if (window.KigerStoreV7 && typeof window.KigerStoreV7.subscribe === "function") {
    window.KigerStoreV7.subscribe(sync);
  }
  document.addEventListener("DOMContentLoaded", sync);
  window.addEventListener("hashchange", () => setTimeout(sync, 120));
})();
