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
    dom: 42,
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
    dom: 68,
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
    dom: 51,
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
const STORAGE_KEY = "kiger_land_studio_v4_unc";

let activeDeal = DEALS[0];
let activeRole = "Developer";
let activeMode = "Auto-Optimize";
let activeAltitude = "500ft";
let stateByDeal = loadState();
let snapshotsByDeal = {};
let isDrawingRoad = false;

const fmt = (n) => "$" + Math.round(n).toLocaleString();

function defaultAdminSettings() {
  return { origFeePct: 1.0, closeCostPct: 1.5, reserveMonths: 3, minDscr: 1.25 };
}

function defaultGuardrails(deal) {
  return {
    rowWidthFt: 50,
    maxGradePct: 12,
    minLotAcres: Math.max(0.5, Number((deal.acres / Math.max(deal.lots, 1)).toFixed(2))),
    setbackFt: 30,
    repairMult: 2.0,
    marginFloorPct: 18
  };
}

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
    lastSurveyNote: "",
    accessType: "NCDOT Paved Frontage",
    dom: deal.dom,
    sellerNote: "",
    ddDate: "",
    percStatus: "Pending",
    emAmount: 10000,
    comps: [],
    comments: [],
    auditLog: [],
    checklists: JSON.parse(JSON.stringify(DEFAULT_STAGE_CHECKLISTS)),
    adminSettings: defaultAdminSettings(),
    guardrails: defaultGuardrails(deal),
    autoLayout: null,
    manualRoadPoints: []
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
  } catch {}
}

function getDealState(deal) {
  if (!stateByDeal[deal.id]) stateByDeal[deal.id] = defaultDealState(deal);
  const ds = stateByDeal[deal.id];
  if (!ds.adminSettings) ds.adminSettings = defaultAdminSettings();
  if (!ds.guardrails) ds.guardrails = defaultGuardrails(deal);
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

function canEdit() {
  const level = document.getElementById("access-level").value;
  return level === "admin" || level === "editor";
}

function isAdmin() {
  return document.getElementById("access-level").value === "admin";
}

function calcDebtMetrics(principal, annualRatePct, amortYears, startPeriod, endPeriod) {
  const r = annualRatePct / 100 / 12;
  const n = amortYears * 12;
  if (principal <= 0 || r <= 0) return { payment: 0, annualDebtService: 0, cumInterest: 0 };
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
  const rowDeductionFactor = Math.min(0.32, Math.max(0.12, g.rowWidthFt / 220));
  const netAcres = Math.max(0.2, ds.acres * (1 - rowDeductionFactor));
  const maxLotsByArea = Math.max(1, Math.floor(netAcres / Math.max(0.2, g.minLotAcres)));
  const lots = Math.max(1, Math.min(Math.max(ds.lots, 1), maxLotsByArea));
  const roadLf = Math.round(180 + lots * (115 + g.rowWidthFt * 1.4));
  return { lots, roadLf, netAcres };
}

function computeManualMetrics(ds) {
  const auto = ds.autoLayout || computeAutoLayout(ds);
  const pts = ds.manualRoadPoints || [];
  let drawnLf = 0;
  for (let i = 1; i < pts.length; i++) {
    drawnLf += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y) * 2.2;
  }
  const hasManual = pts.length >= 2;
  const roadLf = hasManual ? Math.round(drawnLf) : auto.roadLf;
  const lots = ds.lots;
  const hardCostTotal = Math.max(0, ds.hardCost * lots + (roadLf - auto.roadLf) * 42);
  const netRev = ds.lotPrice * lots * (1 - ds.sellingCostPct / 100);
  const profit = netRev - ds.bid - hardCostTotal;
  const roiPct = (profit / Math.max(ds.bid + hardCostTotal, 1)) * 100;
  return { hasManual, lots, roadLf, hardCostTotal, profit, roiPct };
}

function scoreDeal(deal, ds, bid) {
  const adm = ds.adminSettings;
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
    const closingCosts = (land + sNetRev) * (adm.closeCostPct / 100);
    const basisBeforeCarry = land + sHard + agSoftCosts + closingCosts;
    const loanAmount = basisBeforeCarry * ltcRate;
    const origFee = loanAmount * (adm.origFeePct / 100);
    const debt = calcDebtMetrics(loanAmount, ds.debtIr, ds.amortYears, 1, 12);
    const reserveCost = debt.payment * adm.reserveMonths;
    const carryInterest = debt.cumInterest * (effectiveHoldMonths / 12);
    const allIn = basisBeforeCarry + carryInterest + origFee + reserveCost;
    const profit = sNetRev - allIn;

    const equityInitial = Math.max(basisBeforeCarry + origFee + reserveCost - loanAmount, 1);
    const annualizedNoi = (sNetRev - sHard - agSoftCosts - closingCosts) / holdYears;
    const debtYieldPct = loanAmount > 0 ? (annualizedNoi / loanAmount) * 100 : 0;
    const unlevYieldPct = (annualizedNoi / Math.max(basisBeforeCarry, 1)) * 100;
    const cashOnCashPct = (profit / equityInitial) * 100;
    const dscr = debt.annualDebtService > 0 ? annualizedNoi / debt.annualDebtService : 0;
    const posLeverage = unlevYieldPct > ds.debtIr && dscr >= adm.minDscr;

    const unlevFlows = Array(effectiveHoldMonths + 1).fill(0);
    unlevFlows[0] = -basisBeforeCarry;
    const levFlows = Array(effectiveHoldMonths + 1).fill(0);
    levFlows[0] = -equityInitial;
    const startClose = Math.max(1, Math.floor(effectiveHoldMonths * 0.55));
    const span = Math.max(1, effectiveHoldMonths - startClose + 1);
    const perLotRev = sNetRev / Math.max(ds.lots, 1);
    for (let l = 0; l < ds.lots; l++) {
      const m = Math.min(effectiveHoldMonths, startClose + Math.floor((l * span) / Math.max(ds.lots, 1)));
      unlevFlows[m] += perLotRev;
      levFlows[m] += perLotRev - debt.payment * (effectiveHoldMonths / Math.max(ds.lots, 1));
    }

    return {
      label, netRev: sNetRev, allIn, profit, debtYieldPct, cashOnCashPct, dscr, posLeverage,
      unlevIrr: computeIrrMonthly(unlevFlows),
      levIrr: computeIrrMonthly(levFlows)
    };
  });

  return { effectiveHoldMonths, rows };
}

function solveMaxBid(deal, ds) {
  const targetMargin = ds.guardrails.marginFloorPct / 100;
  const sellFactor = 1 - ds.sellingCostPct / 100;
  const netRev = ds.lotPrice * ds.lots * sellFactor;
  const hard = ds.hardCost * ds.lots + (ds.agOn ? 24000 + ds.lots * 1200 : 0);
  const maxAllIn = netRev * (1 - targetMargin);
  const carryFactor = 1 + (ds.debtIr / 100) * (ds.holdMonths / 12) * (ds.ltc / 100);
  return Math.max(25000, Math.round((maxAllIn / carryFactor - hard) / 5000) * 5000);
}

function buildStageDoc(deal, ds) {
  const stageName = STAGES[ds.stageIndex];
  const base = scoreDeal(deal, ds, ds.bid).rows[0];
  const approvedBy = ds.approvals[stageName]?.by || "Pending Admin Sign-Off";
  const docType = stageName === "Concept" ? "LETTER OF INTENT (DRAFT)"
    : stageName === "Underwriting" ? "PSA & LENDER TERM REQUEST (DRAFT)"
    : stageName === "Commitment" ? "CLOSING & ESCROW MEMO (DRAFT)"
    : "FINAL PLAT & HANDOFF PACKET (DRAFT)";

  return [
    `${docType} | ${document.getElementById("company-name").value.trim() || "The Kiger Organization"}`,
    `Parcel: ${deal.name} (${ds.county} Co., ${ds.acres.toFixed(1)} ac, ${ds.lots} lots)`,
    `Stage: ${stageName} | Sign-Off: ${approvedBy} | Access: ${ds.accessType}`,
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
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  if (activeAltitude === "45000ft") {
    ctx.fillStyle = "#f7fafc";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#13294b";
    ctx.font = "600 13px Inter, sans-serif";
    ctx.fillText("45,000 ft Triad Overview (7-County Default, 100-County Ready)", 18, 28);
    DEFAULT_SEARCH_SCOPE.countiesDefault.forEach((c, idx) => {
      const x = 40 + (idx % 4) * 175;
      const y = 70 + Math.floor(idx / 4) * 115;
      const active = c.toLowerCase() === ds.county.toLowerCase();
      ctx.fillStyle = active ? "#4b9cd3" : "#ffffff";
      ctx.strokeStyle = "#13294b";
      ctx.fillRect(x, y, 150, 74);
      ctx.strokeRect(x, y, 150, 74);
      ctx.fillStyle = "#13294b";
      ctx.font = "600 12px Inter, sans-serif";
      ctx.fillText(c, x + 12, y + 28);
      ctx.font = "11px Inter, sans-serif";
      ctx.fillText(active ? "Active Scope" : "1.0-30.0 ac Default", x + 12, y + 50);
    });
    return;
  }

  const px = 42, py = 36, pw = w - 84, ph = h - 72;
  ctx.fillStyle = activeAltitude === "5000ft" ? "#e6eff6" : "#f7fafc";
  ctx.strokeStyle = "#13294b";
  ctx.lineWidth = 2;
  ctx.fillRect(px, py, pw, ph);
  ctx.strokeRect(px, py, pw, ph);

  ctx.fillStyle = "#13294b";
  ctx.fillRect(px, py + ph - 20, pw, 20);
  ctx.fillStyle = "#ffffff";
  ctx.font = "11px Inter, sans-serif";
  ctx.fillText(`Frontage: ${ds.accessType} | ROW: ${ds.guardrails.rowWidthFt} ft`, px + 10, py + ph - 6);

  const auto = ds.autoLayout || computeAutoLayout(ds);
  const cols = Math.max(1, Math.min(ds.lots, 6));
  const lotW = (pw - 24) / cols;
  for (let i = 0; i < cols; i++) {
    const lx = px + 12 + i * lotW, ly = py + 16, lh = ph - 54;
    ctx.strokeStyle = "#4b9cd3";
    ctx.strokeRect(lx, ly, lotW - 6, lh);
    ctx.fillStyle = "rgba(180, 83, 9, 0.18)";
    ctx.fillRect(lx + 8, ly + 12, lotW - 22, 34);
    ctx.fillStyle = "rgba(19, 41, 75, 0.14)";
    ctx.fillRect(lx + 8, ly + 52, lotW - 22, 26);
    ctx.fillStyle = "#111827";
    ctx.font = "10px Inter, sans-serif";
    ctx.fillText(`Lot ${i + 1}`, lx + 10, ly + 106);
  }

  const pts = ds.manualRoadPoints || [];
  if (pts.length > 0) {
    ctx.strokeStyle = "#b91c1c";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
  }

  ctx.fillStyle = "#13294b";
  ctx.font = "600 11px Inter, sans-serif";
  ctx.fillText(
    `Mode: ${activeMode} | Auto Lots: ${auto.lots} | Auto Road: ${auto.roadLf} LF` +
    (roleCfg.showFinancials ? "" : " | Financials Redacted"),
    px + 8,
    22
  );
}

function syncInputsFromState(ds) {
  const map = {
    "lot-price": ds.lotPrice, "hard-cost": ds.hardCost, "debt-ir": ds.debtIr, "land-bid": ds.bid,
    "county-override": ds.county, "acres-override": ds.acres, "lots-override": ds.lots,
    "sell-cost-override": ds.sellingCostPct, "ltc-override": ds.ltc, "hold-override": ds.holdMonths,
    "amort-override": ds.amortYears, "exclude-override": ds.excludedText, "access-type": ds.accessType,
    "dom-days": ds.dom, "seller-note": ds.sellerNote, "dd-date": ds.ddDate, "perc-status": ds.percStatus,
    "em-amount": ds.emAmount, "guard-row": ds.guardrails.rowWidthFt, "guard-grade": ds.guardrails.maxGradePct,
    "guard-min-lot": ds.guardrails.minLotAcres, "guard-setback": ds.guardrails.setbackFt,
    "guard-repair-mult": ds.guardrails.repairMult, "guard-margin-floor": ds.guardrails.marginFloorPct,
    "admin-orig-fee": ds.adminSettings.origFeePct, "admin-close-cost": ds.adminSettings.closeCostPct,
    "admin-reserve-mo": ds.adminSettings.reserveMonths, "admin-min-dscr": ds.adminSettings.minDscr
  };
  Object.entries(map).forEach(([id, val]) => { document.getElementById(id).value = val; });
  document.getElementById("ag-rezoning").checked = ds.agOn;
  document.getElementById("human-verify").checked = ds.humanVerified;
  document.getElementById("survey-acres").value = ds.acres;
  document.getElementById("survey-lots").value = ds.lots;
  document.getElementById("survey-months").value = 0;
  document.getElementById("survey-hc-delta").value = 0;
  document.getElementById("survey-note").value = ds.lastSurveyNote || "";
  document.getElementById("comp-list").innerHTML = (ds.comps || []).map((c) => `<li>${c.note} - ${fmt(c.price)}</li>`).join("");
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
  ds.autoLayout = computeAutoLayout(ds);
}

function render() {
  const ds = getDealState(activeDeal);
  const editable = canEdit();
  const admin = isAdmin();

  ["lot-price", "hard-cost", "debt-ir", "land-bid", "county-override", "acres-override", "lots-override",
   "sell-cost-override", "ltc-override", "hold-override", "amort-override", "exclude-override",
   "ag-rezoning", "human-verify", "reset-btn", "solve-bid-btn", "apply-survey-btn", "revert-survey-btn",
   "access-type", "dom-days", "seller-note", "dd-date", "perc-status", "em-amount", "add-comp-btn",
   "guard-row", "guard-grade", "guard-min-lot", "guard-setback", "guard-repair-mult", "guard-margin-floor",
   "auto-optimize-btn", "snap-auto-btn", "clear-roads-btn", "new-check-input", "add-check-btn"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.disabled = !editable;
  });

  ["admin-orig-fee", "admin-close-cost", "admin-reserve-mo", "admin-min-dscr", "approve-stage-btn", "advance-stage-btn"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.disabled = !admin;
  });

  const stageName = STAGES[ds.stageIndex];
  const approval = ds.approvals[stageName];
  document.getElementById("stage-status").textContent = approval
    ? `Stage: ${stageName} (Approved by ${approval.by})`
    : `Stage: ${stageName} (Pending Admin sign-off)`;
  document.getElementById("advance-stage-btn").disabled = !admin || !approval || ds.stageIndex >= STAGES.length - 1;

  document.getElementById("lot-price-val").textContent = fmt(ds.lotPrice);
  document.getElementById("hard-cost-val").textContent = fmt(ds.hardCost);
  document.getElementById("debt-ir-val").textContent = ds.debtIr.toFixed(2) + "%";
  document.getElementById("land-bid-val").textContent = fmt(ds.bid);

  const model = scoreDeal(activeDeal, ds, ds.bid);
  const roleCfg = ROLES[activeRole];
  const tableEl = document.getElementById("pro-forma-rows").closest("table");

  if (!roleCfg.showFinancials) {
    tableEl.style.display = "none";
    document.getElementById("irr-summary").textContent = "IRR hidden for role.";
  } else {
    tableEl.style.display = "";
    document.getElementById("pro-forma-rows").innerHTML = model.rows.map((r) => {
      const lev = r.posLeverage ? '<span class="pos">POS</span>' : '<span class="neg">NEG</span>';
      return `<tr><td>${r.label}</td><td>${fmt(r.netRev)}</td><td>${fmt(r.allIn)}</td><td>${fmt(r.profit)}</td><td>${lev} ${r.dscr.toFixed(2)}x</td></tr>`;
    }).join("");
    const b = model.rows[0];
    document.getElementById("irr-summary").textContent =
      `Base Unlev IRR: ${b.unlevIrr.toFixed(1)}% | Levered IRR: ${b.levIrr.toFixed(1)}% | Debt Yield: ${b.debtYieldPct.toFixed(1)}%`;
  }

  const auto = ds.autoLayout;
  const man = computeManualMetrics(ds);
  const autoHard = ds.hardCost * auto.lots;
  const autoProfit = ds.lotPrice * auto.lots * (1 - ds.sellingCostPct / 100) - ds.bid - autoHard;
  const autoRoi = (autoProfit / Math.max(ds.bid + autoHard, 1)) * 100;

  document.getElementById("layout-compare-rows").innerHTML = !roleCfg.showFinancials
    ? `<tr><td>Auto-Optimize</td><td>${auto.lots}</td><td>${auto.roadLf}</td><td>REDACTED</td><td>REDACTED</td><td>REDACTED</td></tr>
       <tr><td>Manual Sandbox</td><td>${man.lots}</td><td>${man.roadLf}</td><td>REDACTED</td><td>REDACTED</td><td>REDACTED</td></tr>`
    : `<tr><td>Auto-Optimize</td><td>${auto.lots}</td><td>${auto.roadLf}</td><td>${fmt(autoHard)}</td><td>${fmt(autoProfit)}</td><td>${autoRoi.toFixed(1)}%</td></tr>
       <tr><td>Manual Sandbox</td><td>${man.lots}</td><td>${man.roadLf}</td><td>${fmt(man.hardCostTotal)}</td><td>${fmt(man.profit)}</td><td>${man.roiPct.toFixed(1)}%</td></tr>`;

  const company = document.getElementById("company-name").value.trim() || "Company Workspace";
  const inTriad = DEFAULT_SEARCH_SCOPE.countiesDefault.some((c) => c.toLowerCase() === ds.county.toLowerCase());
  const snaps = snapshotsByDeal[activeDeal.id] || [];
  const base = model.rows[0];
  const marginPct = (base.profit / Math.max(base.netRev, 1)) * 100;

  document.getElementById("map-header").innerHTML =
    `<strong>${activeDeal.name}</strong> (${ds.county} Co. | ${ds.acres.toFixed(1)} ac | ${company} | ${inTriad ? "Triad Default" : "NC Statewide"})`;
  document.getElementById("map-stamps").innerHTML =
    `<span>Illustrative Concept Only - Not a Survey</span>
     <span>Conceptual Soil Probability Only - Requires Licensed NC Soil Scientist Perc &amp; County EHS Permit</span>
     <span>Snapshots: ${snaps.length} | Gate: ${stageName}</span>`;
  document.getElementById("guardrail-audit").textContent =
    `Net Usable: ${auto.netAcres.toFixed(2)} ac | Setback: ${ds.guardrails.setbackFt} ft | Margin vs. Floor (${ds.guardrails.marginFloorPct}%): ${marginPct.toFixed(1)}%`;

  drawSiteCanvas(ds, roleCfg);

  const items = ds.checklists[stageName] || [];
  document.getElementById("phase-checklist").innerHTML = items.map((it, idx) =>
    `<label class="check-row"><input type="checkbox" data-check-idx="${idx}" ${it.done ? "checked" : ""} />${it.text}</label>`
  ).join("");
  document.querySelectorAll("[data-check-idx]").forEach((cb) => {
    cb.disabled = !editable;
    cb.addEventListener("change", () => {
      items[Number(cb.dataset.checkIdx)].done = cb.checked;
      logAudit(ds, `Checklist toggled in ${stageName}`);
      render();
    });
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
  const exclLabel = ds.excludedText || DEFAULT_SEARCH_SCOPE.excludedMarketsDefault.join(", ");
  document.getElementById("county-rule").textContent = `${activeDeal.rule} Editable exclusions: ${exclLabel}.`;
  saveState();
}

function selectDeal(deal) {
  activeDeal = deal;
  syncInputsFromState(getDealState(deal));
  document.querySelectorAll(".deal").forEach((el) => el.classList.toggle("active", el.dataset.id === deal.id));
  render();
}

document.getElementById("deal-list").innerHTML = DEALS.map((d) =>
  `<div class="deal" data-id="${d.id}"><strong>${d.name}</strong><div class="muted num">${d.acres.toFixed(1)} ac | Ask ${fmt(d.ask)} | ${d.lots} lots</div></div>`
).join("");
document.querySelectorAll(".deal").forEach((el) => el.addEventListener("click", () => selectDeal(DEALS.find((d) => d.id === el.dataset.id))));

document.getElementById("role-tabs").innerHTML = Object.keys(ROLES).map((r) => `<button type="button" data-role="${r}">${r}</button>`).join("");
document.querySelectorAll("[data-role]").forEach((btn) => btn.addEventListener("click", () => {
  activeRole = btn.dataset.role;
  document.querySelectorAll("[data-role]").forEach((b) => b.classList.toggle("active", b.dataset.role === activeRole));
  render();
}));

document.getElementById("mode-tabs").innerHTML = MODES.map((m) => `<button type="button" data-mode="${m}">${m}</button>`).join("");
document.querySelectorAll("[data-mode]").forEach((btn) => btn.addEventListener("click", () => {
  activeMode = btn.dataset.mode;
  document.querySelectorAll("[data-mode]").forEach((b) => b.classList.toggle("active", b.dataset.mode === activeMode));
  render();
}));

document.getElementById("altitude-select").addEventListener("change", (e) => { activeAltitude = e.target.value; render(); });

const canvas = document.getElementById("site-canvas");
function canvasPt(evt) {
  const rect = canvas.getBoundingClientRect();
  return { x: ((evt.clientX - rect.left) / rect.width) * canvas.width, y: ((evt.clientY - rect.top) / rect.height) * canvas.height };
}
canvas.addEventListener("mousedown", (evt) => {
  if (!canEdit() || activeMode !== "Manual Sandbox" || activeAltitude === "45000ft") return;
  isDrawingRoad = true;
  getDealState(activeDeal).manualRoadPoints.push(canvasPt(evt));
  render();
});
canvas.addEventListener("mousemove", (evt) => {
  if (!isDrawingRoad) return;
  const ds = getDealState(activeDeal);
  const pt = canvasPt(evt);
  const last = ds.manualRoadPoints[ds.manualRoadPoints.length - 1];
  if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) > 12) { ds.manualRoadPoints.push(pt); render(); }
});
window.addEventListener("mouseup", () => { isDrawingRoad = false; });

document.getElementById("auto-optimize-btn").addEventListener("click", () => {
  const ds = getDealState(activeDeal);
  ds.autoLayout = computeAutoLayout(ds);
  ds.lots = ds.autoLayout.lots;
  logAudit(ds, `Ran Auto-Optimize (${ds.lots} lots)`);
  syncInputsFromState(ds);
  render();
});
document.getElementById("snap-auto-btn").addEventListener("click", () => {
  const ds = getDealState(activeDeal);
  ds.manualRoadPoints = [];
  ds.autoLayout = computeAutoLayout(ds);
  ds.lots = ds.autoLayout.lots;
  logAudit(ds, "Snapped back to Auto layout");
  syncInputsFromState(ds);
  render();
});
document.getElementById("clear-roads-btn").addEventListener("click", () => {
  const ds = getDealState(activeDeal);
  ds.manualRoadPoints = [];
  logAudit(ds, "Cleared manual roads");
  render();
});

document.getElementById("solve-bid-btn").addEventListener("click", () => {
  const ds = getDealState(activeDeal);
  const solved = solveMaxBid(activeDeal, ds);
  ds.bid = Math.min(320000, Math.max(80000, solved));
  document.getElementById("solver-readout").textContent = `Max bid for ${ds.guardrails.marginFloorPct}% margin: ${fmt(solved)}`;
  logAudit(ds, `Solved Max Bid ${fmt(solved)}`);
  syncInputsFromState(ds);
  render();
});

["lot-price", "hard-cost", "debt-ir", "land-bid", "county-override", "acres-override", "lots-override",
 "sell-cost-override", "ltc-override", "hold-override", "amort-override", "exclude-override",
 "ag-rezoning", "human-verify", "access-type", "dom-days", "seller-note", "dd-date", "perc-status", "em-amount",
 "guard-row", "guard-grade", "guard-min-lot", "guard-setback", "guard-repair-mult", "guard-margin-floor",
 "admin-orig-fee", "admin-close-cost", "admin-reserve-mo", "admin-min-dscr"].forEach((id) => {
  document.getElementById(id).addEventListener("input", () => { readInputsIntoState(getDealState(activeDeal)); render(); });
});

document.getElementById("access-level").addEventListener("change", render);
document.getElementById("company-name").addEventListener("input", render);

document.getElementById("add-check-btn").addEventListener("click", () => {
  const ds = getDealState(activeDeal);
  const text = document.getElementById("new-check-input").value.trim();
  if (!text) return;
  const stageName = STAGES[ds.stageIndex];
  ds.checklists[stageName].push({ text, done: false });
  document.getElementById("new-check-input").value = "";
  logAudit(ds, `Added checklist item to ${stageName}`);
  render();
});

document.getElementById("add-comment-btn").addEventListener("click", () => {
  const ds = getDealState(activeDeal);
  const author = document.getElementById("comment-author").value.trim() || "Team Member";
  const text = document.getElementById("comment-input").value.trim();
  if (!text) return;
  ds.comments.unshift({ author, text });
  document.getElementById("comment-input").value = "";
  logAudit(ds, `Comment by ${author}`);
  render();
});

document.getElementById("add-comp-btn").addEventListener("click", () => {
  const ds = getDealState(activeDeal);
  const note = document.getElementById("comp-note").value.trim();
  const price = Number(document.getElementById("comp-price").value) || 0;
  if (!note) return;
  ds.comps.push({ note, price });
  document.getElementById("comp-note").value = "";
  document.getElementById("comp-price").value = "";
  logAudit(ds, `Added comp: ${note}`);
  syncInputsFromState(ds);
  render();
});

document.getElementById("reset-btn").addEventListener("click", () => {
  stateByDeal[activeDeal.id] = defaultDealState(activeDeal);
  syncInputsFromState(stateByDeal[activeDeal.id]);
  render();
});

document.getElementById("apply-survey-btn").addEventListener("click", () => {
  const ds = getDealState(activeDeal);
  snapshotsByDeal[activeDeal.id] = snapshotsByDeal[activeDeal.id] || [];
  snapshotsByDeal[activeDeal.id].push({ ...ds, savedAt: new Date().toISOString() });
  const oldAcres = ds.acres, oldLots = ds.lots;
  ds.acres = Math.max(0.1, Number(document.getElementById("survey-acres").value) || ds.acres);
  ds.lots = Math.max(1, Math.round(Number(document.getElementById("survey-lots").value) || ds.lots));
  ds.holdMonths = Math.max(1, ds.holdMonths + (Number(document.getElementById("survey-months").value) || 0));
  ds.hardCost = Math.max(0, ds.hardCost + (Number(document.getElementById("survey-hc-delta").value) || 0));
  ds.lastSurveyNote = document.getElementById("survey-note").value.trim();
  ds.autoLayout = computeAutoLayout(ds);
  logAudit(ds, `Survey patch: ac ${(ds.acres - oldAcres).toFixed(2)}, lots ${ds.lots - oldLots}`);
  document.getElementById("survey-diff").textContent = `Applied diff: acres ${(ds.acres - oldAcres).toFixed(2)}, lots ${ds.lots - oldLots}.`;
  syncInputsFromState(ds);
  render();
});

document.getElementById("revert-survey-btn").addEventListener("click", () => {
  const snaps = snapshotsByDeal[activeDeal.id] || [];
  if (!snaps.length) return;
  const prev = snaps.pop();
  delete prev.savedAt;
  stateByDeal[activeDeal.id] = prev;
  logAudit(prev, "Reverted surveyor snapshot");
  syncInputsFromState(prev);
  document.getElementById("survey-diff").textContent = "Reverted to prior snapshot.";
  render();
});

document.getElementById("approve-stage-btn").addEventListener("click", () => {
  const ds = getDealState(activeDeal);
  const stageName = STAGES[ds.stageIndex];
  const signer = document.getElementById("signer-email").value.trim() || "admin@kigerorg.com";
  ds.approvals[stageName] = { by: signer, at: new Date().toISOString() };
  logAudit(ds, `Approved ${stageName}`);
  render();
});

document.getElementById("advance-stage-btn").addEventListener("click", () => {
  const ds = getDealState(activeDeal);
  const stageName = STAGES[ds.stageIndex];
  if (!ds.approvals[stageName] || ds.stageIndex >= STAGES.length - 1) return;
  ds.stageIndex += 1;
  logAudit(ds, `Advanced to ${STAGES[ds.stageIndex]}`);
  render();
});

document.getElementById("draft-doc-btn").addEventListener("click", () => {
  const ds = getDealState(activeDeal);
  document.getElementById("packet-output").textContent = buildStageDoc(activeDeal, ds);
  logAudit(ds, `Drafted ${STAGES[ds.stageIndex]} doc`);
  render();
});

document.getElementById("export-packet-btn").addEventListener("click", () => {
  const ds = getDealState(activeDeal);
  const roleCfg = ROLES[activeRole];
  const base = scoreDeal(activeDeal, ds, ds.bid).rows[0];
  const company = document.getElementById("company-name").value.trim() || "The Kiger Organization";
  document.getElementById("packet-output").textContent = [
    `${company} | ${activeRole} Packet`,
    `Parcel: ${activeDeal.name} (${ds.county} Co., ${ds.acres.toFixed(1)} ac, ${ds.lots} lots)`,
    `Stage: ${STAGES[ds.stageIndex]} | Access: ${ds.accessType} | DOM: ${ds.dom}d`,
    roleCfg.showFinancials
      ? `Base Net Rev: ${fmt(base.netRev)} | All-In: ${fmt(base.allIn)} | Profit: ${fmt(base.profit)} | DSCR: ${base.dscr.toFixed(2)}x`
      : "Financials: REDACTED FOR ROLE",
    "Stamp: Illustrative Concept Only - Not a Survey",
    "Soil Stamp: Conceptual Soil Probability Only - Requires Licensed NC Soil Scientist Perc & County EHS Permit"
  ].join("\n");
});

document.getElementById("copy-packet-btn").addEventListener("click", async () => {
  const txt = document.getElementById("packet-output").textContent || "";
  if (!txt) return;
  try { await navigator.clipboard.writeText(txt); } catch {}
  logAudit(getDealState(activeDeal), "Copied packet text");
  render();
});

document.getElementById("json-export-btn").addEventListener("click", () => {
  const ds = getDealState(activeDeal);
  const blob = new Blob([JSON.stringify({ deal: activeDeal.id, state: ds }, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${activeDeal.id}-kiger-land-studio.json`;
  a.click();
  URL.revokeObjectURL(url);
  logAudit(ds, "Exported JSON snapshot");
  render();
});

document.getElementById("print-packet-btn").addEventListener("click", () => window.print());

document.getElementById("toggle-ramses-btn").addEventListener("click", (e) => {
  const body = document.getElementById("ramses-body");
  const hidden = body.style.display === "none";
  body.style.display = hidden ? "" : "none";
  e.target.textContent = hidden ? "Minimize" : "Open";
});

document.getElementById("ask-ramses-btn").addEventListener("click", () => {
  const input = document.getElementById("ramses-input");
  const q = input.value.trim();
  if (!q) return;
  const ds = getDealState(activeDeal);
  const base = scoreDeal(activeDeal, ds, ds.bid).rows[0];
  const log = document.getElementById("ramses-log");
  const reply = `${activeDeal.name} (${STAGES[ds.stageIndex]}): DSCR ${base.dscr.toFixed(2)}x, profit ${fmt(base.profit)}, floor ${ds.guardrails.marginFloorPct}%. Verify survey & NC 15A NCAC 18E perc before closing.`;
  log.textContent = `${log.textContent ? log.textContent + "\n\n" : ""}You: ${q}\nRamses: ${reply}`;
  input.value = "";
  logAudit(ds, "Queried Ramses drawer");
  render();
});

document.querySelector('[data-role="Developer"]').classList.add("active");
document.querySelector('[data-mode="Auto-Optimize"]').classList.add("active");
selectDeal(DEALS[0]);
