import {
  computeAllInCost,
  computeWaterfall,
  solveMaxLandPrice,
  type UnderwriteInput,
} from "../calc/engine";

interface ScenariosPanelProps {
  baseInput: UnderwriteInput;
}

interface CaseDef {
  id: "downside" | "base" | "upside";
  label: string;
  revenueMult: number;
  hardCostMult: number;
  holdDeltaMonths: number;
}

const CASES: CaseDef[] = [
  { id: "downside", label: "Downside", revenueMult: 0.9, hardCostMult: 1.12, holdDeltaMonths: 6 },
  { id: "base", label: "Base", revenueMult: 1.0, hardCostMult: 1.0, holdDeltaMonths: 0 },
  { id: "upside", label: "Upside", revenueMult: 1.05, hardCostMult: 0.95, holdDeltaMonths: -3 },
];

function fmtMoney(val: number): string {
  const sign = val < 0 ? "-" : "";
  return `${sign}$${Math.abs(Math.round(val)).toLocaleString()}`;
}

export function ScenariosPanel({ baseInput }: ScenariosPanelProps) {
  const rows = CASES.map((c) => {
    const holdMonths = Math.max(1, baseInput.holdMonths + c.holdDeltaMonths);
    const scenarioInput: UnderwriteInput = {
      ...baseInput,
      grossExitRevenue: baseInput.grossExitRevenue * c.revenueMult,
      hardCost: baseInput.hardCost * c.hardCostMult,
      holdMonths,
      waterfall: {
        ...baseInput.waterfall,
        holdYears: holdMonths / 12,
      },
    };
    const res = computeAllInCost(scenarioInput);
    const maxLand = solveMaxLandPrice(scenarioInput);
    const wf = computeWaterfall(res.equityRequired, res.netProfit, scenarioInput.waterfall);
    return { c, res, maxLand, wf };
  });

  return (
    <section
      style={{
        background: "var(--panel)",
        border: "1px solid var(--border)",
        borderRadius: 12,
        padding: 20,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 14 }}>
        <h2 style={{ margin: 0, fontSize: 17 }}>3-Scenario Profitability Matrix</h2>
        <span style={{ fontSize: 12, color: "var(--muted)" }}>
          Derived from active org defaults + deal overrides
        </span>
      </div>

      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
          <thead>
            <tr style={{ borderBottom: "1px solid var(--border)", textAlign: "left", color: "var(--muted)" }}>
              <th style={{ padding: "10px 8px" }}>Scenario</th>
              <th style={{ padding: "10px 8px" }}>All-In Cost</th>
              <th style={{ padding: "10px 8px" }}>Net Profit</th>
              <th style={{ padding: "10px 8px" }}>Margin</th>
              <th style={{ padding: "10px 8px" }}>Max Land</th>
              <th style={{ padding: "10px 8px" }}>LP Dist.</th>
              <th style={{ padding: "10px 8px" }}>GP Dist.</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ c, res, maxLand, wf }) => (
              <tr key={c.id} style={{ borderBottom: "1px solid var(--border)" }}>
                <td style={{ padding: "12px 8px", fontWeight: 600 }}>{c.label}</td>
                <td style={{ padding: "12px 8px" }}>{fmtMoney(res.allInCost)}</td>
                <td style={{ padding: "12px 8px" }}>{fmtMoney(res.netProfit)}</td>
                <td style={{ padding: "12px 8px" }}>{res.marginPct.toFixed(1)}%</td>
                <td style={{ padding: "12px 8px" }}>{fmtMoney(maxLand)}</td>
                <td style={{ padding: "12px 8px" }}>{fmtMoney(wf.lpDistribution)}</td>
                <td style={{ padding: "12px 8px" }}>{fmtMoney(wf.gpDistribution)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
