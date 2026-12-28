import {
  computeAllInCost,
  computeWaterfall,
  solveMaxLandPrice,
  type UnderwriteInput,
} from "../calc/engine";

interface ExportPanelProps {
  dealTitle: string;
  addressOrLink: string;
  orgName: string;
  orgDefaults: UnderwriteInput;
  overrides: Partial<UnderwriteInput>;
  effectiveInput: UnderwriteInput;
}

const CASES = [
  { id: "downside", label: "Downside", revenueMult: 0.9, hardCostMult: 1.12, holdDeltaMonths: 6 },
  { id: "base", label: "Base", revenueMult: 1.0, hardCostMult: 1.0, holdDeltaMonths: 0 },
  { id: "upside", label: "Upside", revenueMult: 1.05, hardCostMult: 0.95, holdDeltaMonths: -3 },
] as const;

function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "deal"
  );
}

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function ExportPanel({
  dealTitle,
  addressOrLink,
  orgName,
  orgDefaults,
  overrides,
  effectiveInput,
}: ExportPanelProps) {
  const scenarioRows = CASES.map((c) => {
    const holdMonths = Math.max(1, effectiveInput.holdMonths + c.holdDeltaMonths);
    const scenarioInput: UnderwriteInput = {
      ...effectiveInput,
      grossExitRevenue: effectiveInput.grossExitRevenue * c.revenueMult,
      hardCost: effectiveInput.hardCost * c.hardCostMult,
      holdMonths,
      waterfall: {
        ...effectiveInput.waterfall,
        holdYears: holdMonths / 12,
      },
    };
    const res = computeAllInCost(scenarioInput);
    const maxLand = solveMaxLandPrice(scenarioInput);
    const wf = computeWaterfall(res.equityRequired, res.netProfit, scenarioInput.waterfall);
    return {
      scenario: c.label,
      allInCost: Math.round(res.allInCost),
      netProfit: Math.round(res.netProfit),
      marginPct: Number(res.marginPct.toFixed(2)),
      maxLandPrice: Math.round(maxLand),
      equityRequired: Math.round(res.equityRequired),
      lpDistribution: Math.round(wf.lpDistribution),
      gpDistribution: Math.round(wf.gpDistribution),
      holdMonths,
    };
  });

  function handleExportJson() {
    const payload = {
      exportedAt: new Date().toISOString(),
      organization: orgName,
      dealTitle,
      addressOrLink,
      orgDefaults,
      overrides,
      effectiveInput,
      scenarios: scenarioRows,
    };
    downloadFile(
      `${slugify(dealTitle)}-underwriting.json`,
      JSON.stringify(payload, null, 2),
      "application/json"
    );
  }

  function handleExportCsv() {
    const headers = [
      "Scenario",
      "All-In Cost",
      "Net Profit",
      "Margin %",
      "Max Land Price",
      "Equity Required",
      "LP Distribution",
      "GP Distribution",
      "Hold Months",
    ];
    const lines = [
      headers.join(","),
      ...scenarioRows.map((r) =>
        [
          r.scenario,
          r.allInCost,
          r.netProfit,
          r.marginPct,
          r.maxLandPrice,
          r.equityRequired,
          r.lpDistribution,
          r.gpDistribution,
          r.holdMonths,
        ].join(",")
      ),
    ];
    downloadFile(
      `${slugify(dealTitle)}-scenarios.csv`,
      lines.join("\n"),
      "text/csv;charset=utf-8;"
    );
  }

  return (
    <section
      style={{
        background: "var(--panel)",
        border: "1px solid var(--border)",
        borderRadius: 12,
        padding: 20,
        display: "grid",
        gap: 16,
      }}
    >
      <div>
        <h2 style={{ margin: 0, fontSize: 17 }}>Export Underwriting Snapshot</h2>
        <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--muted)" }}>
          Download the active deal assumptions (org defaults + overrides) and the 3-scenario matrix for {dealTitle}.
        </p>
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        <button
          type="button"
          onClick={handleExportCsv}
          style={{
            padding: "10px 16px",
            borderRadius: 8,
            border: "none",
            background: "var(--accent)",
            color: "var(--accent-text)",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Download Scenarios CSV
        </button>
        <button
          type="button"
          onClick={handleExportJson}
          style={{
            padding: "10px 16px",
            borderRadius: 8,
            border: "1px solid var(--border)",
            background: "var(--panel-2)",
            color: "var(--text)",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Download Full Deal JSON
        </button>
      </div>

      <div
        style={{
          fontSize: 12,
          color: "var(--muted)",
          padding: 12,
          borderRadius: 8,
          background: "var(--panel-2)",
          border: "1px solid var(--border)",
        }}
      >
        Includes: Organization ({orgName}), Deal ({dealTitle}), Address/Link ({addressOrLink || "None"}), {Object.keys(overrides).length} deal overrides, and Downside / Base / Upside returns.
      </div>
    </section>
  );
}
