const DEALS = [
  { id: "doral", name: "0 Doral Dr, Tobaccoville", county: "Forsyth", zoning: "RS/AG", lots: 5, lotPrice: 72000, hardCost: 24000, debtIr: 8.5, bid: 140000, ask: 189000, agOdds: "Moderate", rule: "Verify Minor vs. Major subdivision cap, ROW width, and Will-Serve water." },
  { id: "pine", name: "3247 Pine Brook Ln, Greensboro", county: "Guilford", zoning: "AG", lots: 6, lotPrice: 78000, hardCost: 28000, debtIr: 8.5, bid: 185000, ask: 270000, agOdds: "Low to Moderate", rule: "Confirm recorded plat history, watershed rules, and septic repair zones." },
  { id: "stoney", name: "Stoney Creek Church Rd, Burlington", county: "Alamance", zoning: "AG", lots: 5, lotPrice: 70000, hardCost: 25000, debtIr: 8.5, bid: 131000, ask: 199900, agOdds: "Moderate", rule: "Check county ETJ rules, NCDOT driveway sight distance, and soil auger plan." }
];

const ROLES = {
  Developer: "Full Residual Land Model, 3 scenarios, leverage gate, broker notes.",
  Mason: "Phase 1-5 plan, road/pipe LF, soil/rock flags (IRR hidden).",
  Lender: "Collateral value, LTC sizing, stress survival, flood/wetland status.",
  LP: "Capital stack, net profit, promote split, submarket catalysts.",
  Subcontractor: "Road/pipe LF, contours, clearing bounds, culverts (all financials hidden)."
};

const MODES = ["Auto-Optimize", "Manual Sandbox"];
let activeDeal = DEALS[0];
let activeRole = "Developer";
let activeMode = "Auto-Optimize";

const fmt = (n) => "$" + Math.round(n).toLocaleString();

function render() {
  const agOn = document.getElementById("ag-rezoning").checked;
  const lotPrice = Number(document.getElementById("lot-price").value);
  const hardCost = Number(document.getElementById("hard-cost").value);
  const debtIr = Number(document.getElementById("debt-ir").value);
  const bid = Number(document.getElementById("land-bid").value);

  document.getElementById("lot-price-val").textContent = fmt(lotPrice);
  document.getElementById("hard-cost-val").textContent = fmt(hardCost);
  document.getElementById("debt-ir-val").textContent = debtIr.toFixed(2) + "%";
  document.getElementById("land-bid-val").textContent = fmt(bid);

  const rezoningAdd = agOn ? 24000 + activeDeal.lots * 1200 : 0;
  const scenarios = [
    ["Base", lotPrice, hardCost, bid],
    ["Downside", lotPrice * 0.9, hardCost * 1.15, bid],
    ["Seller Ask", lotPrice, hardCost, activeDeal.ask]
  ];

  document.getElementById("pro-forma-rows").innerHTML = scenarios.map(([label, lp, hc, land]) => {
    const netRev = lp * activeDeal.lots * 0.93;
    const allIn = land + hc * activeDeal.lots + rezoningAdd;
    const profit = netRev - allIn;
    const unlevIrr = (profit / Math.max(allIn, 1)) * 100 * 1.4;
    const lev = unlevIrr > debtIr
      ? '<span class="pos">POS</span>'
      : '<span class="neg">NEG</span>';
    return `<tr><td>${label}</td><td>${fmt(netRev)}</td><td>${fmt(allIn)}</td><td>${fmt(profit)}</td><td>${lev}</td></tr>`;
  }).join("");

  document.getElementById("map-stage").innerHTML = `
    <div><strong>${activeDeal.name}</strong> (${activeDeal.county} Co. | Zoning: ${activeDeal.zoning})</div>
    <div>Mode: <strong>${activeMode}</strong> | Target Lots: <strong>${activeDeal.lots}</strong> | AG Rezoning Odds: <strong>${activeDeal.agOdds}</strong></div>
    <div>Septic Note: Conceptual Soil Probability Only - Requires Licensed NC Soil Scientist Perc &amp; County EHS Permit</div>
    <div>Map Stamp: Illustrative Concept Only - Not a Survey</div>
  `;

  document.getElementById("hbu-gate").innerHTML = `
    <li>Legally Permissible: ${agOn ? "Rezoning track active (+6 mo carry)" : "Verify UDO and covenants"}</li>
    <li>Physically Possible: Confirm SSURGO drainage, slopes, and buffers</li>
    <li>Financially Feasible: Target 18%+ margin and positive leverage</li>
    <li>Maximally Productive: Compare subdivision vs. estate hold vs. assemblage</li>
  `;

  document.getElementById("role-detail").textContent = ROLES[activeRole];
  document.getElementById("county-rule").textContent = activeDeal.rule;
}

function selectDeal(deal) {
  activeDeal = deal;
  document.getElementById("lot-price").value = deal.lotPrice;
  document.getElementById("hard-cost").value = deal.hardCost;
  document.getElementById("debt-ir").value = deal.debtIr;
  document.getElementById("land-bid").value = deal.bid;
  document.querySelectorAll(".deal").forEach((el) => el.classList.toggle("active", el.dataset.id === deal.id));
  render();
}

document.getElementById("deal-list").innerHTML = DEALS.map((d) =>
  `<div class="deal" data-id="${d.id}"><strong>${d.name}</strong><div class="muted num">Ask ${fmt(d.ask)} | ${d.lots} lots</div></div>`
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
