(function () {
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

  function injectBar() {
    const cards = document.getElementById("v8Cards");
    if (!cards || document.getElementById("kigerLiveDealBar")) return;

    const bar = document.createElement("div");
    bar.id = "kigerLiveDealBar";
    bar.style.cssText = "display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;padding:10px 14px;margin-top:10px;background:#f8fafc;color:#0f172a;border-radius:10px;border:1px solid #cbd5e1;font-size:11.5px;";
    bar.innerHTML = `
      <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;">
        <span style="font-weight:700;color:#0f172a;letter-spacing:0.02em;">UNDERWRITING BASIS</span>
        <label style="display:flex;align-items:center;gap:5px;color:#334155;font-weight:600;">County
          <select id="klbCounty" style="color:#0f172a;background:#fff;border:1px solid #cbd5e1;border-radius:6px;padding:4px 8px;font-weight:600;"></select>
        </label>
        <label style="display:flex;align-items:center;gap:5px;color:#334155;font-weight:600;">Purchase ($)
          <input id="klbPurchase" type="number" step="any" placeholder="0" style="width:110px;color:#0f172a;background:#fff;border:1px solid #cbd5e1;border-radius:6px;padding:4px 8px;font-weight:600;">
        </label>
        <label style="display:flex;align-items:center;gap:5px;color:#334155;font-weight:600;">Exit $/Ac
          <input id="klbCompAc" type="number" step="any" placeholder="0" style="width:98px;color:#0f172a;background:#fff;border:1px solid #cbd5e1;border-radius:6px;padding:4px 8px;font-weight:600;">
        </label>
        <label style="display:flex;align-items:center;gap:5px;color:#334155;font-weight:600;">Neighborhood Exit %
          <input id="klbNbhdPct" type="number" step="1" value="0" style="width:64px;color:#0f172a;background:#fff;border:1px solid #cbd5e1;border-radius:6px;padding:4px 7px;font-weight:600;">
        </label>
        <button type="button" id="klbApply" style="padding:5px 12px;border-radius:6px;border:1px solid #1e3a8a;background:#1e3a8a;color:#fff;font-weight:700;cursor:pointer;">Apply Exit Rate</button>
      </div>
      <div id="klbReadout" style="font-size:11px;color:#475569;font-weight:500;">Exit applies to sale price only (not purchase)</div>
    `;
    cards.parentNode.insertBefore(bar, cards);

    const sel = document.getElementById("klbCounty");
    sel.innerHTML = COUNTIES_100.map((c) => `<option value="${c}">${c}</option>`).join("");

    const getAssump = () => (window.KigerAssumptions ? window.KigerAssumptions.get() : {});
    const hydrateFromBook = () => {
      const book = getAssump();
      const active = book.activeCounty || "Forsyth";
      sel.value = COUNTIES_100.includes(active) ? active : "Forsyth";
      const cObj = (book.counties && book.counties[sel.value]) || {};
      const exitAc = Number(cObj.exitPerAc) || 0;
      const compEl = document.getElementById("klbCompAc");
      if (exitAc > 0 && compEl) compEl.value = exitAc;
      const dockComp = document.getElementById("v8CompPerAc");
      if (dockComp && compEl && Number(compEl.value) > 0) dockComp.value = compEl.value;
    };

    sel.addEventListener("change", () => {
      const book = getAssump();
      const cObj = (book.counties && book.counties[sel.value]) || {};
      const preDev = Number(cObj.preDevPerAc) || 0;
      const exitAc = Number(cObj.exitPerAc) || 0;
      if (window.KigerAssumptions) {
        window.KigerAssumptions.set({
          activeCounty: sel.value,
          site: Object.assign({}, book.site, { defaultCompPerAc: exitAc })
        }, true);
      }
      document.getElementById("klbCompAc").value = exitAc;
      const dockComp = document.getElementById("v8CompPerAc");
      if (dockComp) dockComp.value = exitAc;
      document.getElementById("klbReadout").textContent =
        sel.value + ": Pre-Dev $" + preDev.toLocaleString() + "/ac · Base Exit $" + exitAc.toLocaleString() + "/ac";
    });

    document.getElementById("klbApply").addEventListener("click", () => {
      const compAc = Number(document.getElementById("klbCompAc").value) || 0;
      const nbhdPct = Number(document.getElementById("klbNbhdPct").value) || 0;
      const purchase = Number(document.getElementById("klbPurchase").value) || 0;
      const effExitRate = Math.round(compAc * (1 + nbhdPct / 100));

      const dockComp = document.getElementById("v8CompPerAc");
      if (dockComp) {
        dockComp.value = effExitRate;
        dockComp.dispatchEvent(new Event("input", { bubbles: true }));
      }
      const dockAcq = document.getElementById("v8AcqCost");
      if (dockAcq) {
        dockAcq.value = purchase;
        dockAcq.dispatchEvent(new Event("input", { bubbles: true }));
      }
      const pSync = document.getElementById("v8PurchasePrice");
      if (pSync) {
        pSync.value = purchase;
        pSync.dispatchEvent(new Event("input", { bubbles: true }));
      }
      const nbSync = document.getElementById("v8NbhdPct");
      if (nbSync) {
        nbSync.value = nbhdPct;
        nbSync.dispatchEvent(new Event("input", { bubbles: true }));
      }
      if (typeof window.kigerRepriceUnlocked === "function") {
        window.kigerRepriceUnlocked(effExitRate);
      }
      document.getElementById("klbReadout").textContent =
        sel.value + ": Purchase $" + purchase.toLocaleString() + " · Effective Exit Rate $" + effExitRate.toLocaleString() + "/ac (" + (nbhdPct >= 0 ? "+" : "") + nbhdPct + "% exit)";
    });

    hydrateFromBook();
  }

  setInterval(injectBar, 400);
})();
