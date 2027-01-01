(function () {
  if (window.__KIGER_APPROVED_DEALS_V13__) return;
  window.__KIGER_APPROVED_DEALS_V13__ = true;

  const APPROVED_KEY = "kiger_approved_deals_v13";
  const TOMB_KEY = "kiger_deleted_deals_v12";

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

  function writeSet(key, set) {
    try {
      localStorage.setItem(key, JSON.stringify(Array.from(set)));
    } catch (_) {}
  }

  function isCountyOrJunk(label) {
    const t = String(label || "").trim();
    const low = norm(t);
    if (!low) return true;
    if (/^[0-9,.\s$%-]+$/.test(t)) return true;
    if (COUNTIES.has(low)) return true;
    if (/^(no estimates|needs audit|in progress|active deal|no notes\.?)$/i.test(t)) return true;
    return false;
  }

  function removeCostRowDeleteButtons() {
    document.querySelectorAll(".k12-row-del").forEach((btn) => {
      const tr = btn.closest("tr");
      const text = (tr && tr.textContent || "").toLowerCase();
      const looksLikeCostRow = /stone|pipe|asphalt|diesel|silt|trench|lumber|grading|clearing|soft|carry|conting/.test(text);
      if (looksLikeCostRow) btn.remove();
    });
  }

  function purgeDealEverywhere(target) {
    const key = norm(target);
    if (!key) return false;
    if (!window.confirm(`Delete Scout deal "${target}" everywhere and block re-import?`)) return false;

    const tombs = readSet(TOMB_KEY);
    tombs.add(key);
    writeSet(TOMB_KEY, tombs);

    const approved = readSet(APPROVED_KEY);
    approved.delete(key);
    writeSet(APPROVED_KEY, approved);

    const store = window.KigerStoreV7;
    if (store && typeof store.list === "function") {
      store.list().forEach((d) => {
        if (norm(d.name) === key || norm(d.id) === key) {
          if (typeof store.remove === "function") store.remove(d.id);
          else if (typeof store.delete === "function") store.delete(d.id);
          else if (typeof store.archive === "function") store.archive(d.id, "Deleted in v13");
        }
      });
    }

    Object.keys(localStorage).forEach((lsKey) => {
      if (!/deal|scout|project|kiger/i.test(lsKey) || lsKey === APPROVED_KEY || lsKey === TOMB_KEY) return;
      try {
        const parsed = JSON.parse(localStorage.getItem(lsKey));
        if (Array.isArray(parsed)) {
          const filtered = parsed.filter((item) => {
            if (!item || typeof item !== "object") return true;
            return norm(item.name || item.title || item.id) !== key;
          });
          if (filtered.length !== parsed.length) {
            localStorage.setItem(lsKey, JSON.stringify(filtered));
          }
        }
      } catch (_) {}
    });

    const sel = document.getElementById("v8DealSelect");
    if (sel) {
      Array.from(sel.options).forEach((opt) => {
        if (norm(opt.value) === key || norm(opt.textContent) === key) opt.remove();
      });
    }

    document.querySelectorAll("[data-scout-deal], [data-deal-id], [data-deal-name]").forEach((el) => {
      const id = norm(el.getAttribute("data-deal-id") || el.getAttribute("data-scout-deal"));
      const nm = norm(el.getAttribute("data-deal-name") || el.textContent);
      if (id === key || nm === key) el.remove();
    });

    return true;
  }

  function approveDeal(target) {
    const key = norm(target);
    if (!key || isCountyOrJunk(target)) return;
    const tombs = readSet(TOMB_KEY);
    tombs.delete(key);
    writeSet(TOMB_KEY, tombs);
    const approved = readSet(APPROVED_KEY);
    approved.add(key);
    writeSet(APPROVED_KEY, approved);
    enforceApprovedBuilderList();
  }

  function enforceApprovedBuilderList() {
    const sel = document.getElementById("v8DealSelect");
    if (!sel) return;
    const approved = readSet(APPROVED_KEY);
    const tombs = readSet(TOMB_KEY);

    Array.from(sel.options).forEach((opt) => {
      const label = (opt.textContent || opt.value || "").trim();
      const key = norm(label);
      const isAllowed = !tombs.has(key) && !isCountyOrJunk(label) && (approved.size === 0 ? false : approved.has(key));
      if (!isAllowed && approved.size > 0) {
        opt.hidden = true;
        opt.disabled = true;
      } else if (tombs.has(key) || isCountyOrJunk(label)) {
        opt.remove();
      } else {
        opt.hidden = false;
        opt.disabled = false;
      }
    });
  }

  function wireScoutControls() {
    const strip = document.getElementById("kigerCmdStripV11");
    if (strip && !document.getElementById("k13ApproveBtn")) {
      const approveBtn = document.createElement("button");
      approveBtn.id = "k13ApproveBtn";
      approveBtn.type = "button";
      approveBtn.textContent = "Approve for Builder";
      approveBtn.style.cssText = "background:#14532d;color:#fff;border:none;border-radius:6px;padding:4px 10px;font-weight:600;cursor:pointer;";
      approveBtn.addEventListener("click", () => {
        const inputVal = (document.getElementById("k11RenameInput")?.value || "").trim();
        const selVal = (document.getElementById("v8DealSelect")?.value || "").trim();
        const target = inputVal || selVal;
        if (!target) return;
        approveDeal(target);
        const st = document.getElementById("k11Status");
        if (st) st.textContent = `Approved "${target}" for Site Builder`;
      });
      strip.appendChild(approveBtn);
    }

    const delBtn = document.getElementById("k12DeleteBtn");
    if (delBtn && !delBtn.__k13Wired) {
      delBtn.__k13Wired = true;
      delBtn.addEventListener("click", (e) => {
        e.stopImmediatePropagation();
        const sel = document.getElementById("v8DealSelect");
        const active = (sel && sel.value) || document.getElementById("k11RenameInput")?.value || "";
        const ok = purgeDealEverywhere(active);
        const st = document.getElementById("k11Status");
        if (st) st.textContent = ok ? `Deleted "${active}"` : "Delete cancelled or no deal selected.";
      }, true);
    }
  }

  function run() {
    removeCostRowDeleteButtons();
    wireScoutControls();
    enforceApprovedBuilderList();
  }

  window.KigerApprovedV13 = {
    approve: approveDeal,
    deleteDeal: purgeDealEverywhere,
    listApproved: () => Array.from(readSet(APPROVED_KEY)),
    resetAllowlist: () => localStorage.removeItem(APPROVED_KEY)
  };

  document.addEventListener("DOMContentLoaded", run);
  window.addEventListener("hashchange", () => setTimeout(run, 140));
  setTimeout(run, 450);
})();
