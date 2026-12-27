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
  Developer: {
    summary: "Full Residual Land Model, 3 scenarios, DSCR/debt yield, leverage gate, broker notes.",
    showFinancials: true
  },
  Mason: {
    summary: "Phase 1-5 plan, road/pipe LF, soil/rock flags (IRR and debt terms hidden).",
    showFinancials: false
  },
  Lender: {
    summary: "Collateral value, LTC sizing, DSCR, debt yield, stress survival, flood/wetland status.",
    showFinancials: true
  },
  LP: {
    summary: "Capital stack, net profit, promote split, cash-on-cash, submarket catalysts.",
    showFinancials: true
  },
  Subcontractor: {
    summary: "Road/pipe LF, contours, clearing bounds, culverts (all financials hidden).",
    showFinancials: false
  }
};

const MODES = ["Auto-Optimize", "Manual Sandbox"];
let activeDeal = DEALS[0];
let activeRole = "Developer";
let activeMode = "Auto-Optimize";

const fmt = (n) => "$" + Math.round(n).toLocaleString();

function ensureOverrideControls() {
  const rightPanel = document.querySelectorAll("aside.panel")[1];
  if (!rightPanel || document.getElementById("team-overrides")) return;

  const box = document.createElement("div");
  box.id = "team-overrides";
  box.className = "card";
  box.innerHTML = `
    <strong>Team Defaults (Editable Statewide)</strong>
    <label class="slider">County <input id="county-override" type="text" /></label>
    <label class="slider">Acres <input id="acres-override" type="number" step="0.1" min="0.1" /></label>
    <label class="slider">Lots <input id="lots-override" type="number" step="1" min="1" /></label>
    <label class="slider">Sell Cost (%) <input id="sell-cost-override" type="number" step="0.25" min="0" max="20" /></label>
    <label class="slider">LTC (%) <input id="ltc-override" type="number" step="1" min="0" max="100" /></label>
    <label class="slider">Hold (Mo) <input id="hold-override" type="number" step="1" min="1" max="120" /></label>
    <label class="slider">Amort (Yr) <input id="amort-override" type="number" step="1" min="5" max="40" /></label>
    <label class="slider">Exclude (Opt) <input id="exclude-override" type="text" /></label>
  `;
  const tableEl = document.getElementById("pro-forma-rows").closest("table");
  rightPanel.insertBefore(box, tableEl);

  ["county-override", "acres-override", "lots-override", "sell-cost-override", "ltc-override", "hold-override", "amort-override", "exclude-override"]
    .forEach((id) => document.getElementById(id).addEventListener("input", render));
}

// BUSI 585 amortization and cumulative interest helper (mirrors CUMIPMT over a window)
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
    if (period >= startPeriod) {
      cumInterest += interest;
    }
    bal = Math.max(bal - principalPaid, 0);
  }
  return { payment, annualDebtService: payment * 12, cumInterest };
}

function getCurrentInputs() {
  return {
    county: document.getElementById("county-override").value.trim() || activeDeal.county,
    acres: Math.max(0.1, Number(document.getElementById("acres-override").value) || activeDeal.acres),
    lots: Math.max(1, Math.round(Number(document.getElementById("lots-override").value) || activeDeal.lots)),
    sellingCostPct: Math.max(0, Number(document.getElementById("sell-cost-override").value) || 0) / 100,
    ltc: Math.max(0, Math.min(100, Number(document.getElementById("ltc-override").value) || 0)) / 100,
    holdMonths: Math.max(1, Math.round(Number(document.getElementById("hold-override").value) || activeDeal.holdMonths)),
    amortYears: Math.max(1, Math.round(Number(document.getElementById("amort-override").value) || activeDeal.amortYears)),
    excludedText: document.getElementById("exclude-override").value.trim()
  };
}

function scoreDeal(deal, inputs, agOn, lotPrice, hardCost, debtIr, bid) {
  const effectiveHoldMonths = inputs.holdMonths + (agOn ? 6 : 0);
  const agSoftCosts = agOn ? 24000 + inputs.lots * 1200 : 0;

  const scenarios = [
    ["Base", lotPrice, hardCost, bid],
    ["Downside", lotPrice * 0.9, hardCost * 1.15, bid],
    ["Seller Ask", lotPrice, hardCost, deal.ask]
  ];

  const rows = scenarios.map(([label, lp, hc, land]) => {
    const sNetRev = lp * inputs.lots * (1 - inputs.sellingCostPct);
    const sHard = hc * inputs.lots;
    const basisBeforeCarry = land + sHard + (agOn ? agSoftCosts : 0);
    const loanAmount = basisBeforeCarry * inputs.ltc;
    const equityInitial = Math.max(basisBeforeCarry - loanAmount, 1);

    const debt = calcDebtMetrics(loanAmount, debtIr, inputs.amortYears, 1, 12);
    const carryInterest = debt.cumInterest * (effectiveHoldMonths / 12);
    const allIn = basisBeforeCarry + carryInterest;
    const profit = sNetRev - allIn;

    const holdYears = Math.max(effectiveHoldMonths / 12, 0.5);
    const unlevReturnPct = ((sNetRev - basisBeforeCarry) / Math.max(basisBeforeCarry, 1)) * (100 / holdYears);
    const cashOnCashPct = (profit / equityInitial) * 100;
    const debtYieldPct = loanAmount > 0 ? (profit / loanAmount) * 100 : 0;
    const dscr = debt.annualDebtService > 0 ? (sNetRev / holdYears) / debt.annualDebtService : 0;
    const posLeverage = unlevReturnPct > debtIr && cashOnCashPct >= unlevReturnPct * 0.85;

    return { label, netRev: sNetRev, allIn, profit, unlevReturnPct, cashOnCashPct, debtYieldPct, dscr, posLeverage };
  });

  return { effectiveHoldMonths, rows };
}

function render() {
  ensureOverrideControls();

  const agOn = document.getElementById("ag-rezoning").checked;
  const lotPrice = Number(document.getElementById("lot-price").value);
  const hardCost = Number(document.getElementById("hard-cost").value);
  const debtIr = Number(document.getElementById("debt-ir").value);
  const bid = Number(document.getElementById("land-bid").value);
  const inputs = getCurrentInputs();

  document.getElementById("lot-price-val").textContent = fmt(lotPrice);
  document.getElementById("hard-cost-val").textContent = fmt(hardCost);
  document.getElementById("debt-ir-val").textContent = debtIr.toFixed(2) + "%";
  document.getElementById("land-bid-val").textContent = fmt(bid);

  const model = scoreDeal(activeDeal, inputs, agOn, lotPrice, hardCost, debtIr, bid);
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
        <td>${levBadge} (${r.dscr.toFixed(2)}x)</td>
      </tr>`;
    }).join("");
  }

  const baseRow = model.rows[0];
  const inTriadDefault = DEFAULT_SEARCH_SCOPE.countiesDefault.some(
    (c) => c.toLowerCase() === inputs.county.toLowerCase()
  );
  const scopeTag = inTriadDefault ? "Triad Default" : "NC Statewide Override";

  document.getElementById("map-stage").innerHTML = `
    <div><strong>${activeDeal.name}</strong> (${inputs.county} Co. | ${inputs.acres.toFixed(1)} ac | Zoning: ${activeDeal.zoning})</div>
    <div>Scope: <strong>${scopeTag}</strong> (100-County Ready) | Hold: <strong>${model.effectiveHoldMonths} mo</strong> | Lots: <strong>${inputs.lots}</strong></div>
    ${roleCfg.showFinancials
      ? `<div>BUSI 585 Base Check: Debt Yield <strong>${baseRow.debtYieldPct.toFixed(1)}%</strong> | CoC <strong>${baseRow.cashOnCashPct.toFixed(1)}%</strong> | DSCR <strong>${baseRow.dscr.toFixed(2)}x</strong></div>`
      : `<div>Financials Redacted for <strong>${activeRole}</strong> View</div>`
    }
    <div>Septic Note: Conceptual Soil Probability Only - Requires Licensed NC Soil Scientist Perc &amp; County EHS Permit</div>
    <div>Map Stamp: Illustrative Concept Only - Not a Survey</div>
  `;

  document.getElementById("hbu-gate").innerHTML = `
    <li>Legally Permissible: ${agOn ? "Rezoning track active (+6 mo carry)" : "Verify UDO, covenants, and team county overrides"}</li>
    <li>Physically Possible: Confirm SSURGO drainage, slopes, and buffers</li>
    <li>Financially Feasible: Target 18%+ margin, DSCR &gt;= 1.25x, positive leverage vs. ${debtIr.toFixed(2)}% debt</li>
    <li>Maximally Productive: Compare subdivision vs. estate hold vs. assemblage</li>
  `;

  document.getElementById("role-detail").textContent = roleCfg.summary;
  const exclLabel = inputs.excludedText || DEFAULT_SEARCH_SCOPE.excludedMarketsDefault.join(" and ");
  document.getElementById("county-rule").textContent = `${activeDeal.rule} Default exclusions (editable): ${exclLabel}.`;
}

function selectDeal(deal) {
  ensureOverrideControls();
  activeDeal = deal;
  document.getElementById("lot-price").value = deal.lotPrice;
  document.getElementById("hard-cost").value = deal.hardCost;
  document.getElementById("debt-ir").value = deal.debtIr;
  document.getElementById("land-bid").value = deal.bid;

  document.getElementById("county-override").value = deal.county;
  document.getElementById("acres-override").value = deal.acres;
  document.getElementById("lots-override").value = deal.lots;
  document.getElementById("sell-cost-override").value = deal.sellingCostPct;
  document.getElementById("ltc-override").value = deal.ltc;
  document.getElementById("hold-override").value = deal.holdMonths;
  document.getElementById("amort-override").value = deal.amortYears;
  document.getElementById("exclude-override").value = DEFAULT_SEARCH_SCOPE.excludedMarketsDefault.join(", ");

  document.querySelectorAll(".deal").forEach((el) => el.classList.toggle("active", el.dataset.id === deal.id));
  render();
}

document.getElementById("deal-list").innerHTML = DEALS.map((d) =>
  `<div class="deal" data-id="${d.id}"><strong>${d.name}</strong><div class="muted num">${d.acres.toFixed(1)} ac | Ask ${fmt(d.ask)} | ${d.lots} lots</div></div>`
).join("");
document.querySelectorAll(".deal").forEach((el) =>
  el.addEventListener("click", () => selectDeal(DEALS.find((d) => d.id === el.dataset.id)))
);

document.getElementById("role-tabs").innerHTML = Object.keys(ROLES).map((r) =>
  `<button type="button" data-role="${r}">${r}</button>`
).join("");
document.querySelectorAll("[data-role]").forEach((btn) =>
  btn.addEventListener("click", () => {
    activeRole = btn.dataset.role;
    document.querySelectorAll("[data-role]").forEach((b) => b.classList.toggle("active", b.dataset.role === activeRole));
    render();
  })
);

document.getElementById("mode-tabs").innerHTML = MODES.map((m) =>
  `<button type="button" data-mode="${m}">${m}</button>`
).join("");
document.querySelectorAll("[data-mode]").forEach((btn) =>
  btn.addEventListener("click", () => {
    activeMode = btn.dataset.mode;
    document.querySelectorAll("[data-mode]").forEach((b) => b.classList.toggle("active", b.dataset.mode === activeMode));
    render();
  })
);

["lot-price", "hard-cost", "debt-ir", "land-bid", "ag-rezoning"].forEach((id) =>
  document.getElementById(id).addEventListener("input", render)
);
document.getElementById("reset-btn").addEventListener("click", () => selectDeal(activeDeal));

document.querySelector('[data-role="Developer"]').classList.add("active");
document.querySelector('[data-mode="Auto-Optimize"]').classList.add("active");
selectDeal(DEALS[0]);
