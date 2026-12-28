import area from "@turf/area";
import type { Polygon, MultiPolygon } from "geojson";

export type ProvenanceSource = "measured" | "quoted" | "assumed" | "default";
export type CapitalStructure = "solo" | "debt_equity" | "jv_lp_gp" | "seller_carry";

export interface WaterfallConfig {
  structure: CapitalStructure;
  lpEquityPct: number;
  prefRatePct: number;
  gpPromotePct: number;
  gpEarnsPref: boolean;
  holdYears: number;
}

export interface UnderwriteInput {
  landCost: number;
  closingCost: number;
  softCost: number;
  hardCost: number;
  contingencyPct: number;
  annualTax: number;
  fees: number;
  ltcPct: number;
  debtRatePct: number;
  holdMonths: number;
  grossExitRevenue: number;
  sellingFrictionPct: number;
  targetMarginPct: number;
  waterfall: WaterfallConfig;
}

export function geodesicAcres(geometry: Polygon | MultiPolygon): number {
  const sqMeters = area(geometry);
  return sqMeters * 0.0002471053814671653;
}

export function computeAllInCost(input: UnderwriteInput) {
  const contingency = input.hardCost * (input.contingencyPct / 100);
  const hardTotal = input.hardCost + contingency;
  const years = Math.max(0, input.holdMonths / 12);
  const loanAmount = (input.landCost + hardTotal) * (input.ltcPct / 100);
  const interestCarry = loanAmount * (input.debtRatePct / 100) * years;
  const taxesCarry = input.annualTax * years;
  const allInCost =
    input.landCost +
    input.closingCost +
    input.softCost +
    hardTotal +
    taxesCarry +
    interestCarry +
    input.fees;

  const netRevenue = input.grossExitRevenue * (1 - input.sellingFrictionPct / 100);
  const netProfit = netRevenue - allInCost;
  const marginPct = netRevenue > 0 ? (netProfit / netRevenue) * 100 : 0;
  const equityRequired = Math.max(0, allInCost - loanAmount);

  return {
    contingency,
    hardTotal,
    loanAmount,
    interestCarry,
    taxesCarry,
    allInCost,
    netRevenue,
    netProfit,
    marginPct,
    equityRequired,
  };
}

export function solveMaxLandPrice(input: UnderwriteInput): number {
  const netRevenue = input.grossExitRevenue * (1 - input.sellingFrictionPct / 100);
  const targetProfit = netRevenue * (input.targetMarginPct / 100);
  const years = Math.max(0, input.holdMonths / 12);
  const ltc = input.ltcPct / 100;
  const rate = input.debtRatePct / 100;
  const hardTotal = input.hardCost * (1 + input.contingencyPct / 100);

  const landMultiplier = 1 + ltc * rate * years;
  const fixedCosts =
    input.closingCost +
    input.softCost +
    hardTotal +
    input.annualTax * years +
    input.fees +
    hardTotal * ltc * rate * years;

  return Math.max(0, (netRevenue - targetProfit - fixedCosts) / landMultiplier);
}

export function computeWaterfall(
  totalEquity: number,
  netProfit: number,
  cfg: WaterfallConfig
) {
  if (cfg.structure !== "jv_lp_gp") {
    const ending = Math.max(0, totalEquity + netProfit);
    return {
      lpDistribution: ending,
      gpDistribution: 0,
      lpOwedBalance: Math.max(0, totalEquity - ending),
      gpOwedBalance: 0,
    };
  }

  const lpShare = Math.min(1, Math.max(0, cfg.lpEquityPct / 100));
  const gpShare = 1 - lpShare;
  const lpEquity = totalEquity * lpShare;
  const gpEquity = totalEquity * gpShare;

  if (netProfit < 0) {
    const totalLoss = Math.abs(netProfit);
    if (totalLoss >= totalEquity) {
      return {
        lpDistribution: 0,
        gpDistribution: 0,
        lpOwedBalance: lpEquity,
        gpOwedBalance: gpEquity,
      };
    }
    const lpLoss = totalLoss * lpShare;
    const gpLoss = totalLoss * gpShare;
    const lpEnd = lpEquity - lpLoss;
    const gpEnd = gpEquity - gpLoss;
    return {
      lpDistribution: lpEnd,
      gpDistribution: gpEnd,
      lpOwedBalance: lpEquity - lpEnd,
      gpOwedBalance: gpEquity - gpEnd,
    };
  }

  const prefRate = cfg.prefRatePct / 100;
  const lpPref = lpEquity * prefRate * cfg.holdYears;
  const gpPref = cfg.gpEarnsPref ? gpEquity * prefRate * cfg.holdYears : 0;

  let remainingProfit = netProfit;
  const lpPrefPaid = Math.min(remainingProfit, lpPref);
  remainingProfit -= lpPrefPaid;

  const gpPrefPaid = Math.min(remainingProfit, gpPref);
  remainingProfit -= gpPrefPaid;

  const promoteShare = Math.min(1, Math.max(0, cfg.gpPromotePct / 100));
  const gpPromote = remainingProfit * promoteShare;
  const poolAfterPromote = remainingProfit - gpPromote;

  const lpDistribution = lpEquity + lpPrefPaid + poolAfterPromote * lpShare;
  const gpDistribution = gpEquity + gpPrefPaid + gpPromote + poolAfterPromote * gpShare;

  return {
    lpDistribution,
    gpDistribution,
    lpOwedBalance: 0,
    gpOwedBalance: 0,
  };
}
