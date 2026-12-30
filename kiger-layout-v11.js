(function () {
  if (window.__KIGER_LAYOUT_V11_CLEAN__) return;
  window.__KIGER_LAYOUT_V11_CLEAN__ = true;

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

  function currentRoute() {
    const h = (location.hash || "").toLowerCase();
    for (const r of ["sandbox", "desk", "costs", "capital", "report", "assumptions", "settings"]) {
      if (h.includes("/" + r)) return r;
    }
    return "scout";
  }

  function cleanDealSelect() {
    const sel = document.getElementById("v8DealSelect");
    if (!sel) return;
    const seen = new Set();
    Array.from(sel.options).forEach((opt) => {
      const txt = (opt.textContent || "").trim();
      const low = txt.toLowerCase();
      const isNum = /^[0-9,.\s]+$/.test(txt);
      const isCounty = COUNTIES.has(low);
      const isJunk = !txt || isNum || isCounty || /^no estimates\.?$/i.test(txt);
      if (isJunk || seen.has(low)) {
        opt.remove();
      } else {
        seen.add(low);
      }
    });
  }

  function applyCleanCss() {
    if (document.getElementById("kigerCleanCssV11")) return;
    const s = document.createElement("style");
    s.id = "kigerCleanCssV11";
    s.textContent = `
      #kigerCapV9, #k6CapBar { display: none !important; }
      body[data-route="capital"] #kigerCapV9, body[data-route="capital"] #k6CapBar { display: flex !important; }
      .re-agent-widget, [id*="re-agent"], [class*="re-agent"] { opacity: 0.22; }
      .re-agent-widget:hover, [id*="re-agent"]:hover, [class*="re-agent"]:hover { opacity: 1; }
      #kigerCmdStripV11 { gap: 6px; padding: 6px 10px; margin: 6px 0; border-radius: 6px; }
    `;
    document.head.appendChild(s);
  }

  function sync() {
    const route = currentRoute();
    document.body.dataset.route = route;
    applyCleanCss();
    cleanDealSelect();
    document.querySelectorAll("#topnav button[data-tab], nav.topnav button[data-tab]").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-tab") === route);
    });
  }

  document.addEventListener("DOMContentLoaded", sync);
  window.addEventListener("hashchange", () => setTimeout(sync, 120));
  setTimeout(sync, 400);
})();
