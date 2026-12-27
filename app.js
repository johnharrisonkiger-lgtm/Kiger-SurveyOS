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
  Developer: { summary: "Full Residual Land Model, 3 scenarios, DSCR/debt yield, leverage gate.", showFinancials: true },
  "Field / Construction Manager": { summary: "Phase 1-5 plan, road/pipe LF, soil/rock flags (IRR and debt terms hidden).", showFinancials: false },
  Lender: { summary: "Collateral value, LTC sizing, DSCR, debt yield, stress survival.", showFinancials: true },
  LP: { summary: "Capital stack, net profit, promote split, cash-on-cash, catalysts.", showFinancials: true },
  Subcontractor: { summary: "Road/pipe LF, contours, clearing bounds, culverts (financials hidden).", showFinancials: false }
};

const MODES = ["Auto-Optimize", "Manual Sandbox"];
const STORAGE_KEY = "kiger_land_studio_v3";

let activeDeal = DEALS[0];
let activeRole = "Developer";
let activeMode = "Auto-Optimize";
let activeAltitude = "500ft";
let stateByDeal = loadState();
let snapshotsByDeal = {};
let isDrawingRoad = false;

const fmt = (n) => "$" + Math.round(n).toLocaleString();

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
  const g = defaultGuardrails(deal);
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
    guardrails: g,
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
  if (!ds.guardrails) ds.guardrails = defaultGuardrails(deal);
  if (!Array.isArray(ds.manualRoadPoints)) ds.manualRoadPoints = [];
  if (!ds.autoLayout) ds.autoLayout = computeAutoLayout(ds);
  return ds;
}

function canEdit() {
  const level = document.getElementById("access-level").value;
  return level === "admin" || level === "editor";
}

function canApproveStage() {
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

function computeAutoLayout(ds) {
  const g = ds.guardrails;
  const rowDeductionFactor = Math.min(0.32, Math.max(0.12, g.rowWidthFt / 220));
  const netAcres = Math.max(0.2, ds.acres * (1 - rowDeductionFactor));
  const maxLotsByArea = Math.max(1, Math.floor(netAcres / Math.max(0.2, g.minLotAcres)));
  const lots = Math.max(1, Math.min(Math.max(ds.lots, 1), maxLotsByArea));
  const roadLf = Math.round(180 + lots * (115 + g.rowWidthFt * 1.4));
  const septicZones = lots;
  const repairMultiplier = g.repairMult;
  return { lots, roadLf, septicZones, repairMultiplier, netAcres };
}

function computeManualMetrics(ds) {
  const auto = ds.autoLayout || computeAutoLayout(ds);
  const pts = ds.manualRoadPoints || [];
  let drawnLf = 0;
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i].x - pts[i - 1].x;
    const dy = pts[i].y - pts[i - 1].y;
    drawnLf += Math.hypot(dx, dy) * 2.2;
  }
  const hasManual = pts.length >= 2;
  const roadLf = hasManual ? Math.round(drawnLf) : auto.roadLf;
  const lots = ds.lots;
  const roadDeltaLf = roadLf - auto.roadLf;
  const hardCostTotal = Math.max(0, ds.hardCost * lots + roadDeltaLf * 42);
  const sellFactor = 1 - ds.sellingCostPct / 100;
  const netRev = ds.lotPrice * lots * sellFactor;
  const profit = netRev - ds.bid - hardCostTotal;
  const basis = Math.max(ds.bid + hardCostTotal, 1);
  const roiPct = (profit / basis) * 100;
  return { hasManual, lots, roadLf, hardCostTotal, profit, roiPct };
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

function drawSiteCanvas(ds, roleCfg) {
  const canvas = document.getElementById("site-canvas");
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  if (activeAltitude === "45000ft") {
    ctx.fillStyle = "#eef2ec";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#111827";
    ctx.font = "600 13px Inter, sans-serif";
    ctx.fillText("45,000 ft Triad Overview (7-County Default, 100-County Ready)", 18, 28);
    const counties = DEFAULT_SEARCH_SCOPE.countiesDefault;
    counties.forEach((c, idx) => {
      const x = 40 + (idx % 4) * 175;
      const y = 70 + Math.floor(idx / 4) * 115;
      const isSelected = c.toLowerCase() === ds.county.toLowerCase();
      ctx.fillStyle = isSelected ? "#1f5c43" : "#ffffff";
      ctx.strokeStyle = "#1f5c43";
      ctx.lineWidth = 1.5;
      ctx.fillRect(x, y, 150, 74);
      ctx.strokeRect(x, y, 150, 74);
      ctx.fillStyle = isSelected ? "#ffffff" : "#111827";
      ctx.font = "600 12px Inter, sans-serif";
      ctx.fillText(c, x + 12, y + 28);
      ctx.font = "11px Inter, sans-serif";
      ctx.fillText(isSelected ? "Active Deal Scope" : "1.0-30.0 ac Default", x + 12, y + 50);
    });
    return;
  }

  // Parcel boundary (500ft / 5000ft bird's-eye canvas)
  const px = 42, py = 36, pw = w - 84, ph = h - 72;
  ctx.fillStyle = activeAltitude === "5000ft" ? "#e5ece6" : "#f7f9f6";
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 2;
  ctx.fillRect(px, py, pw, ph);
  ctx.strokeRect(px, py, pw, ph);

  // Road frontage strip at bottom
  ctx.fillStyle = "#64748b";
  ctx.fillRect(px, py + ph - 20, pw, 20);
  ctx.fillStyle = "#ffffff";
  ctx.font = "11px Inter, sans-serif";
  ctx.fillText(`Frontage / Access: ${ds.accessType} | ROW Guardrail: ${ds.guardrails.rowWidthFt} ft`, px + 10, py + ph - 6);

  // Auto-optimized lots + conceptual septic + 100% repair zones
  const auto = ds.autoLayout || computeAutoLayout(ds);
  const cols = Math.max(1, Math.min(ds.lots, 6));
  const lotW = (pw - 24) / cols;
  for (let i = 0; i < cols; i++) {
    const lx = px + 12 + i * lotW;
    const ly = py + 16;
    const lh = ph - 54;
    ctx.strokeStyle = "#1f5c43";
    ctx.lineWidth = 1.2;
    ctx.strokeRect(lx, ly, lotW - 6, lh);

    // Primary septic zone (amber)
    ctx.fillStyle = "rgba(180, 83, 9, 0.18)";
    ctx.fillRect(lx + 8, ly + 12, lotW - 22, 34);
    // Repair area zone (slate blue)
    ctx.fillStyle = "rgba(30, 64, 175, 0.15)";
    ctx.fillRect(lx + 8, ly + 52, lotW - 22, 26);

    ctx.fillStyle = "#111827";
    ctx.font = "10px Inter, sans-serif";
    ctx.fillText(`Lot ${i + 1}`, lx + 10, ly + 106);
    ctx.fillText(`Septic+Rep(${ds.guardrails.repairMult}x)`, lx + 10, ly + 42);
  }

  // Manual spline/road overlay
  const pts = ds.manualRoadPoints || [];
  if (pts.length > 0) {
    ctx.strokeStyle = "#b91c1c";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
  }

  ctx.fillStyle = "#111827";
  ctx.font = "600 11px Inter, sans-serif";
  ctx.fillText(
    `Mode: ${activeMode} | Auto Lots: ${auto.lots} | Auto Road: ${auto.roadLf} LF | Manual Pts: ${pts.length}` +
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
    "guard-repair-mult": ds.guardrails.repairMult, "guard-margin-floor": ds.guardrails.marginFloorPct
  };
  Object.entries(map).forEach(([id, val]) => { document.getElementById(id).value = val; });
  document.getElementById("ag-rezoning").checked = ds.agOn;
  document.getElementById("human-verify").checked = ds.humanVerified;

  document.getElementById("survey-acres").value = ds.acres;
  document.getElementById("survey-lots").value = ds.lots;
  document.getElementById("survey-months").value = 0;
  document.getElementById("survey-hc-delta").value = 0;
  document.getElementById("survey-note").value = ds.lastSurveyNote || "";

  document.getElementById("comp-list").innerHTML = (ds.comps || []).map((c) =>
    `<li>${c.note} - ${fmt(c.price)}</li>`
  ).join("");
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
  ds.autoLayout = computeAutoLayout(ds);
}

function render() {
  const ds = getDealState(activeDeal);
  const editable = canEdit();
  const approver = canApproveStage();

  ["lot-price", "hard-cost", "debt-ir", "land-bid", "county-override", "acres-override", "lots-override",
   "sell-cost-override", "ltc-override", "hold-override", "amort-override", "exclude-override",
   "ag-rezoning", "human-verify", "reset-btn", "apply-survey-btn", "revert-survey-btn",
   "access-type", "dom-days", "seller-note", "dd-date", "perc-status", "em-amount", "add-comp-btn",
   "guard-row", "guard-grade", "guard-min-lot", "guard-setback", "guard-repair-mult", "guard-margin-floor",
   "auto-optimize-btn", "snap-auto-btn", "clear-roads-btn"].forEach((id) => {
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

  const auto = ds.autoLayout;
  const man = computeManualMetrics(ds);
  const autoHardTotal = ds.hardCost * auto.lots;
  const autoNetRev = ds.lotPrice * auto.lots * (1 - ds.sellingCostPct / 100);
  const autoProfit = autoNetRev - ds.bid - autoHardTotal;
  const autoRoi = (autoProfit / Math.max(ds.bid + autoHardTotal, 1)) * 100;

  const cmpBody = document.getElementById("layout-compare-rows");
  if (!roleCfg.showFinancials) {
    cmpBody.innerHTML = `<tr><td>Auto-Optimize</td><td>${auto.lots}</td><td>${auto.roadLf}</td><td>REDACTED</td><td>REDACTED</td><td>REDACTED</td></tr>
      <tr><td>Manual Sandbox</td><td>${man.lots}</td><td>${man.roadLf}</td><td>REDACTED</td><td>REDACTED</td><td>REDACTED</td></tr>`;
  } else {
    cmpBody.innerHTML = `<tr><td>Auto-Optimize</td><td>${auto.lots}</td><td>${auto.roadLf}</td><td>${fmt(autoHardTotal)}</td><td>${fmt(autoProfit)}</td><td>${autoRoi.toFixed(1)}%</td></tr>
      <tr><td>Manual Sandbox</td><td>${man.lots}</td><td>${man.roadLf}</td><td>${fmt(man.hardCostTotal)}</td><td>${fmt(man.profit)}</td><td>${man.roiPct.toFixed(1)}%</td></tr>`;
  }

  const company = document.getElementById("company-name").value.trim() || "Company Workspace";
  const inTriadDefault = DEFAULT_SEARCH_SCOPE.countiesDefault.some((c) => c.toLowerCase() === ds.county.toLowerCase());
  const snaps = snapshotsByDeal[activeDeal.id] || [];
  const base = model.rows[0];
  const marginPct = (base.profit / Math.max(base.netRev, 1)) * 100;

  document.getElementById("map-header").innerHTML =
    `<strong>${activeDeal.name}</strong> (${ds.county} Co. | ${ds.acres.toFixed(1)} ac | ${company} | ${inTriadDefault ? "Triad Default" : "NC Statewide"})`;

  document.getElementById("map-stamps").innerHTML =
    `<span>Illustrative Concept Only - Not a Survey</span>
     <span>Conceptual Soil Probability Only - Requires Licensed NC Soil Scientist Perc &amp; County EHS Permit</span>
     <span>Snapshots: ${snaps.length} | Gate: ${stageName}</span>`;

  document.getElementById("guardrail-audit").textContent =
    `Net Usable Est: ${auto.netAcres.toFixed(2)} ac | Setback: ${ds.guardrails.setbackFt} ft | Max Grade: ${ds.guardrails.maxGradePct}% | ` +
    `Margin vs. Floor (${ds.guardrails.marginFloorPct}%): ${marginPct.toFixed(1)}%`;

  drawSiteCanvas(ds, roleCfg);

  document.getElementById("hbu-gate").innerHTML = `
    <li>Legally Permissible: ${ds.agOn ? "Rezoning track active (+6 mo carry)" : "Verify UDO, covenants, and county overrides"}</li>
    <li>Physically Possible: ${ds.accessType} | Perc: ${ds.percStatus || "Pending"}</li>
    <li>Financially Feasible: Target ${ds.guardrails.marginFloorPct}%+ margin, DSCR &gt;= 1.25x, positive leverage vs. ${ds.debtIr.toFixed(2)}% debt</li>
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

document.getElementById("altitude-select").addEventListener("change", (e) => {
  activeAltitude = e.target.value;
  render();
});

const canvas = document.getElementById("site-canvas");
function canvasPt(evt) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((evt.clientX - rect.left) / rect.width) * canvas.width,
    y: ((evt.clientY - rect.top) / rect.height) * canvas.height
  };
}
canvas.addEventListener("mousedown", (evt) => {
  if (!canEdit() || activeMode !== "Manual Sandbox" || activeAltitude === "45000ft") return;
  isDrawingRoad = true;
  const ds = getDealState(activeDeal);
  ds.manualRoadPoints.push(canvasPt(evt));
  render();
});
canvas.addEventListener("mousemove", (evt) => {
  if (!isDrawingRoad) return;
  const ds = getDealState(activeDeal);
  const pt = canvasPt(evt);
  const last = ds.manualRoadPoints[ds.manualRoadPoints.length - 1];
  if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) > 12) {
    ds.manualRoadPoints.push(pt);
    render();
  }
});
window.addEventListener("mouseup", () => { isDrawingRoad = false; });

document.getElementById("auto-optimize-btn").addEventListener("click", () => {
  const ds = getDealState(activeDeal);
  ds.autoLayout = computeAutoLayout(ds);
  ds.lots = ds.autoLayout.lots;
  syncInputsFromState(ds);
  render();
});

document.getElementById("snap-auto-btn").addEventListener("click", () => {
  const ds = getDealState(activeDeal);
  ds.manualRoadPoints = [];
  ds.autoLayout = computeAutoLayout(ds);
  ds.lots = ds.autoLayout.lots;
  syncInputsFromState(ds);
  render();
});

document.getElementById("clear-roads-btn").addEventListener("click", () => {
  const ds = getDealState(activeDeal);
  ds.manualRoadPoints = [];
  render();
});

["lot-price", "hard-cost", "debt-ir", "land-bid", "county-override", "acres-override", "lots-override",
 "sell-cost-override", "ltc-override", "hold-override", "amort-override", "exclude-override",
 "ag-rezoning", "human-verify", "access-type", "dom-days", "seller-note", "dd-date", "perc-status", "em-amount",
 "guard-row", "guard-grade", "guard-min-lot", "guard-setback", "guard-repair-mult", "guard-margin-floor"].forEach((id) => {
  document.getElementById(id).addEventListener("input", () => {
    readInputsIntoState(getDealState(activeDeal));
    render();
  });
});

document.getElementById("access-level").addEventListener("change", render);
document.getElementById("company-name").addEventListener("input", render);

document.getElementById("add-comp-btn").addEventListener("click", () => {
  const ds = getDealState(activeDeal);
  const note = document.getElementById("comp-note").value.trim();
  const price = Number(document.getElementById("comp-price").value) || 0;
  if (!note) return;
  ds.comps.push({ note, price });
  document.getElementById("comp-note").value = "";
  document.getElementById("comp-price").value = "";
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

  const oldAcres = ds.acres;
  const oldLots = ds.lots;
  ds.acres = Math.max(0.1, Number(document.getElementById("survey-acres").value) || ds.acres);
  ds.lots = Math.max(1, Math.round(Number(document.getElementById("survey-lots").value) || ds.lots));
  ds.holdMonths = Math.max(1, ds.holdMonths + (Number(document.getElementById("survey-months").value) || 0));
  ds.hardCost = Math.max(0, ds.hardCost + (Number(document.getElementById("survey-hc-delta").value) || 0));
  ds.lastSurveyNote = document.getElementById("survey-note").value.trim();
  ds.autoLayout = computeAutoLayout(ds);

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

document.getElementById("export-packet-btn").addEventListener("click", () => {
  const ds = getDealState(activeDeal);
  const roleCfg = ROLES[activeRole];
  const model = scoreDeal(activeDeal, ds, ds.bid);
  const base = model.rows[0];
  const company = document.getElementById("company-name").value.trim() || "The Kiger Organization";

  const lines = [
    `${company} | ${activeRole} Packet`,
    `Parcel: ${activeDeal.name} (${ds.county} Co., ${ds.acres.toFixed(1)} ac, ${ds.lots} lots)`,
    `Stage: ${STAGES[ds.stageIndex]} | Access: ${ds.accessType} | DOM: ${ds.dom}d`,
    `DD Date: ${ds.ddDate || "TBD"} | Perc: ${ds.percStatus || "Pending"} | EM: ${fmt(ds.emAmount)}`,
    roleCfg.showFinancials
      ? `Base Net Rev: ${fmt(base.netRev)} | All-In: ${fmt(base.allIn)} | Profit: ${fmt(base.profit)} | DSCR: ${base.dscr.toFixed(2)}x`
      : "Financials: REDACTED FOR ROLE",
    "Stamp: Illustrative Concept Only - Not a Survey",
    "Soil Stamp: Conceptual Soil Probability Only - Requires Licensed NC Soil Scientist Perc & County EHS Permit"
  ];
  document.getElementById("packet-output").textContent = lines.join("\n");
});

document.getElementById("print-packet-btn").addEventListener("click", () => window.print());

document.querySelector('[data-role="Developer"]').classList.add("active");
document.querySelector('[data-mode="Auto-Optimize"]').classList.add("active");
selectDeal(DEALS[0]);
