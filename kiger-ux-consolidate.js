(function () {
  const TAB_LABELS = {
    scout: "Scout",
    sandbox: "Site Builder",
    costs: "Costs & Bids",
    capital: "Capital",
    desk: "Underwrite",
    report: "Memo",
    assumptions: "Assumptions",
    settings: "Settings"
  };

  function normalizeNavTabs() {
    const buttons = Array.from(document.querySelectorAll("nav.topnav button[data-tab]"));
    if (!buttons.length) return;
    const h = (location.hash || "").toLowerCase();
    let activeTab = "scout";
    if (h.includes("/sandbox")) activeTab = "sandbox";
    else if (h.includes("/costs")) activeTab = "costs";
    else if (h.includes("/capital")) activeTab = "capital";
    else if (h.includes("/desk")) activeTab = "desk";
    else if (h.includes("/report")) activeTab = "report";
    else if (h.includes("/assumptions")) activeTab = "assumptions";
    else if (h.includes("/settings")) activeTab = "settings";

    buttons.forEach((btn) => {
      const key = btn.getAttribute("data-tab");
      if (TAB_LABELS[key] && btn.textContent.trim() !== TAB_LABELS[key]) {
        btn.textContent = TAB_LABELS[key];
      }
      const isActive = key === activeTab;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-pressed", isActive ? "true" : "false");
      btn.style.background = isActive ? "#0f2342" : "";
      btn.style.color = isActive ? "#ffffff" : "";
      btn.style.borderColor = isActive ? "#0f2342" : "";
    });
  }

  function injectCapitalModeToggle() {
    const h = (location.hash || "").toLowerCase();
    if (!h.includes("/capital")) return;
    if (document.getElementById("kigerCapModeBar")) return;
    const anchor = document.querySelector("section:not([style*='display: none']) .card, section:not([style*='display: none']) h2, section:not([style*='display: none']) h3");
    if (!anchor || !anchor.parentElement) return;

    const bar = document.createElement("div");
    bar.id = "kigerCapModeBar";
    bar.style.cssText = "display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;padding:10px 14px;margin-bottom:12px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;font-size:12px;color:#0f172a;";
    bar.innerHTML = `
      <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
        <strong>Funding Structure:</strong>
        <label style="display:flex;align-items:center;gap:4px;"><input type="radio" name="kigerCapMode" value="self_bank" checked> Self-Funded + Bank Loan (John &amp; Mason)</label>
        <label style="display:flex;align-items:center;gap:4px;"><input type="radio" name="kigerCapMode" value="lp_gp"> LP / GP Syndication</label>
        <label style="display:flex;align-items:center;gap:4px;"><input type="radio" name="kigerCapMode" value="all_cash"> 100% Cash</label>
      </div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        <label>Loan LTC % <input id="kigerCustomLtc" type="number" step="1" value="65" style="width:64px;padding:3px 6px;border:1px solid #94a3b8;border-radius:5px;"></label>
        <label>Bank Rate % <input id="kigerCustomRate" type="number" step="0.1" value="7.0" style="width:68px;padding:3px 6px;border:1px solid #94a3b8;border-radius:5px;"></label>
        <label>Origination % <input id="kigerCustomOrig" type="number" step="0.25" value="1.0" style="width:68px;padding:3px 6px;border:1px solid #94a3b8;border-radius:5px;"></label>
      </div>
    `;
    anchor.parentElement.insertBefore(bar, anchor);
  }

  function relabelSandboxChronology() {
    const bCosts = document.getElementById("ksbSyncCosts");
    const bDesk = document.getElementById("ksbSyncDesk");
    if (bCosts) bCosts.textContent = "1. Push to Costs & Bids";
    if (bDesk) bDesk.textContent = "2. Open Underwrite";
  }

  function injectStepBackButton() {
    document.querySelectorAll("section").forEach((sec) => {
      if (sec.querySelector("[data-kiger-step-back]")) return;
      const advBtn = Array.from(sec.querySelectorAll("button")).find((b) => /advance/i.test((b.textContent || "").trim()));
      if (!advBtn || !advBtn.parentElement) return;
      const back = document.createElement("button");
      back.type = "button";
      back.setAttribute("data-kiger-step-back", "1");
      back.textContent = "Step Back";
      back.style.cssText = "padding:6px 10px;border-radius:6px;border:1px solid #64748b;background:#fff;color:#0f172a;font-weight:700;cursor:pointer;margin-right:6px;";
      back.addEventListener("click", () => {
        const reason = window.prompt("Reason for stepping this deal back (e.g., perc fail, road overrun, re-cut lots):");
        if (reason === null) return;
        try {
          const log = JSON.parse(localStorage.getItem("kiger_stage_rollbacks_v1") || "[]");
          log.push({ at: new Date().toISOString(), hash: location.hash, reason: reason.trim() });
          localStorage.setItem("kiger_stage_rollbacks_v1", JSON.stringify(log));
        } catch (_) {}
        const target = (location.hash || "").includes("/desk") ? "costs" : "sandbox";
        const navBtn = document.querySelector(`nav.topnav button[data-tab="${target}"]`);
        if (navBtn) navBtn.click();
      });
      advBtn.parentElement.insertBefore(back, advBtn);
    });
  }

  setInterval(() => {
    normalizeNavTabs();
    relabelSandboxChronology();
    injectCapitalModeToggle();
    injectStepBackButton();
  }, 500);
})();
