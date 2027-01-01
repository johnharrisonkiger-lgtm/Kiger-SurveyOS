(function () {
  if (window.__KIGER_DELETE_GUARD_V12__) return;
  window.__KIGER_DELETE_GUARD_V12__ = true;

  const TOMB_KEY = "kiger_deleted_deals_v12";

  function readTombs() {
    try {
      const raw = JSON.parse(localStorage.getItem(TOMB_KEY) || "[]");
      return new Set(Array.isArray(raw) ? raw.map(String) : []);
    } catch (_) {
      return new Set();
    }
  }

  function writeTombs(set) {
    try {
      localStorage.setItem(TOMB_KEY, JSON.stringify(Array.from(set)));
    } catch (_) {}
  }

  function normKey(v) {
    return String(v || "").replace(/^\d+\s+/, "").trim().toLowerCase();
  }

  function purgeDeletedFromDom() {
    const tombs = readTombs();
    if (!tombs.size) return;

    const sel = document.getElementById("v8DealSelect");
    if (sel) {
      const prev = sel.value;
      Array.from(sel.options).forEach((opt) => {
        const k1 = String(opt.value || "").toLowerCase();
        const k2 = normKey(opt.textContent);
        if (tombs.has(k1) || tombs.has(k2)) opt.remove();
      });
      if (prev && (tombs.has(prev.toLowerCase()) || tombs.has(normKey(prev)))) {
        sel.value = sel.options[0] ? sel.options[0].value : "";
      }
    }

    document.querySelectorAll("table tr, [data-deal-id], [data-deal-name]").forEach((el) => {
      const id = String(el.getAttribute("data-deal-id") || "").toLowerCase();
      const name = normKey(el.getAttribute("data-deal-name") || el.textContent);
      if ((id && tombs.has(id)) || (name && tombs.has(name))) {
        if (el.tagName === "TR" || el.hasAttribute("data-deal-id")) el.remove();
      }
    });
  }

  function deleteDealByNameOrId(target) {
    const cleanTarget = String(target || "").trim();
    if (!cleanTarget) return false;
    if (!window.confirm(`Permanently remove "${cleanTarget}" from this workspace and block re-import?`)) {
      return false;
    }

    const tombs = readTombs();
    tombs.add(cleanTarget.toLowerCase());
    tombs.add(normKey(cleanTarget));
    writeTombs(tombs);

    const store = window.KigerStoreV7;
    if (store && typeof store.list === "function") {
      const matches = store.list().filter((d) => {
        const id = String(d.id || "").toLowerCase();
        const name = String(d.name || "").toLowerCase();
        return (
          id === cleanTarget.toLowerCase() ||
          name === cleanTarget.toLowerCase() ||
          normKey(name) === normKey(cleanTarget)
        );
      });
      matches.forEach((m) => {
        if (typeof store.remove === "function") store.remove(m.id);
        else if (typeof store.delete === "function") store.delete(m.id);
        else if (typeof store.archive === "function") store.archive(m.id, "Deleted by user (v12)");
      });
    }

    if (typeof window.deleteDeal === "function") {
      try { window.deleteDeal(cleanTarget); } catch (_) {}
    }

    purgeDeletedFromDom();
    if (window.KigerOSV9 && typeof window.KigerOSV9.syncAll === "function") {
      window.KigerOSV9.syncAll();
    }
    return true;
  }

  function ensureDeleteButtons() {
    const strip = document.getElementById("kigerCmdStripV11");
    if (strip && !document.getElementById("k12DeleteBtn")) {
      const btn = document.createElement("button");
      btn.id = "k12DeleteBtn";
      btn.type = "button";
      btn.textContent = "Delete Deal";
      btn.style.cssText = "background:#7f1d1d;color:#fff;border:none;border-radius:6px;padding:4px 10px;font-weight:600;cursor:pointer;";
      btn.addEventListener("click", () => {
        const sel = document.getElementById("v8DealSelect");
        const active = (sel && sel.value) || document.getElementById("k11RenameInput")?.value || "";
        const ok = deleteDealByNameOrId(active);
        const st = document.getElementById("k11Status");
        if (st) st.textContent = ok ? `Deleted ${active}` : "Delete cancelled or no deal selected.";
      });
      strip.appendChild(btn);
    }

    document.querySelectorAll("table tbody tr").forEach((tr) => {
      if (tr.querySelector(".k12-row-del")) return;
      const firstCell = tr.cells && tr.cells[0];
      const label = (firstCell && firstCell.textContent || "").trim();
      if (!label || /^(total|subtotal|summary|header)\b/i.test(label)) return;
      const lastCell = tr.cells[tr.cells.length - 1];
      if (!lastCell) return;

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "k12-row-del";
      delBtn.textContent = "Delete";
      delBtn.style.cssText = "margin-left:6px;padding:2px 7px;font-size:11px;border-radius:5px;border:1px solid #991b1b;background:#fff;color:#991b1b;cursor:pointer;";
      delBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        deleteDealByNameOrId(label);
      });
      lastCell.appendChild(delBtn);
    });
  }

  function run() {
    purgeDeletedFromDom();
    ensureDeleteButtons();
  }

  window.KigerDeleteV12 = {
    deleteDeal: deleteDealByNameOrId,
    purge: purgeDeletedFromDom,
    listTombstones: () => Array.from(readTombs()),
    clearTombstones: () => writeTombs(new Set())
  };

  if (window.KigerStoreV7 && typeof window.KigerStoreV7.subscribe === "function") {
    window.KigerStoreV7.subscribe(run);
  }
  document.addEventListener("DOMContentLoaded", run);
  window.addEventListener("hashchange", () => setTimeout(run, 140));
  setTimeout(run, 450);
})();
