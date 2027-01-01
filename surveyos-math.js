(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.SurveyOSMath = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function num(v, fallback = 0) {
    const n = Number(String(v ?? "").replace(/[^0-9.-]/g, ""));
    return Number.isFinite(n) ? n : fallback;
  }

  function compute(input = {}) {
    const rawParcels = Array.isArray(input.parcels) ? input.parcels : [];
    const askingPrice = Math.max(0, num(input.askingPrice));
    const closingPct = Math.max(0, num(input.closingPct));
    const totalRoadCost = Math.max(0, num(input.totalRoadCost));
    const defaultUtil = Math.max(0, num(input.defaultUtil));
    const softPct = Math.max(0, num(input.softPct));
    const ltcPct = Math.max(0, num(input.ltcPct));
    const ratePct = Math.max(0, num(input.ratePct));
    const holdYears = Math.max(0, num(input.holdMonths)) / 12;
    const sellPct = Math.max(0, num(input.sellPct));
    const compPerAc = Math.max(0, num(input.compPerAc, 185000));
    const nbhdMult = 1 + num(input.nbhdAdjPct) / 100;

    const totalAcresRaw = rawParcels.reduce((sum, p) => sum + Math.max(0, num(p.acres)), 0);
    const count = rawParcels.length;
    const totalLandBasis = askingPrice * (1 + closingPct);

    let sumLand = 0;
    let sumRoad = 0;
    let sumUtil = 0;
    let sumHard = 0;
    let sumSoft = 0;
    let sumCarry = 0;
    let sumDev = 0;
    let sumExit = 0;
    let sumSellCost = 0;

    const parcels = rawParcels.map((p, idx) => {
      const acres = Math.max(0, num(p.acres));
      const sharePct = totalAcresRaw > 0 ? acres / totalAcresRaw : (count > 0 ? 1 / count : 0);
      const landShare = Math.round(totalLandBasis * sharePct);
      const roadShare = Math.round(totalRoadCost * sharePct);
      const extraCost = Math.max(0, num(p.extraCost !== undefined ? p.extraCost : defaultUtil));
      const hardCost = roadShare + extraCost;
      const softCost = Math.round(hardCost * softPct);
      const preCarry = landShare + hardCost + softCost;
      const carryCost = Math.round(preCarry * ltcPct * ratePct * holdYears * 0.5);
      const totalDev = preCarry + carryCost;

      const adjMult = num(p.adjMult, 1) || 1;
      const impliedExit = Math.round(acres * compPerAc * nbhdMult * adjMult);
      const exitVal = p.exitLocked ? Math.max(0, num(p.exitPrice, impliedExit)) : impliedExit;
      const sellCost = Math.round(exitVal * sellPct);
      const netProfit = exitVal - sellCost - totalDev;

      sumLand += landShare;
      sumRoad += roadShare;
      sumUtil += extraCost;
      sumHard += hardCost;
      sumSoft += softCost;
      sumCarry += carryCost;
      sumDev += totalDev;
      sumExit += exitVal;
      sumSellCost += sellCost;

      return {
        index: idx,
        name: String(p.name || "Parcel " + (idx + 1)),
        acres,
        sharePct,
        landShare,
        roadShare,
        extraCost,
        hardCost,
        softCost,
        carryCost,
        totalDev,
        exitVal,
        sellCost,
        netProfit
      };
    });

    const totalAcres = Number(totalAcresRaw.toFixed(2));
    const netProfit = sumExit - sumSellCost - sumDev;

    return {
      parcelCount: count,
      totalAcres,
      askingPrice,
      totalLand: sumLand,
      totalRoad: sumRoad,
      totalUtil: sumUtil,
      totalHard: sumHard,
      totalSoft: sumSoft,
      totalCarry: sumCarry,
      totalDev: sumDev,
      totalExit: sumExit,
      totalSellCost: sumSellCost,
      netProfit,
      parcels
    };
  }

  return { compute };
});
