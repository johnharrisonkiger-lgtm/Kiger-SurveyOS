const DEFAULT_SEARCH_SCOPE = {
  regionLabel: "Piedmont Triad (7-County Default, 100-County Ready)",
  acreageMin: 1.0,
  acreageMax: 30.0,
  countiesDefault: ["Forsyth", "Guilford", "Davie", "Davidson", "Alamance", "Randolph", "Southern Stokes"],
  excludedMarketsDefault: ["New Hanover County", "Wilmington"]
};

const STAGES = ["Concept", "Underwriting", "Commitment", "Closing"];

const DEFAULT_STAGE_CHECKLISTS = {
  Concept: [
    { text: "Verify parcel acreage, ROW, and deeded access", done: false },
    { text: "Run SSURGO soil & FEMA/NCDEQ desktop screen", done: false },
    { text: "Confirm target margin and DSCR floor", done: false }
  ],
  Underwriting: [
    { text: "Reconcile surveyor lot count & road LF diff", done: false },
    { text: "Validate 6 to 12 month closed lot comps", done: false },
    { text: "Complete human pre-app & covenant verification", done: false }
  ],
  Commitment: [
    { text: "Sign LOI / PSA with feasibility termination clause", done: false },
    { text: "Deliver Lender / LP redacted packet", done: false },
    { text: "Lock earnest money & soil scientist auger date", done: false }
  ],
  Closing: [
    { text: "Confirm final plat, title cure & Will-Serve letter", done: false },
    { text: "Verify closing cash, reserve & wire controls", done: false },
    { text: "Archive baseline snapshot for Phase 1-5 handoff", done: false }
  ]
};

const DEALS = [
  {
    id: "doral", name: "0 Doral Dr, Tobaccoville", county: "Forsyth", calendarYear: 2026, status: "Pipeline",
    acres: 6.4, zoning: "RS/AG", lots: 5, lotPrice: 72000, hardCost: 24000, sellingCostPct: 7.0,
    ltc: 65, debtIr: 8.5, amortYears: 30, holdMonths: 18, bid: 140000, ask: 189000, dom: 42,
    paidLand: 10000, paidHard: 0, paidDebt: 0, paidSoft: 2500,
    paidBank: 0, paidLp: 12500, paidGp: 0, paidSellerCarry: 0,
    gpPct: 12, lpPct: 23, sellerCarry: 0,
    rule: "Verify Minor vs. Major subdivision cap, ROW width, and Will-Serve water."
  },
  {
    id: "pine", name: "3247 Pine Brook Ln, Greensboro", county: "Guilford", calendarYear: 2026, status: "Under Contract",
    acres: 8.2, zoning: "AG", lots: 6, lotPrice: 78000, hardCost: 28000, sellingCostPct: 7.0,
    ltc: 65, debtIr: 8.5, amortYears: 30, holdMonths: 24, bid: 185000, ask: 270000, dom: 68,
    paidLand: 25000, paidHard: 18000, paidDebt: 4000, paidSoft: 6000,
    paidBank: 15000, paidLp: 28000, paidGp: 10000, paidSellerCarry: 0,
    gpPct: 10, lpPct: 25, sellerCarry: 0,
    rule: "Confirm recorded plat history, watershed rules, and septic repair zones."
  },
  {
    id: "stoney", name: "Stoney Creek Church Rd, Burlington", county: "Alamance", calendarYear: 2025, status: "Closed",
    acres: 7.5, zoning: "AG", lots: 5, lotPrice: 70000, hardCost: 25000, sellingCostPct: 7.0,
    ltc: 65, debtIr: 8.5, amortYears: 30, holdMonths: 24, bid: 131000, ask: 199900, dom: 51,
    paidLand: 131000, paidHard: 122000, paidDebt: 19500, paidSoft: 14500,
    paidBank: 185000, paidLp: 72000, paidGp: 30000, paidSellerCarry: 0,
    gpPct: 15, lpPct: 20, sellerCarry: 0,
    rule: "Check county ETJ rules, NCDOT driveway sight distance, and soil auger plan."
  }
];

const ROLES = {
  Developer: { summary: "Full Residual Land Model, 3 scenarios, IRR, DSCR, leverage gate.", showFinancials: true },
  "Field / Construction Manager": { summary: "Phase 1-5 plan, road/pipe LF, soil/rock flags (IRR and debt terms hidden).", showFinancials: false },
  Lender: { summary: "Collateral value, LTC sizing, DSCR, debt yield, stress survival.", showFinancials: true },
  LP: { summary: "Capital stack, net profit, promote split, cash-on-cash, catalysts.", showFinancials: true },
  Subcontractor: { summary: "Road/pipe LF, contours, clearing bounds, culverts (financials hidden).", showFinancials: false }
};

const MODES = ["Auto-Optimize", "Manual Sandbox"];
const STORAGE_KEY = "kiger_land_studio_v5_2_unc";

let activeDeal = DEALS[0];
let activeRole = "Developer";
let activeMode = "Auto-Optimize";
let activeAltitude = "500ft";
let stateByDeal = loadState();
let snapshotsByDeal = {};
let isDrawingRoad = false;
let storageNotice = "localStorage ready";

const fmt = (n) => "$" + Math.round(n).toLocaleString();
const dealLabel = (deal, ds) => (ds && ds.projectName) || deal.name;

function defaultAdminSettings() { return { origFeePct: 1.0, closeCostPct: 1.5, reserveMonths: 3, minDscr: 1.25 }; }
function defaultGuardrails(deal) {
  return { rowWidthFt: 50, maxGradePct: 12, minLotAcres: Math.max(0.5, Number((deal.acres / Math.max(deal.lots, 1)).toFixed(2))), setbackFt: 30, repairMult: 2.0, marginFloorPct: 18 };
}

function defaultDealState(deal) {
  return {
    projectName: deal.name,
    county: deal.county, acres: deal.acres, lots: deal.lots, lotPrice: deal.lotPrice, hardCost: deal.hardCost,
    sellingCostPct: deal.sellingCostPct, ltc: deal.ltc, debtIr: deal.debtIr, amortYears: deal.amortYears,
    holdMonths: deal.holdMonths, bid: deal.bid,
    excludedText: DEFAULT_SEARCH_SCOPE.excludedMarketsDefault.join(", "),
    agOn: false, humanVerified: false, stageIndex: 0, approvals: {}, lastSurveyNote: "",
    accessType: "NCDOT Paved Frontage", dom: deal.dom, sellerNote: "", ddDate: "", percStatus: "Pending", emAmount: 10000,
    comps: [], comments: [], auditLog: [], checklists: JSON.parse(JSON.stringify(DEFAULT_STAGE_CHECKLISTS)),
    adminSettings: defaultAdminSettings(), guardrails: defaultGuardrails(deal),
    quotes: { land: null, hard: null, debt: null, soft: null },
    lockQuotesInBase: false, baselineProfit: null, unlockHistorical: false,
    autoLayout: null, manualRoadPoints: []
  };
}

function loadState() { try { const raw = localStorage.getItem(STORAGE_KEY); return raw ? JSON.parse(raw) : {}; } catch { return {}; } }
function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stateByDeal));
    storageNotice = "Saved locally";
  } catch {
    storageNotice = "Storage quota reached - export JSON backup";
  }
}

function getDealState(deal) {
  if (!stateByDeal[deal.id]) stateByDeal[deal.id] = defaultDealState(deal);
  const ds = stateByDeal[deal.id];
  if (!ds.projectName) ds.projectName = deal.name;
  if (!ds.adminSettings) ds.adminSettings = defaultAdminSettings();
  if (!ds.guardrails) ds.guardrails = defaultGuardrails(deal);
  if (!ds.quotes) ds.quotes = { land: null, hard: null, debt: null, soft: null };
  if (!ds.checklists) ds.checklists = JSON.parse(JSON.stringify(DEFAULT_STAGE_CHECKLISTS));
  if (!Array.isArray(ds.comments)) ds.comments = [];
  if (!Array.isArray(ds.auditLog)) ds.auditLog = [];
  if (!Array.isArray(ds.manualRoadPoints)) ds.manualRoadPoints = [];
  if (!ds.autoLayout) ds.autoLayout = computeAutoLayout(ds);
  return ds;
}

function logAudit(ds, action) {
  const actor = document.getElementById("signer-email").value.trim() || document.getElementById("access-level").value;
  ds.auditLog.unshift(`${new Date().toLocaleTimeString()} | ${actor}: ${action}`);
  ds.auditLog = ds.auditLog.slice(0, 25);
}

function isHistoricalRecord(deal, ds) {
  const yrView = document.getElementById("ledger-year-select").value;
  return (deal.calendarYear < 2026 || deal.status === "Closed" || yrView === "2025") && !ds.unlockHistorical;
}

function canEdit(deal, ds) {
  const l = document.getElementById("access-level").value;
  return (l === "admin" || l === "editor") && !isHistoricalRecord(deal, ds);
}
function isAdmin() { return document.getElementById("access-level").value === "admin"; }

function calcDebtMetrics(principal, annualRatePct, amortYears, startPeriod, endPeriod) {
  const r = annualRatePct / 100 / 12, n = amortYears * 12;
  if (principal <= 0 || r <= 0) return { payment: 0, annualDebtService: 0, cumInterest: 0 };
  const payment = (principal * r) / (1 - Math.pow(1 + r, -n));
  let bal = principal, cumInterest = 0;
  for (let p = 1; p <= Math.min(endPeriod, n); p++) {
    const interest = bal * r;
    if (p >= startPeriod) cumInterest += interest;
    bal = Math.max(bal - Math.max(payment - interest, 0), 0);
  }
  return { payment, annualDebtService: payment * 12, cumInterest };
}

function computeIrrMonthly(cashFlows) {
  let low = -0.5, high = 2.0, mid = 0;
  for (let i = 0; i < 60; i++) {
    mid = (low + high) / 2;
    const npv = cashFlows.reduce((acc, cf, t) => acc + cf / Math.pow(1 + mid, t), 0);
    if (npv > 0) low = mid; else high = mid;
  }
  return (Math.pow(1 + mid, 12) - 1) * 100;
}

function computeAutoLayout(ds) {
  const g = ds.guardrails;
  const netAcres = Math.max(0.2, ds.acres * (1 - Math.min(0.32, Math.max(0.12, g.rowWidthFt / 220))));
  const lots = Math.max(1, Math.min(Math.max(ds.lots, 1), Math.max(1, Math.floor(netAcres / Math.max(0.2, g.minLotAcres)))));
  return { lots, roadLf: Math.round(180 + lots * (115 + g.rowWidthFt * 1.4)), netAcres };
}

function computeManualMetrics(ds) {
  const auto = ds.autoLayout || computeAutoLayout(ds);
  const pts = ds.manualRoadPoints || [];
  let drawnLf = 0;
  for (let i = 1; i < pts.length; i++) drawnLf += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y) * 2.2;
  const roadLf = pts.length >= 2 ? Math.round(drawnLf) : auto.roadLf;
  const hardCostTotal = Math.max(0, ds.hardCost * ds.lots + (roadLf - auto.roadLf) * 42);
  const netRev = ds.lotPrice * ds.lots * (1 - ds.sellingCostPct / 100);
  const profit = netRev - ds.bid - hardCostTotal;
  return { lots: ds.lots, roadLf, hardCostTotal, profit, roiPct: (profit / Math.max(ds.bid + hardCostTotal, 1)) * 100 };
}

function scoreDeal(deal, ds, bid) {
  const adm = ds.adminSettings;
  const effectiveHoldMonths = ds.holdMonths + (ds.agOn ? 6 : 0);
  const holdYears = Math.max(effectiveHoldMonths / 12, 0.5);
  const agSoftCosts = ds.agOn ? 24000 + ds.lots * 1200 : 0;
  const sellFactor = 1 - ds.sellingCostPct / 100;
  const ltcRate = ds.ltc / 100;

  const baseHard = ds.lockQuotesInBase && ds.quotes.hard !== null ? ds.quotes.hard : ds.hardCost * ds.lots;
  const baseLand = ds.lockQuotesInBase && ds.quotes.land !== null ? ds.quotes.land : bid;

  const scenarios = [
    ["Base", ds.lotPrice, baseHard / Math.max(ds.lots, 1), baseLand],
    ["Downside", ds.lotPrice * 0.9, (baseHard / Math.max(ds.lots, 1)) * 1.15, baseLand],
    ["Seller Ask", ds.lotPrice, ds.hardCost, deal.ask]
  ];

  const rows = scenarios.map(([label, lp, hcPerLot, land]) => {
    const sNetRev = lp * ds.lots * sellFactor;
    const sHard = hcPerLot * ds.lots;
    const closingCosts = label === "Base" && ds.lockQuotesInBase && ds.quotes.soft !== null
      ? ds.quotes.soft : (land + sNetRev) * (adm.closeCostPct / 100);
    const basisBeforeCarry = land + sHard + agSoftCosts + closingCosts;
    const loanAmount = basisBeforeCarry * ltcRate;
    const origFee = loanAmount * (adm.origFeePct / 100);
    const debt = calcDebtMetrics(loanAmount, ds.debtIr, ds.amortYears, 1, 12);
    const reserveCost = debt.payment * adm.reserveMonths;
    const carryInterest = label === "Base" && ds.lockQuotesInBase && ds.quotes.debt !== null
      ? ds.quotes.debt : debt.cumInterest * (effectiveHoldMonths / 12);
    const allIn = basisBeforeCarry + carryInterest + origFee + reserveCost;
    const profit = sNetRev - allIn;

    const equityInitial = Math.max(basisBeforeCarry + origFee + reserveCost - loanAmount, 1);
    const annualizedNoi = (sNetRev - sHard - agSoftCosts - closingCosts) / holdYears;
    const debtYieldPct = loanAmount > 0 ? (annualizedNoi / loanAmount) * 100 : 0;
    const unlevYieldPct = (annualizedNoi / Math.max(basisBeforeCarry, 1)) * 100;
    const dscr = debt.annualDebtService > 0 ? annualizedNoi / debt.annualDebtService : 0;
    const posLeverage = unlevYieldPct > ds.debtIr && dscr >= adm.minDscr;

    const unlevFlows = Array(effectiveHoldMonths + 1).fill(0); unlevFlows[0] = -basisBeforeCarry;
    const levFlows = Array(effectiveHoldMonths + 1).fill(0); levFlows[0] = -equityInitial;
    const startClose = Math.max(1, Math.floor(effectiveHoldMonths * 0.55));
    const span = Math.max(1, effectiveHoldMonths - startClose + 1);
    const perLotRev = sNetRev / Math.max(ds.lots, 1);
    for (let l = 0; l < ds.lots; l++) {
      const m = Math.min(effectiveHoldMonths, startClose + Math.floor((l * span) / Math.max(ds.lots, 1)));
      unlevFlows[m] += perLotRev;
      levFlows[m] += perLotRev - debt.payment * (effectiveHoldMonths / Math.max(ds.lots, 1));
    }
    return { label, netRev: sNetRev, allIn, profit, debtYieldPct, dscr, posLeverage, unlevIrr: computeIrrMonthly(unlevFlows), levIrr: computeIrrMonthly(levFlows) };
  });
  return { effectiveHoldMonths, rows };
}

function solveMaxBid(deal, ds) {
  const netRev = ds.lotPrice * ds.lots * (1 - ds.sellingCostPct / 100);
  const hard = ds.lockQuotesInBase && ds.quotes.hard !== null ? ds.quotes.hard : ds.hardCost * ds.lots;
  const softAg = ds.agOn ? 24000 + ds.lots * 1200 : 0;
  const carryFactor = 1 + (ds.debtIr / 100) * (ds.holdMonths / 12) * (ds.ltc / 100);
  return Math.max(25000, Math.round(((netRev * (1 - ds.guardrails.marginFloorPct / 100)) / carryFactor - hard - softAg) / 5000) * 5000);
}

function buildStageDoc(deal, ds) {
  const stageName = STAGES[ds.stageIndex];
  const base = scoreDeal(deal, ds, ds.bid).rows[0];
  const docType = stageName === "Concept" ? "LETTER OF INTENT (DRAFT)"
    : stageName === "Underwriting" ? "PSA & LENDER TERM REQUEST (DRAFT)"
    : stageName === "Commitment" ? "CLOSING & ESCROW MEMO (DRAFT)" : "FINAL PLAT & HANDOFF PACKET (DRAFT)";
  return [
    `${docType} | ${document.getElementById("company-name").value.trim() || "The Kiger Organization"}`,
    `Parcel: ${dealLabel(deal, ds)} (${ds.county} Co., ${ds.acres.toFixed(1)} ac, ${ds.lots} lots, CY ${deal.calendarYear})`,
    `Stage: ${stageName} | Sign-Off: ${ds.approvals[stageName]?.by || "Pending Admin Sign-Off"} | Access: ${ds.accessType}`,
    `Proposed Land Bid: ${fmt(ds.bid)} | Earnest Money: ${fmt(ds.emAmount)} | DD Date: ${ds.ddDate || "TBD"}`,
    `Base Net Rev: ${fmt(base.netRev)} | All-In: ${fmt(base.allIn)} | Profit: ${fmt(base.profit)} | DSCR: ${base.dscr.toFixed(2)}x`,
    `Conditions: Subject to boundary survey, NC 15A NCAC 18E soil/EHS clearance, and ${ds.guardrails.marginFloorPct}% margin floor.`,
    "Stamp: Illustrative Concept Only - Not a Survey",
    "Soil Stamp: Conceptual Soil Probability Only - Requires Licensed NC Soil Scientist Perc & County EHS Permit"
  ].join("\n");
}

function drawSiteCanvas(ds, roleCfg) {
  const canvas = document.getElementById("site-canvas");
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (activeAltitude === "45000ft") {
    ctx.fillStyle = "#f7fafc"; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#13294b"; ctx.font = "600 13px Inter, sans-serif";
    ctx.fillText("45,000 ft Triad Overview (7-County Default, 100-County Ready)", 18, 28);
    DEFAULT_SEARCH_SCOPE.countiesDefault.forEach((c, idx) => {
      const x = 40 + (idx % 4) * 175, y = 70 + Math.floor(idx / 4) * 115;
      const active = c.toLowerCase() === ds.county.toLowerCase();
      ctx.fillStyle = active ? "#4b9cd3" : "#ffffff"; ctx.strokeStyle = "#13294b";
      ctx.fillRect(x, y, 150, 74); ctx.strokeRect(x, y, 150, 74);
      ctx.fillStyle = "#13294b"; ctx.font = "600 12px Inter, sans-serif"; ctx.fillText(c, x + 12, y + 28);
      ctx.font = "11px Inter, sans-serif"; ctx.fillText(active ? "Active Scope" : "1.0-30.0 ac Default", x + 12, y + 50);
    });
    return;
  }

  const px = 42, py = 36, pw = canvas.width - 84, ph = canvas.height - 72;
  ctx.fillStyle = activeAltitude === "5000ft" ? "#e6eff6" : "#f7fafc"; ctx.strokeStyle = "#13294b"; ctx.lineWidth = 2;
  ctx.fillRect(px, py, pw, ph); ctx.strokeRect(px, py, pw, ph);
  ctx.fillStyle = "#13294b"; ctx.fillRect(px, py + ph - 20, pw, 20);
  ctx.fillStyle = "#ffffff"; ctx.font = "11px Inter, sans-serif";
  ctx.fillText(`Frontage: ${ds.accessType} | ROW: ${ds.guardrails.rowWidthFt} ft`, px + 10, py + ph - 6);

  const auto = ds.autoLayout || computeAutoLayout(ds);
  const cols = Math.max(1, Math.min(ds.lots, 6)), lotW = (pw - 24) / cols;
  for (let i = 0; i < cols; i++) {
    const lx = px + 12 + i * lotW, ly = py + 16, lh = ph - 54;
    ctx.strokeStyle = "#4b9cd3"; ctx.strokeRect(lx, ly, lotW - 6, lh);
    ctx.fillStyle = "rgba(180, 83, 9, 0.18)"; ctx.fillRect(lx + 8, ly + 12, lotW - 22, 34);
    ctx.fillStyle = "rgba(19, 41, 75, 0.14)"; ctx.fillRect(lx + 8, ly + 52, lotW - 22, 26);
    ctx.fillStyle = "#111827"; ctx.font = "10px Inter, sans-serif"; ctx.fillText(`Lot ${i + 1}`, lx + 10, ly + 106);
  }

  const pts = ds.manualRoadPoints || [];
  if (pts.length > 0) {
    ctx.strokeStyle = "#b91c1c"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
  }
  ctx.fillStyle = "#13294b"; ctx.font = "600 11px Inter, sans-serif";
  ctx.fillText(`Mode: ${activeMode} | Auto Lots: ${auto.lots} | Auto Road: ${auto.roadLf} LF` + (roleCfg.showFinancials ? "" : " | Financials Redacted"), px + 8, 22);
}

function renderCompanyLedger(roleCfg) {
  const yr = document.getElementById("ledger-year-select").value;
  const deals = DEALS.filter((d) => yr === "ALL" || String(d.calendarYear) === yr);
  const kpiEl = document.getElementById("company-kpi-summary");
  const fundRows = document.getElementById("funding-stack-rows");
  const costRows = document.getElementById("cost-bucket-rows");

  if (!roleCfg.showFinancials) {
    kpiEl.textContent = "Company P&L and capital stack are redacted for this role.";
    fundRows.innerHTML = `<tr><td>All Sources</td><td>REDACTED</td><td>REDACTED</td><td>REDACTED</td><td>-</td></tr>`;
    costRows.innerHTML = `<tr><td>All Buckets</td><td>REDACTED</td><td>REDACTED</td><td>REDACTED</td><td>Scope Only</td></tr>`;
    return;
  }

  let totalRev = 0, totalProfit = 0, bankDebt = 0, lpEq = 0, gpEq = 0, sellerCarry = 0;
  let paidBank = 0, paidLp = 0, paidGp = 0, paidCarry = 0;
  let cLand = 0, pLand = 0, cHard = 0, pHard = 0, cDebt = 0, pDebt = 0, cSoft = 0, pSoft = 0;

  deals.forEach((d) => {
    const ds = getDealState(d);
    const base = scoreDeal(d, ds, ds.bid).rows[0];
    totalRev += base.netRev;
    totalProfit += base.profit;

    const basis = Math.max(base.allIn, 1);
    const debtAmt = basis * (ds.ltc / 100);
    const eqTotal = Math.max(basis - debtAmt, 0);
    const gpShare = d.gpPct / Math.max(d.gpPct + d.lpPct, 1);
    bankDebt += debtAmt;
    gpEq += eqTotal * gpShare;
    lpEq += eqTotal * (1 - gpShare);
    sellerCarry += d.sellerCarry || 0;

    paidBank += Math.min(debtAmt, d.paidBank || 0);
    paidLp += Math.min(eqTotal * (1 - gpShare), d.paidLp || 0);
    paidGp += Math.min(eqTotal * gpShare, d.paidGp || 0);
    paidCarry += Math.min(d.sellerCarry || 0, d.paidSellerCarry || 0);

    const estHard = ds.hardCost * ds.lots;
    const estDebt = Math.max(base.allIn - base.netRev + base.profit - ds.bid - estHard, 0);
    const estSoft = (ds.bid + base.netRev) * (ds.adminSettings.closeCostPct / 100);

    cLand += ds.quotes.land ?? ds.bid; pLand += d.paidLand || 0;
    cHard += ds.quotes.hard ?? estHard; pHard += d.paidHard || 0;
    cDebt += ds.quotes.debt ?? estDebt; pDebt += d.paidDebt || 0;
    cSoft += ds.quotes.soft ?? estSoft; pSoft += d.paidSoft || 0;
  });

  const capSum = Math.max(bankDebt + lpEq + gpEq + sellerCarry, 1);
  const totalOwed = Math.max(0, (cLand + cHard + cDebt + cSoft) - (pLand + pHard + pDebt + pSoft));
  kpiEl.textContent = `Scope: CY ${yr} (${deals.length} deals) | Net Rev: ${fmt(totalRev)} | Net Profit: ${fmt(totalProfit)} | Paid: ${fmt(pLand + pHard + pDebt + pSoft)} | Owed: ${fmt(totalOwed)}`;

  fundRows.innerHTML = [
    ["Bank / LTC Debt", bankDebt, paidBank],
    ["LP Equity", lpEq, paidLp],
    ["GP Co-Invest", gpEq, paidGp],
    ["Seller Carry", sellerCarry, paidCarry]
  ].map(([label, com, funded]) =>
    `<tr><td>${label}</td><td>${fmt(com)}</td><td>${fmt(funded)}</td><td>${fmt(Math.max(0, com - funded))}</td><td>${((com / capSum) * 100).toFixed(0)}%</td></tr>`
  ).join("");

  costRows.innerHTML = [
    ["Land / Sellers", cLand, pLand],
    ["Civil & Grading", cHard, pHard],
    ["Lenders / Carry", cDebt, pDebt],
    ["Closing / Soft", cSoft, pSoft]
  ].map(([label, com, paid]) => {
    const owed = Math.max(0, com - paid);
    return `<tr><td>${label}</td><td>${fmt(com)}</td><td>${fmt(paid)}</td><td>${fmt(owed)}</td><td>${owed > 0 ? "Open" : "Settled"}</td></tr>`;
  }).join("");
}

function syncInputsFromState(ds) {
  const map = {
    "rename-project-input": ds.projectName || activeDeal.name,
    "lot-price": ds.lotPrice, "hard-cost": ds.hardCost, "debt-ir": ds.debtIr, "land-bid": ds.bid,
    "county-override": ds.county, "acres-override": ds.acres, "lots-override": ds.lots,
    "sell-cost-override": ds.sellingCostPct, "ltc-override": ds.ltc, "hold-override": ds.holdMonths,
    "amort-override": ds.amortYears, "exclude-override": ds.excludedText, "access-type": ds.accessType,
    "dom-days": ds.dom, "seller-note": ds.sellerNote, "dd-date": ds.ddDate, "perc-status": ds.percStatus,
    "em-amount": ds.emAmount, "guard-row": ds.guardrails.rowWidthFt, "guard-grade": ds.guardrails.maxGradePct,
    "guard-min-lot": ds.guardrails.minLotAcres, "guard-setback": ds.guardrails.setbackFt,
    "guard-repair-mult": ds.guardrails.repairMult, "guard-margin-floor": ds.guardrails.marginFloorPct,
    "admin-orig-fee": ds.adminSettings.origFeePct, "admin-close-cost": ds.adminSettings.closeCostPct,
    "admin-reserve-mo": ds.adminSettings.reserveMonths, "admin-min-dscr": ds.adminSettings.minDscr,
    "quote-land": ds.quotes.land ?? "", "quote-hard": ds.quotes.hard ?? "",
    "quote-debt": ds.quotes.debt ?? "", "quote-soft": ds.quotes.soft ?? ""
  };
  Object.entries(map).forEach(([id, val]) => { document.getElementById(id).value = val; });
  document.getElementById("ag-rezoning").checked = ds.agOn;
  document.getElementById("human-verify").checked = ds.humanVerified;
  document.getElementById("lock-quotes-toggle").checked = Boolean(ds.lockQuotesInBase);
  document.getElementById("unlock-historical").checked = Boolean(ds.unlockHistorical);
  document.getElementById("survey-acres").value = ds.acres;
  document.getElementById("survey-lots").value = ds.lots;
  document.getElementById("survey-months").value = 0;
  document.getElementById("survey-hc-delta").value = 0;
  document.getElementById("survey-note").value = ds.lastSurveyNote || "";
  document.getElementById("comp-list").innerHTML = (ds.comps || []).map((c) => `<li>${c.note} - ${fmt(c.price)}</li>`).join("");
}

const numOrNull = (id) => { const v = document.getElementById(id).value.trim(); return v === "" ? null : Number(v); };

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
  ds.unlockHistorical = document.getElementById("unlock-historical").checked;
  const prevLock = ds.lockQuotesInBase;
  ds.lockQuotesInBase = document.getElementById("lock-quotes-toggle").checked;
  if (prevLock !== ds.lockQuotesInBase) {
    logAudit(ds, `${ds.lockQuotesInBase ? "Locked" : "Unlocked"} quotes in Base math`);
  }
  ds.accessType = document.getElementById("access-type").value;
  ds.dom = Math.max(0, Number(document.getElementById("dom-days").value) || 0);
  ds.sellerNote = document.getElementById("seller-note").value.trim();
  ds.ddDate = document.getElementById("dd-date").value;
  ds.percStatus = document.getElementById("perc-status").value.trim();
  ds.emAmount = Math.max(0, Number(document.getElementById("em-amount").value) || 0);
  ds.guardrails = {
    rowWidthFt: Math.max(20, Number(document.getElementById("guard-row").value) || 50),
    maxGradePct: Math.max(1, Number(document.getElementById("guard-grade").value) || 12),
    minLotAcres: Math.max(0.2, Number(document.getElementById("guard-min-lot").value) || 1.0),
    setbackFt: Math.max(5, Number(document.getElementById("guard-setback").value) || 30),
    repairMult: Math.max(1, Number(document.getElementById("guard-repair-mult").value) || 2.0),
    marginFloorPct: Math.max(1, Number(document.getElementById("guard-margin-floor").value) || 18)
  };
  ds.adminSettings = {
    origFeePct: Math.max(0, Number(document.getElementById("admin-orig-fee").value) || 0),
    closeCostPct: Math.max(0, Number(document.getElementById("admin-close-cost").value) || 0),
    reserveMonths: Math.max(0, Math.round(Number(document.getElementById("admin-reserve-mo").value) || 0)),
    minDscr: Math.max(0.5, Number(document.getElementById("admin-min-dscr").value) || 1.25)
  };
  ds.quotes = { land: numOrNull("quote-land"), hard: numOrNull("quote-hard"), debt: numOrNull("quote-debt"), soft: numOrNull("quote-soft") };
  ds.autoLayout = computeAutoLayout(ds);
}

function renderDealList() {
  document.getElementById("deal-list").innerHTML = DEALS.map((d) => {
    const dState = getDealState(d);
    return `<div class="deal ${d.id === activeDeal.id ? "active" : ""}" data-id="${d.id}"><strong>${dealLabel(d, dState)}</strong><div class="muted num">CY ${d.calendarYear} | ${d.status} | ${d.acres.toFixed(1)} ac</div></div>`;
  }).join("");
  document.querySelectorAll(".deal").forEach((el) => el.addEventListener("click", () => selectDeal(DEALS.find((d) => d.id === el.dataset.id))));
}

function render() {
  const ds = getDealState(activeDeal);
  const editable = canEdit(activeDeal, ds), admin = isAdmin();
  const lockedHistory = isHistoricalRecord(activeDeal, ds);

  renderDealList();

  ["rename-project-input", "rename-project-btn", "lot-price", "hard-cost", "debt-ir", "land-bid",
   "county-override", "acres-override", "lots-override", "sell-cost-override", "ltc-override", "hold-override",
   "amort-override", "exclude-override", "ag-rezoning", "human-verify", "lock-quotes-toggle", "reset-btn",
   "solve-bid-btn", "re-solve-quote-btn", "apply-survey-btn", "revert-survey-btn", "access-type", "dom-days",
   "seller-note", "dd-date", "perc-status", "em-amount", "add-comp-btn", "guard-row", "guard-grade",
   "guard-min-lot", "guard-setback", "guard-repair-mult", "guard-margin-floor", "auto-optimize-btn",
   "snap-auto-btn", "clear-roads-btn", "new-check-input", "add-check-btn", "quote-land", "quote-hard",
   "quote-debt", "quote-soft"].forEach((id) => {
    const el = document.getElementById(id); if (el) el.disabled = !editable;
  });
  ["admin-orig-fee", "admin-close-cost", "admin-reserve-mo", "admin-min-dscr", "approve-stage-btn", "advance-stage-btn"].forEach((id) => {
    const el = document.getElementById(id); if (el) el.disabled = !admin || lockedHistory;
  });
  document.getElementById("unlock-historical").disabled = !admin;

  const stageName = STAGES[ds.stageIndex], approval = ds.approvals[stageName];
  document.getElementById("stage-status").textContent = approval ? `Stage: ${stageName} (Approved by ${approval.by})` : `Stage: ${stageName} (Pending Admin sign-off)`;
  document.getElementById("advance-stage-btn").disabled = !admin || lockedHistory || !approval || ds.stageIndex >= STAGES.length - 1;

  document.getElementById("lot-price-val").textContent = fmt(ds.lotPrice);
  document.getElementById("hard-cost-val").textContent = fmt(ds.hardCost);
  document.getElementById("debt-ir-val").textContent = ds.debtIr.toFixed(2) + "%";
  document.getElementById("land-bid-val").textContent = fmt(ds.bid);

  const model = scoreDeal(activeDeal, ds, ds.bid);
  const roleCfg = ROLES[activeRole];
  const tableEl = document.getElementById("pro-forma-rows").closest("table");
  const base = model.rows[0];
  const reSolveBtn = document.getElementById("re-solve-quote-btn");

  if (!roleCfg.showFinancials) {
    tableEl.style.display = "none";
    document.getElementById("irr-summary").textContent = "IRR hidden for role.";
    document.getElementById("profit-tracker-rows").innerHTML = `<tr><td>Profit</td><td>REDACTED</td><td>REDACTED</td><td>REDACTED</td><td>REDACTED</td></tr>`;
    document.getElementById("profit-issue-flag").textContent = "Profitability and quote variances are redacted for this role.";
    reSolveBtn.style.display = "none";
  } else {
    tableEl.style.display = "";
    reSolveBtn.style.display = "";
    document.getElementById("pro-forma-rows").innerHTML = model.rows.map((r) =>
      `<tr><td>${r.label}</td><td>${fmt(r.netRev)}</td><td>${fmt(r.allIn)}</td><td>${fmt(r.profit)}</td><td>${r.posLeverage ? '<span class="pos">POS</span>' : '<span class="neg">NEG</span>'} ${r.dscr.toFixed(2)}x</td></tr>`
    ).join("");
    document.getElementById("irr-summary").textContent = `Base Unlev IRR: ${base.unlevIrr.toFixed(1)}% | Levered IRR: ${base.levIrr.toFixed(1)}% | Debt Yield: ${base.debtYieldPct.toFixed(1)}%`;

    const estHard = ds.hardCost * ds.lots;
    const estDebt = Math.max(base.allIn - base.netRev + base.profit - ds.bid - estHard, 0);
    const estSoft = (ds.bid + base.netRev) * (ds.adminSettings.closeCostPct / 100);
    const qLand = ds.quotes.land ?? ds.bid, qHard = ds.quotes.hard ?? estHard, qDebt = ds.quotes.debt ?? estDebt, qSoft = ds.quotes.soft ?? estSoft;
    if (ds.baselineProfit === null) ds.baselineProfit = base.profit;
    const quoteProfit = base.netRev - (qLand + qHard + qDebt + qSoft);
    const currentProfit = ds.lockQuotesInBase ? quoteProfit : base.profit;
    const drift = currentProfit - ds.baselineProfit;

    document.getElementById("profit-tracker-rows").innerHTML = `
      <tr><td>Net Profit</td><td>${fmt(ds.baselineProfit)}</td><td>${fmt(currentProfit)}</td><td>${fmt(quoteProfit)}</td><td class="${drift >= 0 ? "pos" : "neg"}">${fmt(drift)}</td></tr>
      <tr><td>Hard Cost</td><td>${fmt(estHard)}</td><td>${fmt(qHard)}</td><td>${fmt(qHard)}</td><td class="${qHard <= estHard ? "pos" : "neg"}">${fmt(estHard - qHard)}</td></tr>
      <tr><td>Land Bid</td><td>${fmt(ds.bid)}</td><td>${fmt(qLand)}</td><td>${fmt(qLand)}</td><td class="${qLand <= ds.bid ? "pos" : "neg"}">${fmt(ds.bid - qLand)}</td></tr>
    `;
    const issues = [];
    if (qHard > estHard * 1.1) issues.push("Hard cost quote >10% over model");
    if ((currentProfit / Math.max(base.netRev, 1)) * 100 < ds.guardrails.marginFloorPct) issues.push("Margin below floor");
    if (base.dscr < ds.adminSettings.minDscr) issues.push("DSCR below floor");
    if (!base.posLeverage) issues.push("Negative leverage");
    const flagEl = document.getElementById("profit-issue-flag");
    flagEl.textContent = issues.length ? `Issue Flags: ${issues.join(" | ")}` : "Status: ON TRACK vs. company guardrails.";
    flagEl.className = issues.length ? "neg" : "pos";
  }

  const auto = ds.autoLayout, man = computeManualMetrics(ds);
  const autoHard = ds.hardCost * auto.lots;
  const autoProfit = ds.lotPrice * auto.lots * (1 - ds.sellingCostPct / 100) - ds.bid - autoHard;
  const autoRoi = (autoProfit / Math.max(ds.bid + autoHard, 1)) * 100;
  document.getElementById("layout-compare-rows").innerHTML = !roleCfg.showFinancials
    ? `<tr><td>Auto-Optimize</td><td>${auto.lots}</td><td>${auto.roadLf}</td><td>REDACTED</td><td>REDACTED</td><td>REDACTED</td></tr>
       <tr><td>Manual Sandbox</td><td>${man.lots}</td><td>${man.roadLf}</td><td>REDACTED</td><td>REDACTED</td><td>REDACTED</td></tr>`
    : `<tr><td>Auto-Optimize</td><td>${auto.lots}</td><td>${auto.roadLf}</td><td>${fmt(autoHard)}</td><td>${fmt(autoProfit)}</td><td>${autoRoi.toFixed(1)}%</td></tr>
       <tr><td>Manual Sandbox</td><td>${man.lots}</td><td>${man.roadLf}</td><td>${fmt(man.hardCostTotal)}</td><td>${fmt(man.profit)}</td><td>${man.roiPct.toFixed(1)}%</td></tr>`;

  renderCompanyLedger(roleCfg);

  const company = document.getElementById("company-name").value.trim() || "Company Workspace";
  const inTriad = DEFAULT_SEARCH_SCOPE.countiesDefault.some((c) => c.toLowerCase() === ds.county.toLowerCase());
  const snaps = snapshotsByDeal[activeDeal.id] || [];
  document.getElementById("map-header").innerHTML = `<strong>${dealLabel(activeDeal, ds)}</strong> (${ds.county} Co. | CY ${activeDeal.calendarYear} | ${activeDeal.status}${lockedHistory ? " [LOCKED]" : ""} | ${company} | ${inTriad ? "Triad Default" : "NC Statewide"})`;
  document.getElementById("map-stamps").innerHTML =
    `<span>Illustrative Concept Only - Not a Survey</span>
     <span>Conceptual Soil Probability Only - Requires Licensed NC Soil Scientist Perc &amp; County EHS Permit</span>
     <span>Snapshots: ${snaps.length} | Gate: ${stageName}</span>`;
  document.getElementById("guardrail-audit").textContent =
    `Net Usable: ${auto.netAcres.toFixed(2)} ac | Setback: ${ds.guardrails.setbackFt} ft | Margin vs. Floor (${ds.guardrails.marginFloorPct}%): ${((base.profit / Math.max(base.netRev, 1)) * 100).toFixed(1)}%`;

  drawSiteCanvas(ds, roleCfg);

  const items = ds.checklists[stageName] || [];
  document.getElementById("phase-checklist").innerHTML = items.map((it, idx) =>
    `<label class="check-row"><input type="checkbox" data-check-idx="${idx}" ${it.done ? "checked" : ""} />${it.text}</label>`
  ).join("");
  document.querySelectorAll("[data-check-idx]").forEach((cb) => {
    cb.disabled = !editable;
    cb.addEventListener("change", () => { items[Number(cb.dataset.checkIdx)].done = cb.checked; logAudit(ds, `Checklist toggled in ${stageName}`); render(); });
  });

  document.getElementById("comment-list").innerHTML = ds.comments.map((c) => `<li><strong>${c.author}:</strong> ${c.text}</li>`).join("");
  document.getElementById("audit-list").innerHTML = ds.auditLog.map((a) => `<li>${a}</li>`).join("");
  document.getElementById("hbu-gate").innerHTML = `
    <li>Legally Permissible: ${ds.agOn ? "Rezoning track active (+6 mo carry)" : "Verify UDO, covenants, and county overrides"}</li>
    <li>Physically Possible: ${ds.accessType} | Perc: ${ds.percStatus || "Pending"}</li>
    <li>Financially Feasible: Target ${ds.guardrails.marginFloorPct}%+ margin, DSCR &gt;= ${ds.adminSettings.minDscr.toFixed(2)}x</li>
    <li>Maximally Productive: Compare subdivision vs. estate hold vs. assemblage</li>
  `;
  document.getElementById("role-detail").textContent = roleCfg.summary;
  document.getElementById("county-rule").textContent = `${activeDeal.rule} Editable exclusions: ${ds.excludedText || DEFAULT_SEARCH_SCOPE.excludedMarketsDefault.join(", ")}.`;
  document.getElementById("storage-status").textContent = storageNotice;
  saveState();
}

function selectDeal(deal) {
  activeDeal = deal;
  syncInputsFromState(getDealState(deal));
  render();
}

document.getElementById("rename-project-btn").addEventListener("click", () => {
  const ds = getDealState(activeDeal);
  if (!canEdit(activeDeal, ds)) return;
  const nextName = document.getElementById("rename-project-input").value.trim();
  if (!nextName || nextName === ds.projectName) return;
  const prevName = ds.projectName || activeDeal.name;
  ds.projectName = nextName;
  logAudit(ds, `Renamed project: "${prevName}" -> "${nextName}"`);
  render();
});

document.getElementById("role-tabs").innerHTML = Object.keys(ROLES).map((r) => `<button type="button" data-role="${r}">${r}</button>`).join("");
document.querySelectorAll("[data-role]").forEach((btn) => btn.addEventListener("click", () => { activeRole = btn.dataset.role; document.querySelectorAll("[data-role]").forEach((b) => b.classList.toggle("active", b.dataset.role === activeRole)); render(); }));
document.getElementById("mode-tabs").innerHTML = MODES.map((m) => `<button type="button" data-mode="${m}">${m}</button>`).join("");
document.querySelectorAll("[data-mode]").forEach((btn) => btn.addEventListener("click", () => { activeMode = btn.dataset.mode; document.querySelectorAll("[data-mode]").forEach((b) => b.classList.toggle("active", b.dataset.mode === activeMode)); render(); }));
document.getElementById("altitude-select").addEventListener("change", (e) => { activeAltitude = e.target.value; render(); });
document.getElementById("ledger-year-select").addEventListener("change", render);

const canvas = document.getElementById("site-canvas");
function canvasPt(evt) { const rect = canvas.getBoundingClientRect(); return { x: ((evt.clientX - rect.left) / rect.width) * canvas.width, y: ((evt.clientY - rect.top) / rect.height) * canvas.height }; }
canvas.addEventListener("mousedown", (evt) => { const ds = getDealState(activeDeal); if (!canEdit(activeDeal, ds) || activeMode !== "Manual Sandbox" || activeAltitude === "45000ft") return; isDrawingRoad = true; ds.manualRoadPoints.push(canvasPt(evt)); render(); });
canvas.addEventListener("mousemove", (evt) => { if (!isDrawingRoad) return; const ds = getDealState(activeDeal), pt = canvasPt(evt), last = ds.manualRoadPoints[ds.manualRoadPoints.length - 1]; if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) > 12) { ds.manualRoadPoints.push(pt); render(); } });
window.addEventListener("mouseup", () => { isDrawingRoad = false; });

document.getElementById("auto-optimize-btn").addEventListener("click", () => { const ds = getDealState(activeDeal); ds.autoLayout = computeAutoLayout(ds); ds.lots = ds.autoLayout.lots; logAudit(ds, `Ran Auto-Optimize (${ds.lots} lots)`); syncInputsFromState(ds); render(); });
document.getElementById("snap-auto-btn").addEventListener("click", () => { const ds = getDealState(activeDeal); ds.manualRoadPoints = []; ds.autoLayout = computeAutoLayout(ds); ds.lots = ds.autoLayout.lots; logAudit(ds, "Snapped back to Auto layout"); syncInputsFromState(ds); render(); });
document.getElementById("clear-roads-btn").addEventListener("click", () => { const ds = getDealState(activeDeal); ds.manualRoadPoints = []; logAudit(ds, "Cleared manual roads"); render(); });

function applySolvedBid(sourceTag) {
  const ds = getDealState(activeDeal), solved = solveMaxBid(activeDeal, ds);
  ds.bid = Math.min(320000, Math.max(80000, solved));
  document.getElementById("solver-readout").textContent = `Max bid for ${ds.guardrails.marginFloorPct}% margin: ${fmt(solved)}`;
  logAudit(ds, `${sourceTag} Max Bid ${fmt(solved)}`);
  syncInputsFromState(ds); render();
}
document.getElementById("solve-bid-btn").addEventListener("click", () => applySolvedBid("Solved"));
document.getElementById("re-solve-quote-btn").addEventListener("click", () => applySolvedBid("Re-Solved from Quotes"));

["lot-price", "hard-cost", "debt-ir", "land-bid", "county-override", "acres-override", "lots-override",
 "sell-cost-override", "ltc-override", "hold-override", "amort-override", "exclude-override",
 "ag-rezoning", "human-verify", "lock-quotes-toggle", "unlock-historical", "access-type", "dom-days",
 "seller-note", "dd-date", "perc-status", "em-amount", "guard-row", "guard-grade", "guard-min-lot",
 "guard-setback", "guard-repair-mult", "guard-margin-floor", "admin-orig-fee", "admin-close-cost",
 "admin-reserve-mo", "admin-min-dscr", "quote-land", "quote-hard", "quote-debt", "quote-soft"].forEach((id) => {
  document.getElementById(id).addEventListener("input", () => { readInputsIntoState(getDealState(activeDeal)); render(); });
});
document.getElementById("access-level").addEventListener("change", render);
document.getElementById("company-name").addEventListener("input", render);

document.getElementById("add-check-btn").addEventListener("click", () => { const ds = getDealState(activeDeal), text = document.getElementById("new-check-input").value.trim(); if (!text) return; ds.checklists[STAGES[ds.stageIndex]].push({ text, done: false }); document.getElementById("new-check-input").value = ""; logAudit(ds, "Added checklist item"); render(); });
document.getElementById("add-comment-btn").addEventListener("click", () => { const ds = getDealState(activeDeal), author = document.getElementById("comment-author").value.trim() || "Team Member", text = document.getElementById("comment-input").value.trim(); if (!text) return; ds.comments.unshift({ author, text }); document.getElementById("comment-input").value = ""; logAudit(ds, `Comment by ${author}`); render(); });
document.getElementById("add-comp-btn").addEventListener("click", () => { const ds = getDealState(activeDeal), note = document.getElementById("comp-note").value.trim(), price = Number(document.getElementById("comp-price").value) || 0; if (!note) return; ds.comps.push({ note, price }); document.getElementById("comp-note").value = ""; document.getElementById("comp-price").value = ""; logAudit(ds, `Added comp: ${note}`); syncInputsFromState(ds); render(); });
document.getElementById("reset-btn").addEventListener("click", () => { stateByDeal[activeDeal.id] = defaultDealState(activeDeal); syncInputsFromState(stateByDeal[activeDeal.id]); render(); });

document.getElementById("apply-survey-btn").addEventListener("click", () => {
  const ds = getDealState(activeDeal); snapshotsByDeal[activeDeal.id] = snapshotsByDeal[activeDeal.id] || []; snapshotsByDeal[activeDeal.id].push({ ...ds, savedAt: new Date().toISOString() });
  const oldAcres = ds.acres, oldLots = ds.lots;
  ds.acres = Math.max(0.1, Number(document.getElementById("survey-acres").value) || ds.acres);
  ds.lots = Math.max(1, Math.round(Number(document.getElementById("survey-lots").value) || ds.lots));
  ds.holdMonths = Math.max(1, ds.holdMonths + (Number(document.getElementById("survey-months").value) || 0));
  ds.hardCost = Math.max(0, ds.hardCost + (Number(document.getElementById("survey-hc-delta").value) || 0));
  ds.lastSurveyNote = document.getElementById("survey-note").value.trim(); ds.autoLayout = computeAutoLayout(ds);
  logAudit(ds, `Survey patch: ac ${(ds.acres - oldAcres).toFixed(2)}, lots ${ds.lots - oldLots}`);
  document.getElementById("survey-diff").textContent = `Applied diff: acres ${(ds.acres - oldAcres).toFixed(2)}, lots ${ds.lots - oldLots}.`;
  syncInputsFromState(ds); render();
});
document.getElementById("revert-survey-btn").addEventListener("click", () => { const snaps = snapshotsByDeal[activeDeal.id] || []; if (!snaps.length) return; const prev = snaps.pop(); delete prev.savedAt; stateByDeal[activeDeal.id] = prev; logAudit(prev, "Reverted surveyor snapshot"); syncInputsFromState(prev); document.getElementById("survey-diff").textContent = "Reverted to prior snapshot."; render(); });
document.getElementById("approve-stage-btn").addEventListener("click", () => { const ds = getDealState(activeDeal), stageName = STAGES[ds.stageIndex]; ds.approvals[stageName] = { by: document.getElementById("signer-email").value.trim() || "admin@kigerorg.com", at: new Date().toISOString() }; logAudit(ds, `Approved ${stageName}`); render(); });
document.getElementById("advance-stage-btn").addEventListener("click", () => { const ds = getDealState(activeDeal), stageName = STAGES[ds.stageIndex]; if (!ds.approvals[stageName] || ds.stageIndex >= STAGES.length - 1) return; ds.stageIndex += 1; logAudit(ds, `Advanced to ${STAGES[ds.stageIndex]}`); render(); });
document.getElementById("draft-doc-btn").addEventListener("click", () => { const ds = getDealState(activeDeal); document.getElementById("packet-output").textContent = buildStageDoc(activeDeal, ds); logAudit(ds, `Drafted ${STAGES[ds.stageIndex]} doc`); render(); });
document.getElementById("export-packet-btn").addEventListener("click", () => { const ds = getDealState(activeDeal), roleCfg = ROLES[activeRole], base = scoreDeal(activeDeal, ds, ds.bid).rows[0], company = document.getElementById("company-name").value.trim() || "The Kiger Organization"; document.getElementById("packet-output").textContent = [`${company} | ${activeRole} Packet`, `Parcel: ${dealLabel(activeDeal, ds)} (${ds.county} Co., ${ds.acres.toFixed(1)} ac, ${ds.lots} lots)`, `Stage: ${STAGES[ds.stageIndex]} | Access: ${ds.accessType} | DOM: ${ds.dom}d`, roleCfg.showFinancials ? `Base Net Rev: ${fmt(base.netRev)} | All-In: ${fmt(base.allIn)} | Profit: ${fmt(base.profit)} | DSCR: ${base.dscr.toFixed(2)}x` : "Financials: REDACTED FOR ROLE", "Stamp: Illustrative Concept Only - Not a Survey", "Soil Stamp: Conceptual Soil Probability Only - Requires Licensed NC Soil Scientist Perc & County EHS Permit"].join("\n"); });
document.getElementById("copy-packet-btn").addEventListener("click", async () => { const txt = document.getElementById("packet-output").textContent || ""; if (!txt) return; try { await navigator.clipboard.writeText(txt); } catch {} logAudit(getDealState(activeDeal), "Copied packet text"); render(); });
document.getElementById("json-export-btn").addEventListener("click", () => { const ds = getDealState(activeDeal), blob = new Blob([JSON.stringify({ deal: activeDeal.id, state: ds }, null, 2)], { type: "application/json" }), url = URL.createObjectURL(blob), a = document.createElement("a"); a.href = url; a.download = `${activeDeal.id}-kiger-land-studio.json`; a.click(); URL.revokeObjectURL(url); logAudit(ds, "Exported JSON snapshot"); render(); });
document.getElementById("json-import-btn").addEventListener("click", () => document.getElementById("json-file-input").click());
document.getElementById("json-file-input").addEventListener("change", async (e) => {
  const file = e.target.files?.[0]; if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    const targetId = parsed.deal && stateByDeal[parsed.deal] !== undefined ? parsed.deal : activeDeal.id;
    const incoming = parsed.state || parsed;
    if (incoming && typeof incoming === "object") {
      stateByDeal[targetId] = { ...defaultDealState(DEALS.find((d) => d.id === targetId) || activeDeal), ...incoming };
      const targetDeal = DEALS.find((d) => d.id === targetId) || activeDeal;
      logAudit(stateByDeal[targetId], `Imported JSON (${file.name})`);
      selectDeal(targetDeal);
    }
  } catch { storageNotice = "Invalid JSON backup file"; render(); }
  e.target.value = "";
});
document.getElementById("print-packet-btn").addEventListener("click", () => window.print());
document.getElementById("toggle-ramses-btn").addEventListener("click", (e) => { const body = document.getElementById("ramses-body"), hidden = body.style.display === "none"; body.style.display = hidden ? "" : "none"; e.target.textContent = hidden ? "Minimize" : "Open"; });
document.getElementById("ask-ramses-btn").addEventListener("click", () => { const input = document.getElementById("ramses-input"), q = input.value.trim(); if (!q) return; const ds = getDealState(activeDeal), base = scoreDeal(activeDeal, ds, ds.bid).rows[0], log = document.getElementById("ramses-log"); log.textContent = `${log.textContent ? log.textContent + "\n\n" : ""}You: ${q}\nRamses: ${dealLabel(activeDeal, ds)} (${STAGES[ds.stageIndex]}): DSCR ${base.dscr.toFixed(2)}x, profit ${fmt(base.profit)}, floor ${ds.guardrails.marginFloorPct}%. Verify survey & NC 15A NCAC 18E perc before closing.`; input.value = ""; logAudit(ds, "Queried Ramses drawer"); render(); });

document.querySelector('[data-role="Developer"]').classList.add("active");
document.querySelector('[data-mode="Auto-Optimize"]').classList.add("active");
selectDeal(DEALS[0]);
