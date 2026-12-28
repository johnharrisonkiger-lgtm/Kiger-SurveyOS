import { describe, expect, it } from "vitest";
import { computeWaterfall, geodesicAcres, solveMaxLandPrice, type UnderwriteInput } from "./engine";

describe("Kiger-SurveyOS calc engine", () => {
  it("computes geodesic acres near 8.9 for the Triad reference square", () => {
    const acres = geodesicAcres({
      type: "Polygon",
      coordinates: [[
        [-80.5, 36.0],
        [-80.498, 36.0],
        [-80.498, 36.0018],
        [-80.5, 36.0018],
        [-80.5, 36.0],
      ]],
    });
    expect(acres).toBeGreaterThan(8.5);
    expect(acres).toBeLessThan(9.3);
  });

  it("allocates losses proportionally to equity with default LP-only pref", () => {
    const res = computeWaterfall(400_000, -100_000, {
      structure: "jv_lp_gp",
      lpEquityPct: 80,
      prefRatePct: 8,
      gpPromotePct: 30,
      gpEarnsPref: false,
      holdYears: 2,
    });
    expect(res.lpDistribution).toBeCloseTo(240_000, 2);
    expect(res.gpDistribution).toBeCloseTo(60_000, 2);
    expect(res.lpOwedBalance).toBeCloseTo(80_000, 2);
    expect(res.gpOwedBalance).toBeCloseTo(20_000, 2);
  });

  it("zeroes distributions when loss exceeds total equity", () => {
    const res = computeWaterfall(400_000, -550_000, {
      structure: "jv_lp_gp",
      lpEquityPct: 80,
      prefRatePct: 8,
      gpPromotePct: 30,
      gpEarnsPref: false,
      holdYears: 2,
    });
    expect(res.lpDistribution).toBe(0);
    expect(res.gpDistribution).toBe(0);
  });

  it("solves positive max land price including interest carry", () => {
    const input: UnderwriteInput = {
      landCost: 250_000,
      closingCost: 15_000,
      softCost: 40_000,
      hardCost: 300_000,
      contingencyPct: 10,
      annualTax: 6_000,
      fees: 10_000,
      ltcPct: 60,
      debtRatePct: 8,
      holdMonths: 18,
      grossExitRevenue: 1_200_000,
      sellingFrictionPct: 6,
      targetMarginPct: 18,
      waterfall: {
        structure: "jv_lp_gp",
        lpEquityPct: 80,
        prefRatePct: 8,
        gpPromotePct: 30,
        gpEarnsPref: false,
        holdYears: 1.5,
      },
    };
    expect(solveMaxLandPrice(input)).toBeGreaterThan(0);
  });
});
