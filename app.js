const DEFAULT_SEARCH_SCOPE = {
  regionLabel: "Piedmont Triad (7-County Default, 100-County Ready)",
  acreageMin: 1.0,
  acreageMax: 30.0,
  countiesDefault: [
    "Forsyth",
    "Guilford",
    "Davie",
    "Davidson",
    "Alamance",
    "Randolph",
    "Southern Stokes"
  ],
  excludedMarketsDefault: ["New Hanover County", "Wilmington"]
};

const STAGES = ["Concept", "Underwriting", "Commitment", "Closing"];

const DEALS = [
  {
    id: "doral",
    name: "0 Doral Dr, Tobaccoville",
    county: "Forsyth",
    acres: 6.4,
    zoning: "RS/AG",
    lots: 5,
    lotPrice: 72000,
    hardCost: 24000,
    sellingCostPct: 7.0,
    ltc: 65,
    debtIr: 8.5,
    amortYears: 30,
    holdMonths: 18,
    bid: 140000,
    ask: 189000,
    agOdds: "Moderate",
    rule: "Verify Minor vs. Major subdivision cap, ROW width, and Will-Serve water."
  },
  {
    id: "pine",
    name: "3247 Pine Brook Ln, Greensboro",
    county: "Guilford",
    acres: 8.2,
    zoning: "AG",
    lots: 6,
    lotPrice: 78000,
    hardCost: 28000,
    sellingCostPct: 7.0,
    ltc: 65,
    debtIr: 8.5,
    amortYears: 30,
    holdMonths: 24,
    bid: 185000,
    ask: 270000,
    agOdds: "Low to Moderate",
    rule: "Confirm recorded plat history, watershed rules, and septic repair zones."
  },
  {
    id: "stoney",
    name: "Stoney Creek Church Rd, Burlington",
    county: "Alamance",
    acres: 7.5,
    zoning: "AG",
    lots: 5,
    lotPrice: 70000,
    hardCost: 25000,
    sellingCostPct: 7.0,
    ltc: 65,
    debtIr: 8.5,
    amortYears: 30,
    holdMonths: 24,
    bid: 131000,
    ask: 199900,
    agOdds: "Moderate",
    rule: "Check county ETJ rules, NCDOT driveway sight distance, and soil auger plan."
  }
];

const ROLES = {
  Developer: { summary: "Full Residual Land Model, 3 scenarios, DSCR/debt yield, leverage gate.", showFinancials: true },
  Mason: { summary: "Phase 1-5 plan, road/pipe LF, soil/rock flags (IRR and debt terms hidden).", showFinancials: false },
  Lender: { summary: "Collateral value, LTC sizing, DSCR, debt yield, stress survival.", showFinancials: true },
  LP: { summary: "Capital stack, net profit, promote split, cash-on-cash, catalysts.", showFinancials: true },
  Subcontractor: { summary: "Road/pipe LF, contours, clearing bounds, culverts (financials hidden).", showFinancials: false }
};

const MODES = ["Auto-Optimize", "Manual Sandbox"];
const STORAGE_KEY = "kiger_surveyos_state_v1";

let activeDeal = DEALS[0];
let activeRole = "Developer";
let activeMode = "Auto-Optimize";
let stateByDeal = loadState();
let snapshotsByDeal = {};

const fmt = (n) => "$" + Math.round(n).toLocaleString();

function defaultDealState(deal) {
  return {
    county: deal.county,
    acres: deal.acres,
    lots: deal.lots,
    lotPrice: deal.lotPrice,
    hardCost: deal.hardCost,
    sellingCostPct: deal.sellingCostPct,
    ltc: deal.ltc,
    debtIr: deal.debtIr,
    amortYears: deal.amortYears,
    holdMonths: deal.holdMonths,
    bid: deal.bid,
    excludedText: DEFAULT_SEARCH_SCOPE.excludedMarketsDefault.join(", "),
    agOn: false,
    humanVerified: false,
    stageIndex: 0,
    approvals: {},
    lastSurveyNote: ""
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stateByDeal));
  } catch {
    // Ignore storage quota errors in restricted frames
  }
}

function getDealState(deal) {
  if (!stateByDeal[deal.id]) {
    stateByDeal[deal.id] = defaultDealState(deal);
  }
  return stateByDeal[deal.id];
}

function canEdit() {
  const level = document.getElementById("access-level").value;
  return level === "admin" || level === "editor";
}

function canApproveStage() {
  return document.getElementById("access-level").value === "admin";
}

// BUSI 585 amortization and cumulative interest helper (mirrors CUMIPMT)
function calcDebtMetrics(principal, annualRatePct, amortYears, startPeriod, endPeriod) {
  const r = annualRatePct / 100 / 12;
  const n = amortYears * 12;
  if (principal <= 0 || r <= 0) {
    return { payment: 0, annualDebtService: 0, cumInterest: 0 };
  }
  const payment = (principal * r) / (1 - Math.pow(1 + r, -n));
  let bal = principal;
  let cumInterest = 0;
  for (let period = 1; period <= Math.min(endPeriod, n); period++) {
    const interest = bal * r;
    const principalPaid = Math.max(payment - interest, 0);
    if (period >= startPeriod) cumInterest += interest;
    bal = Math.max(bal - principalPaid, 0);
  }
  return { payment, annualDebtService: payment * 12, cumInterest };
}

function scoreDeal(deal, ds, bid) {
  const effectiveHoldMonths = ds.holdMonths + (ds.agOn ? 6 : 0);
  const holdYears = Math.max(effectiveHoldMonths / 12, 0.5);
  const agSoftCosts = ds.agOn ? 24000 + ds.lots * 1200 : 0;
  const sellFactor = 1 - ds.sellingCostPct / 100;
  const ltcRate = ds.ltc / 100;

  const scenarios = [
    ["Base", ds.lotPrice, ds.hardCost, bid],
    ["Downside", ds.lotPrice * 0.9, ds.hardCost * 1.15, bid],
    ["Seller Ask", ds.lotPrice, ds.hardCost, deal.ask]
  ];

  const rows = scenarios.map(([label, lp, hc, land]) => {
    const sNetRev = lp * ds.lots * sellFactor;
    const sHard = hc * ds.lots;
    const basisBeforeCarry = land + sHard + agSoftCosts;
    const loanAmount = basisBeforeCarry * ltcRate;
    const equityInitial = Math.max(basisBeforeCarry - loanAmount, 1);

    // Proxy unlevered NOI for subdivision comparison until full phase cash-flow schedule is wired
    const annualizedNoi = (sNetRev - sHard - agSoftCosts) / holdYears;
    const debt = calcDebtMetrics(loanAmount, ds.debtIr, ds.amortYears, 1, 12);
    const carryInterest = debt.cumInterest * (effectiveHoldMonths / 12);
    const allIn = basisBeforeCarry + carryInterest;
    const profit = sNetRev - allIn;

    const debtYieldPct = loanAmount > 0 ? (annualizedNoi / loanAmount) * 100 : 0;
    const unlevYieldPct = (annualizedNoi / Math.max(basisBeforeCarry, 1)) * 100;
    const cashOnCashPct = (profit / equityInitial) * 100;
    const dscr = debt.annualDebtService > 0 ? annualizedNoi / debt.annualDebtService : 0;
    const posLeverage = unlevYieldPct > ds.debtIr && dscr >= 1.0;

    return { label, netRev: sNetRev, allIn, profit, debtYieldPct, cashOnCashPct, dscr, posLeverage };
  });

  return { effectiveHoldMonths, rows };
}

function syncInputsFromState(ds) {
  document.getElementById("lot-price").value = ds.lotPrice;
  document.getElementById("hard-cost").value = ds.hardCost;
  document.getElementById("debt-ir").value = ds.debtIr;
  document.getElementById("land-bid").value = ds.bid;
  document.getElementById("county-override").value = ds.county;
  document.getElementById("acres-override").value = ds.acres;
  document.getElementById("lots-override").value = ds.lots;
  document.getElementById("sell-cost-override").value = ds.sellingCostPct;
  document.getElementById("ltc-override").value = ds.ltc;
  document.getElementById("hold-override").value = ds.holdMonths;
  document.getElementById("amort-override").value = ds.amortYears;
  document.getElementById("exclude-override").value = ds.excludedText;
  document.getElementById("ag-rezoning").checked = ds.agOn;
  document.getElementById("human-verify").checked = ds.humanVerified;

  document.getElementById("survey-acres").value = ds.acres;
  document.getElementById("survey-lots").value = ds.lots;
  document.getElementById("survey-months").value = 0;
  document.getElementById("survey-hc-delta").value = 0;
  document.getElementById("survey-note").value = ds.lastSurveyNote || "";
}

function readInputsIntoState(ds) {
  ds.county = document.getElementById("county-override").value.trim() || activeDeal.county;
  ds.acres = Math.max(0.1, Number(document.getElementById("acres-override").value) || activeDeal.acres);
  ds.lots = Math.max(1, Math.round(Number(document.getElementById("lots-override").value) || activeDeal.lots));
  ds.lotPrice = Number(document.getElementById("lot-price").value);
  ds.hardCost = Number(document.getElementById("hard-cost").value);
  ds.debtIr = Number(document.getElementById("debt-ir").value);
  ds.bid = Number(document.getElementById("land-bid").value);
  ds.sellingCostPct = Math.max(0, Number(document.getElementById("sell-cost-override").value) || 0);
  ds.ltc = Math.max(0, Math.min(100, Number(document.getElementById("ltc-override").value) || 0));
  ds.holdMonths = Math.max(1, Math.round(Number(document.getElementById("hold-override").value) || activeDeal.holdMonths));
  ds.amortYears = Math.max(1, Math.round(Number(document.getElementById("amort-override").value) || activeDeal.amortYears));
  ds.excludedText = document.getElementById("exclude-override").value.trim();
  ds.agOn = document.getElementById("ag-rezoning").checked;
  ds.humanVerified = document.getElementById("human-verify").checked;
}

function render() {
  const ds = getDealState(activeDeal);
  const editable = canEdit();
  const approver = canApproveStage();

  ["lot-price", "hard-cost", "debt-ir", "land-bid", "county-override", "acres-override", "lots-override",
   "sell-cost-override", "ltc-override", "hold-override", "amort-override", "exclude-override",
   "ag-rezoning", "human-verify", "reset-btn", "apply-survey-btn", "revert-survey-btn"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.disabled = !editable;
  });

  const stageName = STAGES[ds.stageIndex];
  const approval = ds.approvals[stageName];
  document.getElementById("stage-status").textContent = approval
    ? `Stage: ${stageName} (Approved by ${approval.by})`
    : `Stage: ${stageName} (Pending Admin sign-off)`;
  document.getElementById("approve-stage-btn").disabled = !approver;
  document.getElementById("advance-stage-btn").disabled = !approver || !approval || ds.stageIndex >= STAGES.length - 1;

  document.getElementById("lot-price-val").textContent = fmt(ds.lotPrice);
  document.getElementById("hard-cost-val").textContent = fmt(ds.hardCost);
  document.getElementById("debt-ir-val").textContent = ds.debtIr.toFixed(2) + "%";
  document.getElementById("land-bid-val").textContent = fmt(ds.bid);

  const model = scoreDeal(activeDeal, ds, ds.bid);
  const roleCfg = ROLES[activeRole];
  const tableEl = document.getElementById("pro-forma-rows").closest("table");

  if (!roleCfg.showFinancials) {
    tableEl.style.display = "none";
  } else {
    tableEl.style.display = "";
    document.getElementById("pro-forma-rows").innerHTML = model.rows.map((r) => {
      const levBadge = r.posLeverage ? '<span class="pos">POS</span>' : '<span class="neg">NEG</span>';
      return `<tr>
        <td>${r.label}</td>
        <td>${fmt(r.netRev)}</td>
        <td>${fmt(r.allIn)}</td>
        <td>${fmt(r.profit)}</td>
        <td>${levBadge} ${r.dscr.toFixed(2)}x</td>
      </tr>`;
    }).join("");
  }

  const base = model.rows[0];
  const company = document.getElementById("company-name").value.trim() || "Company Workspace";
  const inTriadDefault = DEFAULT_SEARCH_SCOPE.countiesDefault.some((c) => c.toLowerCase() === ds.county.toLowerCase());
  const snaps = snapshotsByDeal[activeDeal.id] || [];

  document.getElementById("map-stage").innerHTML = `
    <div><strong>${activeDeal.name}</strong> (${ds.county} Co. | ${ds.acres.toFixed(1)} ac | Zoning: ${activeDeal.zoning})</div>
    <div>Workspace: <strong>${company}</strong> | Scope: <strong>${inTriadDefault ? "Triad Default" : "NC Statewide Override"}</strong> | Hold: <strong>${model.effectiveHoldMonths} mo</strong> | Lots: <strong>${ds.lots}</strong></div>
    <div>Mode: <strong>${activeMode}</strong> | Snapshots Saved: <strong>${snaps.length}</strong> | Gate: <strong>${stageName}</strong></div>
    ${roleCfg.showFinancials
      ? `<div>BUSI 585 Base Check: Debt Yield <strong>${base.debtYieldPct.toFixed(1)}%</strong> | CoC <strong>${base.cashOnCashPct.toFixed(1)}%</strong> | DSCR <strong>${base.dscr.toFixed(2)}x</strong></div>`
      : `<div>Financials Redacted for <strong>${activeRole}</strong> View</div>`
    }
    <div>Septic Note: Conceptual Soil Probability Only - Requires Licensed NC Soil Scientist Perc &amp; County EHS Permit</div>
    <div>Map Stamp: Illustrative Concept Only - Not a Survey</div>
  `;

  document.getElementById("hbu-gate").innerHTML = `
    <li>Legally Permissible: ${ds.agOn ? "Rezoning track active (+6 mo carry)" : "Verify UDO, covenants, and county overrides"}</li>
    <li>Physically Possible: Confirm SSURGO drainage, slopes, and buffers</li>
    <li>Financially Feasible: Target 18%+ margin, DSCR &gt;= 1.25x, positive leverage vs. ${ds.debtIr.toFixed(2)}% debt</li>
    <li>Maximally Productive: Compare subdivision vs. estate hold vs. assemblage</li>
  `;

  document.getElementById("role-detail").textContent = roleCfg.summary;
  const exclLabel = ds.excludedText || DEFAULT_SEARCH_SCOPE.excludedMarketsDefault.join(", ");
  document.getElementById("county-rule").textContent = `${activeDeal.rule} Editable exclusions: ${exclLabel}.`;
  saveState();
}

function selectDeal(deal) {
  activeDeal = deal;
  const ds = getDealState(deal);
  syncInputsFromState(ds);
  document.querySelectorAll(".deal").forEach((el) => el.classList.toggle("active", el.dataset.id === deal.id));
  render();
}

document.getElementById("deal-list").innerHTML = DEALS.map((d) =>
  `<div class="deal" data-id="${d.id}"><strong>${d.name}</strong><div class="muted num">${d.acres.toFixed(1)} ac | Ask ${fmt(d.ask)} | ${d.lots} lots</div></div>`
).join("");
document.querySelectorAll(".deal").forEach((el) =>
  el.addEventListener("click", () => selectDeal(DEALS.find((d) => d.id === el.dataset.id)))
);

document.getElementById("role-tabs").innerHTML = Object.keys(ROLES).map((r) => `<button type="button" data-role="${r}">${r}</button>`).join("");
document.querySelectorAll("[data-role]").forEach((btn) =>
  btn.addEventListener("click", () => {
    activeRole = btn.dataset.role;
    document.querySelectorAll("[data-role]").forEach((b) => b.classList.toggle("active", b.dataset.role === activeRole));
    render();
  })
);

document.getElementById("mode-tabs").innerHTML = MODES.map((m) => `<button type="button" data-mode="${m}">${m}</button>`).join("");
document.querySelectorAll("[data-mode]").forEach((btn) =>
  btn.addEventListener("click", () => {
    activeMode = btn.dataset.mode;
    document.querySelectorAll("[data-mode]").forEach((b) => b.classList.toggle("active", b.dataset.mode === activeMode));
    render();
  })
);

["lot-price", "hard-cost", "debt-ir", "land-bid", "county-override", "acres-override", "lots-override",
 "sell-cost-override", "ltc-override", "hold-override", "amort-override", "exclude-override",
 "ag-rezoning", "human-verify"].forEach((id) => {
  document.getElementById(id).addEventListener("input", () => {
    readInputsIntoState(getDealState(activeDeal));
    render();
  });
});

document.getElementById("access-level").addEventListener("change", render);
document.getElementById("company-name").addEventListener("input", render);

document.getElementById("reset-btn").addEventListener("click", () => {
  stateByDeal[activeDeal.id] = defaultDealState(activeDeal);
  syncInputsFromState(stateByDeal[activeDeal.id]);
  render();
});

document.getElementById("apply-survey-btn").addEventListener("click", () => {
  const ds = getDealState(activeDeal);
  snapshotsByDeal[activeDeal.id] = snapshotsByDeal[activeDeal.id] || [];
  snapshotsByDeal[activeDeal.id].push({ ...ds, savedAt: new Date().toISOString() });

  const oldAcres = ds.acres;
  const oldLots = ds.lots;
  ds.acres = Math.max(0.1, Number(document.getElementById("survey-acres").value) || ds.acres);
  ds.lots = Math.max(1, Math.round(Number(document.getElementById("survey-lots").value) || ds.lots));
  ds.holdMonths = Math.max(1, ds.holdMonths + (Number(document.getElementById("survey-months").value) || 0));
  ds.hardCost = Math.max(0, ds.hardCost + (Number(document.getElementById("survey-hc-delta").value) || 0));
  ds.lastSurveyNote = document.getElementById("survey-note").value.trim();

  document.getElementById("survey-diff").textContent =
    `Applied diff: acres ${(ds.acres - oldAcres).toFixed(2)}, lots ${ds.lots - oldLots}, pending broker/PE sign-off.`;
  syncInputsFromState(ds);
  render();
});

document.getElementById("revert-survey-btn").addEventListener("click", () => {
  const snaps = snapshotsByDeal[activeDeal.id] || [];
  if (!snaps.length) return;
  const prev = snaps.pop();
  delete prev.savedAt;
  stateByDeal[activeDeal.id] = prev;
  syncInputsFromState(prev);
  document.getElementById("survey-diff").textContent = "Reverted to prior snapshot.";
  render();
});

document.getElementById("approve-stage-btn").addEventListener("click", () => {
  const ds = getDealState(activeDeal);
  const stageName = STAGES[ds.stageIndex];
  const signer = document.getElementById("signer-email").value.trim() || "admin@kigerorg.com";
  ds.approvals[stageName] = { by: signer, at: new Date().toISOString() };
  render();
});

document.getElementById("advance-stage-btn").addEventListener("click", () => {
  const ds = getDealState(activeDeal);
  const stageName = STAGES[ds.stageIndex];
  if (!ds.approvals[stageName] || ds.stageIndex >= STAGES.length - 1) return;
  ds.stageIndex += 1;
  render();
});

document.querySelector('[data-role="Developer"]').classList.add("active");
document.querySelector('[data-mode="Auto-Optimize"]').classList.add("active");
selectDeal(DEALS[0]);
