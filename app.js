(function () {
  const STORAGE_KEY = "kiger_land_studio_v6_0_unc";
  const STAGES = ["Concept", "Underwriting", "Commitment", "Closing"];
  const TRIAD_COUNTIES = ["Forsyth", "Guilford", "Davie", "Davidson", "Alamance", "Randolph", "Southern Stokes"];
  const ROLE_LABELS = {
    developer: "Developer / Acquisition Lead",
    field: "Field / Construction Manager",
    lender: "Lender / Community Bank",
    lp: "LP / Equity Partner",
    subcontractor: "Subcontractor"
  };

  function seedState() {
    return {
      companyName: "The Kiger Organization",
      access: "admin",
      role: "developer",
      userName: "John Harrison Kiger",
      userEmail: "john@kigerorg.com",
      unlockHistorical: false,
      activeTab: "map-site",
      activeDealId: "deal-doral",
      companySettings: { origFeePct: 1, closeCostPct: 1.5, reserveMo: 3, minDscr: 1.25 },
      ramsesMessages: [
        { role: "ramses", text: "Ready on Piedmont Triad deals. Ask about DSCR, margin floor, or max bid." }
      ],
      deals: [
        {
          id: "deal-doral",
          name: "0 Doral Dr, Tobaccoville",
          county: "Forsyth",
          year: "CY 2026",
          status: "Pipeline",
          acres: 6.4,
          lots: 5,
          sellCostPct: 7,
          ltcPct: 65,
          holdMo: 18,
          amortYr: 30,
          excludeNote: "New Hanover County, Wilmington",
          lotPrice: 72000,
          hardCostPerLot: 24000,
          debtIr: 8.5,
          landBid: 140000,
          mode: "auto",
          altitude: 500,
          requireRezoning: false,
          rowWidthFt: 50,
          maxGradePct: 12,
          minLotAc: 1.28,
          setbackFt: 30,
          repairMult: 2,
          targetMarginPct: 18,
          autoLots: 3,
          autoRoadLf: 735,
          manualRoadPoints: [],
          useQuotesInBase: false,
          quotes: { land: null, hard: null, carry: null, soft: null },
          funding: {
            bankCommitted: 458194, bankPaid: 15000,
            lpCommitted: 170330, lpPaid: 40500,
            gpCommitted: 76390, gpPaid: 10000,
            sellerCommitted: 0, sellerPaid: 0,
            landCost: 325000, landPaid: 35000,
            civilCost: 288000, civilPaid: 18000,
            lenderPaid: 4000,
            softCost: 16426, softPaid: 8500
          },
          stageIndex: 0,
          approvedStages: [],
          signerEmail: "name@kigerorg.com",
          verifiedHuman: false,
          accessType: "NCDOT Paved Frontage",
          dom: 42,
          sellerNote: "",
          feasibilityDue: "",
          percGate: "Pending",
          earnestMoney: 10000,
          comps: [{ note: "Subdivision / $75k / recent", price: 75000 }],
          checklist: [
            { text: "Verify parcel acreage, ROW, and deeded access", done: false },
            { text: "Run SSURGO soil & FEMA/NCDEQ desktop screen", done: false },
            { text: "Confirm target margin and DSCR floor", done: false }
          ],
          comments: [],
          audit: ["Seeded 0 Doral Dr, Tobaccoville (CY 2026)."],
          snapshots: []
        },
        {
          id: "deal-pine",
          name: "3247 Pine Brook Ln, Greensboro",
          county: "Guilford",
          year: "CY 2026",
          status: "Under Contract",
          acres: 8.2,
          lots: 6,
          sellCostPct: 7,
          ltcPct: 65,
          holdMo: 18,
          amortYr: 30,
          excludeNote: "New Hanover County, Wilmington",
          lotPrice: 78000,
          hardCostPerLot: 24500,
          debtIr: 8.25,
          landBid: 165000,
          mode: "auto",
          altitude: 500,
          requireRezoning: false,
          rowWidthFt: 50,
          maxGradePct: 12,
          minLotAc: 1.2,
          setbackFt: 30,
          repairMult: 2,
          targetMarginPct: 18,
          autoLots: 5,
          autoRoadLf: 690,
          manualRoadPoints: [],
          useQuotesInBase: false,
          quotes: { land: null, hard: null, carry: null, soft: null },
          funding: {
            bankCommitted: 0, bankPaid: 0,
            lpCommitted: 0, lpPaid: 0,
            gpCommitted: 0, gpPaid: 0,
            sellerCommitted: 0, sellerPaid: 0,
            landCost: 0, landPaid: 0,
            civilCost: 0, civilPaid: 0,
            lenderPaid: 0,
            softCost: 0, softPaid: 0
          },
          stageIndex: 1,
          approvedStages: ["Concept"],
          signerEmail: "name@kigerorg.com",
          verifiedHuman: false,
          accessType: "NCDOT Paved Frontage",
          dom: 28,
          sellerNote: "",
          feasibilityDue: "",
          percGate: "Pending",
          earnestMoney: 15000,
          comps: [],
          checklist: [{ text: "Confirm Phase I ESA & perc slot", done: false }],
          comments: [],
          audit: ["Seeded 3247 Pine Brook Ln, Greensboro (CY 2026)."],
          snapshots: []
        },
        {
          id: "deal-stoney",
          name: "Stoney Creek Church Rd, Burlington",
          county: "Alamance",
          year: "CY 2025",
          status: "Closed",
          acres: 7.5,
          lots: 5,
          sellCostPct: 7,
          ltcPct: 65,
          holdMo: 24,
          amortYr: 30,
          excludeNote: "New Hanover County, Wilmington",
          lotPrice: 70000,
          hardCostPerLot: 25000,
          debtIr: 8.5,
          landBid: 131000,
          mode: "auto",
          altitude: 45000,
          requireRezoning: false,
          rowWidthFt: 50,
          maxGradePct: 12,
          minLotAc: 1.3,
          setbackFt: 30,
          repairMult: 2,
          targetMarginPct: 18,
          autoLots: 3,
          autoRoadLf: 735,
          manualRoadPoints: [],
          useQuotesInBase: false,
          quotes: { land: null, hard: null, carry: null, soft: null },
          funding: {
            bankCommitted: 0, bankPaid: 0,
            lpCommitted: 0, lpPaid: 0,
            gpCommitted: 0, gpPaid: 0,
            sellerCommitted: 0, sellerPaid: 0,
            landCost: 0, landPaid: 0,
            civilCost: 0, civilPaid: 0,
            lenderPaid: 0,
            softCost: 0, softPaid: 0
          },
          stageIndex: 3,
          approvedStages: ["Concept", "Underwriting", "Commitment", "Closing"],
          signerEmail: "name@kigerorg.com",
          verifiedHuman: true,
          accessType: "NCDOT Paved Frontage",
          dom: 64,
          sellerNote: "Closed historical record",
          feasibilityDue: "",
          percGate: "Cleared",
          earnestMoney: 10000,
          comps: [],
          checklist: [{ text: "Historical close archived", done: true }],
          comments: [],
          audit: ["Seeded Stoney Creek Church Rd, Burlington (CY 2025, Closed)."],
          snapshots: []
        }
      ]
    };
  }

  let state = loadState();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return seedState();
  }

  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) {}
  }

  function activeDeal() {
    return state.deals.find(d => d.id === state.activeDealId) || state.deals[0];
  }

  function isLocked(deal) {
    return deal.year === "CY 2025" && !state.unlockHistorical;
  }

  function canEdit(deal) {
    return !isLocked(deal) && (state.access === "admin" || state.access === "editor");
  }

  function redactMoney(val) {
    if (state.role === "subcontractor") return "REDACTED";
    return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(val);
  }

  function manualRoadLf(deal) {
    const pts = deal.manualRoadPoints || [];
    if (pts.length < 2) return deal.autoRoadLf;
    let px = 0;
    for (let i = 1; i < pts.length; i++) {
      px += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    }
    return Math.round(px * 2.2);
  }

  function scoreDeal(deal) {
    const cs = state.companySettings;
    const rezExtra = deal.requireRezoning ? 0.06 * deal.landBid + 18000 : 0;
    const lots = Math.max(1, deal.lots);
    const grossRev = lots * deal.lotPrice;
    const netRev = grossRev * (1 - deal.sellCostPct / 100);
    const hardTotal = lots * deal.hardCostPerLot;
    const debt = (deal.landBid + hardTotal) * (deal.ltcPct / 100);
    const origFee = debt * (cs.origFeePct / 100);
    const closeCost = deal.landBid * (cs.closeCostPct / 100);
    const monthlyRate = deal.debtIr / 100 / 12;
    const nPayments = deal.amortYr * 12;
    const pmt = monthlyRate > 0
      ? debt * (monthlyRate * Math.pow(1 + monthlyRate, nPayments)) / (Math.pow(1 + monthlyRate, nPayments) - 1)
      : debt / nPayments;
    const carry = pmt * deal.holdMo;
    const reserve = pmt * cs.reserveMo;
    const soft = Math.round(hardTotal * 0.08) + rezExtra;
    const allIn = deal.landBid + hardTotal + origFee + closeCost + carry + reserve + soft;
    const profit = netRev - allIn;
    const marginPct = netRev > 0 ? (profit / netRev) * 100 : 0;
    const dscr = pmt > 0 ? (netRev / Math.max(1, deal.holdMo) * 0.35) / pmt : 0;

    // Patched cash-flow timing: staged takedown reduces artificial IRR spikes
    const equity = Math.max(1, allIn - debt);
    const cashFlows = [-equity];
    const months = Math.max(6, deal.holdMo);
    for (let m = 1; m <= months; m++) {
      const lotClose = m === Math.max(1, Math.round(months * 0.7)) ? netRev * 0.5 : (m === months ? netRev * 0.5 : 0);
      const debtPay = m <= months ? pmt : 0;
      cashFlows.push(lotClose - debtPay);
    }
    const levIrr = computeIrr(cashFlows);
    const unlevIrr = computeIrr([-allIn, ...Array(months - 1).fill(0), netRev]);
    const debtYield = debt > 0 ? ((netRev / Math.max(1, deal.holdMo / 12) * 0.25) / debt) * 100 : 0;

    // Patched quote baseline parity: blank quotes match baseline exactly ($0 drift)
    const qLand = deal.quotes.land != null ? deal.quotes.land : deal.landBid;
    const qHard = deal.quotes.hard != null ? deal.quotes.hard : hardTotal;
    const qCarry = deal.quotes.carry != null ? deal.quotes.carry : carry;
    const qSoft = deal.quotes.soft != null ? deal.quotes.soft : (soft + origFee + closeCost + reserve);
    const quoteProfit = netRev - (qLand + qHard + qCarry + qSoft);
    const quoteDrift = Math.round(quoteProfit - profit);

    const downsideProfit = (lots * deal.lotPrice * 0.9 * (1 - deal.sellCostPct / 100)) - (allIn + hardTotal * 0.15);
    const sellerAskProfit = netRev - (allIn + Math.max(0, deal.landBid * 0.15));

    const usableAc = Math.max(0.5, +(deal.acres - deal.rowWidthFt * 0.008 - (deal.requireRezoning ? 0.6 : 0)).toFixed(2));
    return { netRev, allIn, profit, marginPct, dscr, levIrr, unlevIrr, debtYield, usableAc, downsideProfit, sellerAskProfit, quoteProfit, quoteDrift, qLand, qHard, qCarry, qSoft };
  }

  function computeIrr(flows) {
    let low = -0.5, high = 2.0, mid = 0;
    for (let i = 0; i < 60; i++) {
      mid = (low + high) / 2;
      let npv = 0;
      for (let t = 0; t < flows.length; t++) npv += flows[t] / Math.pow(1 + mid, t / 12);
      if (npv > 0) low = mid; else high = mid;
    }
    return +(mid * 100).toFixed(1);
  }

  function renderAll() {
    const deal = activeDeal();
    const m = scoreDeal(deal);
    const locked = isLocked(deal);
    const editable = canEdit(deal);

    // Top profile
    const initials = (state.userName || "JK").trim().split(/\s+/).map(p => p[0]).slice(0, 2).join("").toUpperCase();
    document.getElementById("profile-avatar").textContent = initials || "JK";
    document.getElementById("profile-label").textContent = `${initials || "JK"} | ${state.role}`;

    // Tabs
    document.querySelectorAll(".nav-tab").forEach(btn => btn.classList.toggle("is-active", btn.dataset.tab === state.activeTab));
    document.querySelectorAll(".tab-panel").forEach(p => p.classList.toggle("is-active", p.id === `tab-${state.activeTab}`));

    // Stage Gate stepper
    document.getElementById("stage-stepper").innerHTML = STAGES.map((st, idx) => {
      const cls = idx < deal.stageIndex ? "is-done" : (idx === deal.stageIndex ? "is-active" : "");
      return `<span class="step-pill ${cls}">${idx + 1}. ${st}</span>`;
    }).join("");

    // Project Drive
    document.getElementById("rename-input").value = deal.name;
    document.getElementById("rename-btn").disabled = !editable;
    document.getElementById("project-list").innerHTML = state.deals.map(d => `
      <div class="project-card ${d.id === deal.id ? "is-active" : ""}" data-deal="${d.id}">
        <div class="project-title">${d.name}</div>
        <div class="project-meta">${d.year} | ${d.status}${d.year === "CY 2025" && !state.unlockHistorical ? " [LOCKED]" : ""} | ${d.acres} ac</div>
      </div>
    `).join("");

    // Workspace & Roles
    document.getElementById("company-name").value = state.companyName;
    document.getElementById("access-select").value = state.access;
    document.getElementById("unlock-historical").checked = state.unlockHistorical;
    document.getElementById("role-buttons").innerHTML = Object.keys(ROLE_LABELS).map(r => `
      <button type="button" data-role="${r}" class="${state.role === r ? "btn-accent" : ""}">${r === "developer" ? "Developer" : r === "field" ? "Field / CM" : r === "lender" ? "Lender" : r === "lp" ? "LP" : "Subcontractor"}</button>
    `).join("");
    document.getElementById("role-summary").textContent = `Active view: ${ROLE_LABELS[state.role]}. ${state.role === "subcontractor" ? "Financials redacted." : "Full pro forma visible."}`;

    // Map & Site controls
    document.getElementById("mode-auto-btn").classList.toggle("btn-accent", deal.mode === "auto");
    document.getElementById("mode-manual-btn").classList.toggle("btn-accent", deal.mode === "manual");
    document.getElementById("altitude-select").value = String(deal.altitude);
    document.getElementById("require-rezoning").checked = deal.requireRezoning;
    document.getElementById("active-deal-meta").textContent = `${deal.name} (${deal.county} Co. | ${deal.year} | ${deal.status}${locked ? " [LOCKED]" : ""} | ${state.companyName})`;
    ["run-auto-btn", "snap-auto-btn", "clear-roads-btn"].forEach(id => { document.getElementById(id).disabled = !editable; });
    drawCanvas(deal);

    // Guardrails
    document.getElementById("guardrails-panel").innerHTML = `
      <div class="grid-2">
        <label class="field">ROW Width (ft)<input type="number" data-df="rowWidthFt" value="${deal.rowWidthFt}" ${editable ? "" : "disabled"} /></label>
        <label class="field">Max Grade (%)<input type="number" data-df="maxGradePct" value="${deal.maxGradePct}" ${editable ? "" : "disabled"} /></label>
        <label class="field">Min Lot (ac)<input type="number" step="0.05" data-df="minLotAc" value="${deal.minLotAc}" ${editable ? "" : "disabled"} /></label>
        <label class="field">Setback (ft)<input type="number" data-df="setbackFt" value="${deal.setbackFt}" ${editable ? "" : "disabled"} /></label>
        <label class="field">Repair Area Mult.<input type="number" data-df="repairMult" value="${deal.repairMult}" ${editable ? "" : "disabled"} /></label>
        <label class="field">Target Margin (%)<input type="number" data-df="targetMarginPct" value="${deal.targetMarginPct}" ${editable ? "" : "disabled"} /></label>
      </div>
      <div class="muted-note">Net Usable: ${m.usableAc} ac | Setback: ${deal.setbackFt} ft | Margin vs. Floor (${deal.targetMarginPct}%): <span class="${m.marginPct >= deal.targetMarginPct ? "flag-ok" : "flag-bad"}">${m.marginPct.toFixed(1)}%</span></div>
    `;

    // Residual Land Model
    document.getElementById("residual-panel").innerHTML = `
      <div class="kpi-grid">
        <div class="kpi-box"><div class="kpi-label">Base Profit</div><div class="kpi-val">${redactMoney(m.profit)}</div></div>
        <div class="kpi-box"><div class="kpi-label">DSCR / Lev IRR</div><div class="kpi-val">${state.role === "subcontractor" ? "REDACTED" : `${m.dscr.toFixed(2)}x / ${m.levIrr}%`}</div></div>
      </div>
      <label class="field">Lot Price ($)<input type="number" data-df="lotPrice" value="${deal.lotPrice}" ${editable ? "" : "disabled"} /></label>
      <label class="field" style="margin-top:6px;">Hard Cost / Lot ($)<input type="number" data-df="hardCostPerLot" value="${deal.hardCostPerLot}" ${editable ? "" : "disabled"} /></label>
      <label class="field" style="margin-top:6px;">Debt IR (%)<input type="number" step="0.25" data-df="debtIr" value="${deal.debtIr}" ${editable ? "" : "disabled"} /></label>
      <label class="field" style="margin-top:6px;">Land Bid ($)<input type="number" data-df="landBid" value="${deal.landBid}" ${editable ? "" : "disabled"} /></label>
      <table style="margin-top:10px;">
        <thead><tr><th>Case</th><th>Net Rev</th><th>All-In</th><th>Profit</th></tr></thead>
        <tbody>
          <tr><td>Base</td><td>${redactMoney(m.netRev)}</td><td>${redactMoney(m.allIn)}</td><td>${redactMoney(m.profit)}</td></tr>
          <tr><td>Downside</td><td>${redactMoney(deal.lots * deal.lotPrice * 0.9 * 0.93)}</td><td>${redactMoney(m.allIn + deal.lots * deal.hardCostPerLot * 0.15)}</td><td>${redactMoney(m.downsideProfit)}</td></tr>
          <tr><td>Seller Ask</td><td>${redactMoney(m.netRev)}</td><td>${redactMoney(m.allIn + deal.landBid * 0.15)}</td><td>${redactMoney(m.sellerAskProfit)}</td></tr>
        </tbody>
      </table>
      <div class="muted-note">Base Unlev IRR: ${state.role === "subcontractor" ? "REDACTED" : `${m.unlevIrr}%`} | Debt Yield: ${state.role === "subcontractor" ? "REDACTED" : `${m.debtYield.toFixed(1)}%`}</div>
    `;

    // Team Defaults
    document.getElementById("defaults-panel").innerHTML = `
      <div class="grid-2">
        <label class="field">County<select data-df="county">${TRIAD_COUNTIES.map(c => `<option ${deal.county === c ? "selected" : ""}>${c}</option>`).join("")}</select></label>
        <label class="field">Acres<input type="number" step="0.1" data-df="acres" value="${deal.acres}" ${editable ? "" : "disabled"} /></label>
        <label class="field">Lots<input type="number" data-df="lots" value="${deal.lots}" ${editable ? "" : "disabled"} /></label>
        <label class="field">Sell Cost (%)<input type="number" step="0.5" data-df="sellCostPct" value="${deal.sellCostPct}" ${editable ? "" : "disabled"} /></label>
        <label class="field">LTC (%)<input type="number" data-df="ltcPct" value="${deal.ltcPct}" ${editable ? "" : "disabled"} /></label>
        <label class="field">Hold (Mo)<input type="number" data-df="holdMo" value="${deal.holdMo}" ${editable ? "" : "disabled"} /></label>
        <label class="field">Amort (Yr)<input type="number" data-df="amortYr" value="${deal.amortYr}" ${editable ? "" : "disabled"} /></label>
        <label class="field">Exclude (Opt)<input type="text" data-df="excludeNote" value="${deal.excludeNote}" ${editable ? "" : "disabled"} /></label>
      </div>
    `;

    // County Rule Check
    document.getElementById("county-rule-panel").innerHTML = `
      <p class="muted-note" style="margin-top:0;">Verify Minor vs. Major subdivision cap, ROW width, and Will-Serve water. Exclusions: ${deal.excludeNote}.</p>
      <label class="check"><input id="human-verify" type="checkbox" ${deal.verifiedHuman ? "checked" : ""} ${editable ? "" : "disabled"} /><span>Human verification completed (pre-app call &amp; deed/covenant check)</span></label>
    `;

    // Layout Comparison
    const mRoad = manualRoadLf(deal);
    const autoProfit = deal.autoLots * deal.lotPrice * 0.93 - deal.landBid - deal.autoLots * deal.hardCostPerLot;
    const manProfit = deal.lots * deal.lotPrice * 0.93 - deal.landBid - deal.lots * deal.hardCostPerLot;
    document.getElementById("layout-compare-panel").innerHTML = `
      <table>
        <thead><tr><th>Layout</th><th>Lots</th><th>Road LF</th><th>Hard Cost</th><th>Est. Profit</th></tr></thead>
        <tbody>
          <tr><td>Auto-Optimize</td><td>${deal.autoLots}</td><td>${deal.autoRoadLf}</td><td>${redactMoney(deal.autoLots * deal.hardCostPerLot)}</td><td>${redactMoney(autoProfit)}</td></tr>
          <tr><td>Manual Sandbox</td><td>${deal.lots}</td><td>${mRoad}</td><td>${redactMoney(deal.lots * deal.hardCostPerLot)}</td><td>${redactMoney(manProfit)}</td></tr>
        </tbody>
      </table>
    `;

    // Quotes
    document.getElementById("quotes-panel").innerHTML = `
      <label class="check" style="margin-bottom:8px;"><input id="use-quotes-base" type="checkbox" ${deal.useQuotesInBase ? "checked" : ""} ${editable ? "" : "disabled"} /><span>Use Quotes in Base Math</span></label>
      <div class="grid-2">
        <label class="field">Land Quote ($)<input type="number" data-q="land" value="${deal.quotes.land ?? ""}" placeholder="Model est." ${editable ? "" : "disabled"} /></label>
        <label class="field">Hard Cost Quote ($)<input type="number" data-q="hard" value="${deal.quotes.hard ?? ""}" placeholder="Model est." ${editable ? "" : "disabled"} /></label>
        <label class="field">Carry / Debt Quote ($)<input type="number" data-q="carry" value="${deal.quotes.carry ?? ""}" placeholder="Model est." ${editable ? "" : "disabled"} /></label>
        <label class="field">Closing / Soft Quote ($)<input type="number" data-q="soft" value="${deal.quotes.soft ?? ""}" placeholder="Model est." ${editable ? "" : "disabled"} /></label>
      </div>
      <table style="margin-top:10px;">
        <thead><tr><th>Metric</th><th>Baseline</th><th>Quote-Adj.</th><th>Drift</th></tr></thead>
        <tbody>
          <tr><td>Net Profit</td><td>${redactMoney(m.profit)}</td><td>${redactMoney(m.quoteProfit)}</td><td class="${m.quoteDrift === 0 ? "flag-ok" : "flag-warn"}">${redactMoney(m.quoteDrift)}</td></tr>
          <tr><td>Land Bid</td><td>${redactMoney(deal.landBid)}</td><td>${redactMoney(m.qLand)}</td><td>$0</td></tr>
        </tbody>
      </table>
    `;

    // HBU Gate
    document.getElementById("hbu-panel").innerHTML = `
      <ul>
        <li><strong>Legally Permissible:</strong> Verify UDO, covenants, and county overrides.</li>
        <li><strong>Physically Possible:</strong> ${deal.accessType} | Perc: ${deal.percGate}.</li>
        <li><strong>Financially Feasible:</strong> Target ${deal.targetMarginPct}%+ margin, DSCR &gt;= ${state.companySettings.minDscr}x.</li>
        <li><strong>Maximally Productive:</strong> Compare subdivision vs. estate hold vs. assemblage.</li>
      </ul>
    `;

    // Ledger
    const cyDeals = state.deals.filter(d => d.year === "CY 2026");
    const cyRev = cyDeals.reduce((s, d) => s + scoreDeal(d).netRev, 0);
    const cyProf = cyDeals.reduce((s, d) => s + scoreDeal(d).profit, 0);
    const f = deal.funding;
    document.getElementById("ledger-panel").innerHTML = `
      <div class="muted-note" style="margin-top:0; margin-bottom:8px;">Scope: CY 2026 (${cyDeals.length} deals) | Net Rev: ${redactMoney(cyRev)} | Net Profit: ${redactMoney(cyProf)}</div>
      <table>
        <thead><tr><th>Funding Source</th><th>Committed</th><th>Paid</th><th>Remaining</th></tr></thead>
        <tbody>
          <tr><td>Bank / LTC Debt</td><td>${redactMoney(f.bankCommitted)}</td><td>${redactMoney(f.bankPaid)}</td><td>${redactMoney(f.bankCommitted - f.bankPaid)}</td></tr>
          <tr><td>LP Equity</td><td>${redactMoney(f.lpCommitted)}</td><td>${redactMoney(f.lpPaid)}</td><td>${redactMoney(f.lpCommitted - f.lpPaid)}</td></tr>
          <tr><td>GP Co-Invest</td><td>${redactMoney(f.gpCommitted)}</td><td>${redactMoney(f.gpPaid)}</td><td>${redactMoney(f.gpCommitted - f.gpPaid)}</td></tr>
          <tr><td>Seller Carry</td><td>${redactMoney(f.sellerCommitted)}</td><td>${redactMoney(f.sellerPaid)}</td><td>${redactMoney(f.sellerCommitted - f.sellerPaid)}</td></tr>
        </tbody>
      </table>
    `;

    // Survey Reconciliation
    document.getElementById("survey-panel").innerHTML = `
      <div class="row-inline">
        <label class="field">Verified Acres<input id="survey-acres" type="number" step="0.1" value="${deal.acres}" ${editable ? "" : "disabled"} /></label>
        <label class="field">Rec. Lots<input id="survey-lots" type="number" value="${deal.lots}" ${editable ? "" : "disabled"} /></label>
        <button id="apply-survey-btn" type="button" ${editable ? "" : "disabled"}>Apply Survey Patch + Snapshot</button>
      </div>
      <div class="muted-note">Snapshots saved: ${deal.snapshots.length}</div>
    `;

    // Stage Gate & Settings
    const curStage = STAGES[deal.stageIndex];
    const approved = deal.approvedStages.includes(curStage);
    document.getElementById("stage-gate-panel").innerHTML = `
      <div class="muted-note" style="margin-top:0;">Current Stage: <strong>${curStage}</strong> (${approved ? "Approved" : "Pending Admin sign-off"})</div>
      <label class="field" style="margin-top:8px;">Signer Email<input id="signer-email" type="email" value="${deal.signerEmail}" ${state.access === "admin" && !locked ? "" : "disabled"} /></label>
      <div class="row-inline" style="margin-top:8px;">
        <button id="approve-stage-btn" type="button" ${state.access === "admin" && !locked ? "" : "disabled"}>Approve Stage</button>
        <button id="advance-stage-btn" type="button" ${state.access === "admin" && approved && deal.stageIndex < STAGES.length - 1 && !locked ? "" : "disabled"}>Advance Stage</button>
      </div>
    `;

    // Docs & JSON
    document.getElementById("docs-panel").innerHTML = `
      <div class="row-inline">
        <button id="export-json-btn" type="button">Export JSON</button>
        <button id="reset-demo-btn" type="button">Reset Seed Data</button>
      </div>
      <div class="muted-note">Saved locally in browser (${STORAGE_KEY}).</div>
    `;

    // Checklist
    document.getElementById("checklist-panel").innerHTML = deal.checklist.map((c, i) => `
      <label class="check" style="margin-bottom:6px;"><input type="checkbox" data-chk="${i}" ${c.done ? "checked" : ""} ${editable ? "" : "disabled"} /><span>${c.text}</span></label>
    `).join("");

    // Audit Log
    document.getElementById("audit-panel").innerHTML = `
      <div class="row-inline" style="margin-bottom:8px;">
        <input id="comment-input" type="text" placeholder="Add handoff note or edit log" ${editable ? "" : "disabled"} />
        <button id="post-comment-btn" type="button" ${editable ? "" : "disabled"}>Post</button>
      </div>
      ${deal.audit.slice().reverse().map(a => `<div class="audit-item">${a}</div>`).join("")}
    `;

    // Ramses Drawer
    document.getElementById("ramses-messages").innerHTML = state.ramsesMessages.map(msg => `
      <div class="ramses-msg"><strong>${msg.role === "user" ? "You" : "Ramses"}:</strong> ${msg.text}</div>
    `).join("");
  }

  function drawCanvas(deal) {
    const canvas = document.getElementById("site-canvas");
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#eef4f9";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (deal.altitude === 45000) {
      ctx.font = "600 13px Inter, sans-serif";
      ctx.fillStyle = "#13294b";
      ctx.fillText("45,000 ft Triad Overview (7-County Default, 100-County Ready)", 20, 32);
      TRIAD_COUNTIES.forEach((c, i) => {
        const x = 20 + (i % 4) * 180;
        const y = 56 + Math.floor(i / 4) * 96;
        ctx.fillStyle = c === deal.county ? "#4b9cd3" : "#ffffff";
        ctx.strokeStyle = "#13294b";
        ctx.lineWidth = 1.5;
        ctx.fillRect(x, y, 162, 74);
        ctx.strokeRect(x, y, 162, 74);
        ctx.fillStyle = c === deal.county ? "#ffffff" : "#111827";
        ctx.fillText(c, x + 12, y + 28);
      });
      document.getElementById("canvas-caption").textContent = "Regional Triad view active. Switch altitude to 500 ft for parcel layout.";
      return;
    }

    const padX = 36, padY = 42, w = canvas.width - padX * 2, h = canvas.height - padY * 2;
    ctx.strokeStyle = "#13294b";
    ctx.lineWidth = 2;
    ctx.strokeRect(padX, padY, w, h);

    const lotCount = Math.max(1, Math.min(12, deal.lots));
    const lotW = w / lotCount;
    for (let i = 0; i < lotCount; i++) {
      ctx.fillStyle = i % 2 === 0 ? "#dcebf7" : "#f8fafc";
      ctx.fillRect(padX + i * lotW, padY + 48, lotW - 4, h - 76);
      ctx.strokeStyle = "#4b9cd3";
      ctx.strokeRect(padX + i * lotW, padY + 48, lotW - 4, h - 76);
      ctx.fillStyle = "#13294b";
      ctx.font = "600 12px Inter, sans-serif";
      ctx.fillText(`Lot ${i + 1}`, padX + i * lotW + 10, padY + 72);
    }

    // Road corridor
    ctx.fillStyle = "#13294b";
    ctx.fillRect(padX, padY + 18, w, 18);
    ctx.fillStyle = "#ffffff";
    ctx.font = "11px Inter, sans-serif";
    ctx.fillText(`Frontage: ${deal.accessType} | ROW ${deal.rowWidthFt} ft | Road LF: ${manualRoadLf(deal)}`, padX + 12, padY + 31);

    // Manual Sandbox strokes
    if (deal.manualRoadPoints.length > 1) {
      ctx.strokeStyle = "#b45309";
      ctx.lineWidth = 3;
      ctx.beginPath();
      deal.manualRoadPoints.forEach((p, idx) => idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
      ctx.stroke();
    }
    document.getElementById("canvas-caption").textContent = `Mode: ${deal.mode === "manual" ? "Manual Sandbox (click/drag to sketch road LF)" : "Auto-Optimize"} | Altitude: ${deal.altitude} ft`;
  }

  // Event Wiring
  document.getElementById("auth-form").addEventListener("submit", e => {
    e.preventDefault();
    state.userName = document.getElementById("auth-name").value.trim() || "John Harrison Kiger";
    state.userEmail = document.getElementById("auth-email").value.trim() || "john@kigerorg.com";
    state.role = document.getElementById("auth-role").value;
    state.access = state.role === "developer" ? "admin" : (state.role === "field" ? "editor" : "viewer");
    saveState();
    document.getElementById("auth-gate").classList.add("hidden");
    renderAll();
  });

  document.getElementById("profile-chip").addEventListener("click", () => {
    document.getElementById("auth-gate").classList.remove("hidden");
  });

  document.querySelectorAll(".nav-tab").forEach(btn => {
    btn.addEventListener("click", () => {
      state.activeTab = btn.dataset.tab;
      saveState();
      renderAll();
    });
  });

  document.getElementById("rename-btn").addEventListener("click", () => {
    const deal = activeDeal();
    if (!canEdit(deal)) return;
    const val = document.getElementById("rename-input").value.trim();
    if (!val) return;
    deal.name = val;
    deal.audit.push(`Renamed project to "${val}" by ${state.userName}.`);
    saveState();
    renderAll();
  });

  document.getElementById("project-list").addEventListener("click", e => {
    const card = e.target.closest("[data-deal]");
    if (!card) return;
    state.activeDealId = card.dataset.deal;
    saveState();
    renderAll();
  });

  document.getElementById("role-buttons").addEventListener("click", e => {
    const btn = e.target.closest("[data-role]");
    if (!btn) return;
    state.role = btn.dataset.role;
    saveState();
    renderAll();
  });

  document.getElementById("access-select").addEventListener("change", e => { state.access = e.target.value; saveState(); renderAll(); });
  document.getElementById("company-name").addEventListener("change", e => { state.companyName = e.target.value; saveState(); renderAll(); });
  document.getElementById("unlock-historical").addEventListener("change", e => { state.unlockHistorical = e.target.checked; saveState(); renderAll(); });
  document.getElementById("altitude-select").addEventListener("change", e => { const d = activeDeal(); if (canEdit(d)) { d.altitude = Number(e.target.value); saveState(); renderAll(); } });
  document.getElementById("require-rezoning").addEventListener("change", e => { const d = activeDeal(); if (canEdit(d)) { d.requireRezoning = e.target.checked; saveState(); renderAll(); } });
  document.getElementById("mode-auto-btn").addEventListener("click", () => { const d = activeDeal(); if (canEdit(d)) { d.mode = "auto"; saveState(); renderAll(); } });
  document.getElementById("mode-manual-btn").addEventListener("click", () => { const d = activeDeal(); if (canEdit(d)) { d.mode = "manual"; saveState(); renderAll(); } });
  document.getElementById("run-auto-btn").addEventListener("click", () => { const d = activeDeal(); if (canEdit(d)) { d.lots = d.autoLots; d.manualRoadPoints = []; d.audit.push("Ran Auto-Optimize layout."); saveState(); renderAll(); } });
  document.getElementById("snap-auto-btn").addEventListener("click", () => { const d = activeDeal(); if (canEdit(d)) { d.mode = "auto"; d.manualRoadPoints = []; saveState(); renderAll(); } });
  document.getElementById("clear-roads-btn").addEventListener("click", () => { const d = activeDeal(); if (canEdit(d)) { d.manualRoadPoints = []; saveState(); renderAll(); } });

  let drawing = false;
  const canvas = document.getElementById("site-canvas");
  function canvasPt(e) {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * canvas.width, y: ((e.clientY - r.top) / r.height) * canvas.height };
  }
  canvas.addEventListener("mousedown", e => {
    const d = activeDeal();
    if (!canEdit(d) || d.mode !== "manual" || d.altitude === 45000) return;
    drawing = true;
    d.manualRoadPoints.push(canvasPt(e));
    drawCanvas(d);
  });
  canvas.addEventListener("mousemove", e => {
    if (!drawing) return;
    const d = activeDeal();
    d.manualRoadPoints.push(canvasPt(e));
    drawCanvas(d);
  });
  window.addEventListener("mouseup", () => {
    if (!drawing) return;
    drawing = false;
    saveState();
    renderAll();
  });

  document.body.addEventListener("change", e => {
    const d = activeDeal();
    if (e.target.id === "human-verify" && canEdit(d)) { d.verifiedHuman = e.target.checked; saveState(); renderAll(); return; }
    if (e.target.id === "use-quotes-base" && canEdit(d)) { d.useQuotesInBase = e.target.checked; saveState(); renderAll(); return; }
    if (e.target.dataset.chk != null && canEdit(d)) { d.checklist[Number(e.target.dataset.chk)].done = e.target.checked; saveState(); renderAll(); return; }
    if (e.target.dataset.df && canEdit(d)) {
      const k = e.target.dataset.df;
      d[k] = e.target.type === "number" ? Number(e.target.value) : e.target.value;
      saveState();
      renderAll();
      return;
    }
    if (e.target.dataset.q && canEdit(d)) {
      const k = e.target.dataset.q;
      d.quotes[k] = e.target.value === "" ? null : Number(e.target.value);
      saveState();
      renderAll();
    }
  });

  document.body.addEventListener("click", e => {
    const d = activeDeal();
    if (e.target.id === "apply-survey-btn" && canEdit(d)) {
      d.acres = Number(document.getElementById("survey-acres").value) || d.acres;
      d.lots = Number(document.getElementById("survey-lots").value) || d.lots;
      d.snapshots.push({ at: new Date().toISOString(), acres: d.acres, lots: d.lots });
      d.audit.push(`Survey patch applied (${d.acres} ac, ${d.lots} lots).`);
      saveState();
      renderAll();
    } else if (e.target.id === "approve-stage-btn" && state.access === "admin" && !isLocked(d)) {
      const st = STAGES[d.stageIndex];
      d.signerEmail = document.getElementById("signer-email").value || d.signerEmail;
      if (!d.approvedStages.includes(st)) d.approvedStages.push(st);
      d.audit.push(`Stage "${st}" approved by ${d.signerEmail}.`);
      saveState();
      renderAll();
    } else if (e.target.id === "advance-stage-btn" && state.access === "admin" && !isLocked(d)) {
      if (d.stageIndex < STAGES.length - 1) {
        d.stageIndex += 1;
        d.audit.push(`Advanced to stage "${STAGES[d.stageIndex]}".`);
        saveState();
        renderAll();
      }
    } else if (e.target.id === "post-comment-btn" && canEdit(d)) {
      const txt = document.getElementById("comment-input").value.trim();
      if (!txt) return;
      d.comments.push(txt);
      d.audit.push(`Note (${state.userName}): ${txt}`);
      saveState();
      renderAll();
    } else if (e.target.id === "export-json-btn") {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "kiger-land-studio-backup.json";
      a.click();
      URL.revokeObjectURL(url);
    } else if (e.target.id === "reset-demo-btn") {
      state = seedState();
      saveState();
      renderAll();
    }
  });

  // Ramses Dock
  const dock = document.getElementById("ramses-dock");
  document.getElementById("ramses-open-btn").addEventListener("click", () => dock.classList.add("is-open"));
  document.getElementById("ramses-min-btn").addEventListener("click", () => dock.classList.remove("is-open"));
  document.getElementById("ramses-send-btn").addEventListener("click", () => {
    const inp = document.getElementById("ramses-input");
    const q = inp.value.trim();
    if (!q) return;
    const d = activeDeal();
    const m = scoreDeal(d);
    state.ramsesMessages.push({ role: "user", text: q });
    state.ramsesMessages.push({
      role: "ramses",
      text: `${d.name} (${STAGES[d.stageIndex]}): DSCR ${m.dscr.toFixed(2)}x, profit ${redactMoney(m.profit)}, floor ${d.targetMarginPct}%. Verify survey and NC 15A NCAC 18E perc before closing.`
    });
    inp.value = "";
    saveState();
    renderAll();
  });

  renderAll();
})();
