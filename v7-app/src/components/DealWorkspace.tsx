import { useEffect, useState } from "react";
import {
  computeAllInCost,
  computeWaterfall,
  solveMaxLandPrice,
  type UnderwriteInput,
} from "../calc/engine";
import { supabase } from "../lib/supabase";
import { ScenariosPanel } from "./ScenariosPanel";
import { ScopesDrawsPanel } from "./ScopesDrawsPanel";
import { MapPanel } from "./MapPanel";
import { ExportPanel } from "./ExportPanel";
import { CompsPanel } from "./CompsPanel";

type TabId =
  | "Map"
  | "Inputs"
  | "Underwriting"
  | "Comps"
  | "Scenarios"
  | "Scopes & Draws"
  | "Export";

const TABS: TabId[] = [
  "Map",
  "Inputs",
  "Underwriting",
  "Comps",
  "Scenarios",
  "Scopes & Draws",
  "Export",
];

// Deal-specific acquisition costs (like landCost) intentionally default to 0
// so every deal requires an actual land price rather than a hardcoded sample.
const FALLBACK_ORG_DEFAULTS: UnderwriteInput = {
  landCost: 0,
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

interface DealRecord {
  id: string;
  org_id: string;
  title: string;
  address_or_link: string;
  overrides: Partial<UnderwriteInput>;
}

const CURRENCY_KEYS = new Set<keyof UnderwriteInput>([
  "landCost",
  "closingCost",
  "softCost",
  "hardCost",
  "annualTax",
  "fees",
  "grossExitRevenue",
]);

function formatMetricValue(key: keyof UnderwriteInput, val: number): string {
  if (CURRENCY_KEYS.has(key)) return `$${Math.round(val).toLocaleString()}`;
  if (key === "holdMonths") return `${val} mos`;
  return `${val}%`;
}

function formatMoney(val: number): string {
  const sign = val < 0 ? "-" : "";
  return `${sign}$${Math.abs(Math.round(val)).toLocaleString()}`;
}

export function DealWorkspace() {
  const [activeTab, setActiveTab] = useState<TabId>("Underwriting");
  const [userRole, setUserRole] = useState<"owner" | "analyst" | "subcontractor" | null>(null);
  const [orgId, setOrgId] = useState<string | null>(null);
  const [orgName, setOrgName] = useState<string>("Org Defaults");
  const [orgDefaults, setOrgDefaults] = useState<UnderwriteInput>(FALLBACK_ORG_DEFAULTS);

  const [deals, setDeals] = useState<DealRecord[]>([]);
  const [activeDealId, setActiveDealId] = useState<string | null>(null);
  const [dealTitle, setDealTitle] = useState("Untitled Parcel");
  const [addressQuery, setAddressQuery] = useState("");
  const [overrides, setOverrides] = useState<Partial<UnderwriteInput>>({});
  const [statusMsg, setStatusMsg] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function loadWorkspace() {
      const { data: orgRows, error: orgErr } = await supabase
        .from("org_profiles")
        .select("id, name, defaults")
        .limit(1);

      if (cancelled) return;
      if (orgErr || !orgRows || orgRows.length === 0) {
        setStatusMsg("Using local fallback defaults (check org_members owner row in Supabase).");
        return;
      }

      const org = orgRows[0];
      setOrgId(org.id);
      setOrgName(org.name);
      const mergedDefaults: UnderwriteInput = {
        ...FALLBACK_ORG_DEFAULTS,
        ...(org.defaults ?? {}),
        waterfall: {
          ...FALLBACK_ORG_DEFAULTS.waterfall,
          ...((org.defaults as Partial<UnderwriteInput> | undefined)?.waterfall ?? {}),
        },
      };
      setOrgDefaults(mergedDefaults);

      const { data: dealRows, error: dealErr } = await supabase
        .from("deals")
        .select("id, org_id, title, address_or_link, overrides")
        .eq("org_id", org.id)
        .order("updated_at", { ascending: false });

      if (cancelled || dealErr) return;
      const list = (dealRows ?? []) as DealRecord[];
      setDeals(list);
      if (list.length > 0) {
        selectDeal(list[0]);
      }
    }
    loadWorkspace();
    return () => {
      cancelled = true;
    };
  }, []);

  function selectDeal(deal: DealRecord) {
    setActiveDealId(deal.id);
    setDealTitle(deal.title);
    setAddressQuery(deal.address_or_link ?? "");
    setOverrides(deal.overrides ?? {});
    setStatusMsg(`Loaded ${deal.title}`);
  }

  function startNewDeal() {
    setActiveDealId(null);
    setDealTitle("New Parcel");
    setAddressQuery("");
    setOverrides({});
    setStatusMsg("New deal started (land cost = 0).");
  }

  async function handleSaveDeal() {
    if (!orgId) {
      setStatusMsg("No org_id found. Confirm your org_members owner row first.");
      return;
    }
    setSaving(true);
    setStatusMsg("");
    const payload = {
      org_id: orgId,
      title: dealTitle.trim() || "Untitled Parcel",
      address_or_link: addressQuery.trim(),
      overrides,
      updated_at: new Date().toISOString(),
    };

    if (activeDealId) {
      const { data, error } = await supabase
        .from("deals")
        .update(payload)
        .eq("id", activeDealId)
        .select("id, org_id, title, address_or_link, overrides")
        .single();
      setSaving(false);
      if (error) {
        setStatusMsg(`Save failed: ${error.message}`);
        return;
      }
      const saved = data as DealRecord;
      setDeals((prev) => prev.map((d) => (d.id === saved.id ? saved : d)));
      setStatusMsg(`Saved ${saved.title}`);
    } else {
      const { data, error } = await supabase
        .from("deals")
        .insert(payload)
        .select("id, org_id, title, address_or_link, overrides")
        .single();
      setSaving(false);
      if (error) {
        setStatusMsg(`Create failed: ${error.message}`);
        return;
      }
      const created = data as DealRecord;
      setActiveDealId(created.id);
      setDeals((prev) => [created, ...prev]);
      setStatusMsg(`Created ${created.title}`);
    }
  }

  const effectiveInput: UnderwriteInput = {
    ...orgDefaults,
    ...overrides,
    waterfall: {
      ...orgDefaults.waterfall,
      ...(overrides.waterfall ?? {}),
    },
  };

  const results = computeAllInCost(effectiveInput);
  const maxLandPrice = solveMaxLandPrice(effectiveInput);
  const waterfall = computeWaterfall(
    results.equityRequired,
    results.netProfit,
    effectiveInput.waterfall
  );

  function setNumericField<K extends keyof UnderwriteInput>(key: K, raw: string) {
    if (raw.trim() === "") {
      setOverrides((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      return;
    }
    const parsed = Number(raw);
    if (!Number.isNaN(parsed)) {
      setOverrides((prev) => ({ ...prev, [key]: parsed }));
    }
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
  }

  const overrideCount = Object.keys(overrides).length;
  const landMissing = effectiveInput.landCost <= 0;

  return (
    <div style={{ maxWidth: 1120, margin: "0 auto", padding: "24px 20px 56px" }}>
      <header
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 16,
          padding: "18px 20px",
          borderRadius: 12,
          background: "var(--panel)",
          border: "1px solid var(--border)",
          marginBottom: 16,
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <h1 style={{ margin: 0, fontSize: 22, letterSpacing: "-0.02em" }}>
              Kiger-SurveyOS
            </h1>
            <span
              style={{
                fontSize: 11,
                padding: "2px 8px",
                borderRadius: 999,
                background: "var(--panel-2)",
                border: "1px solid var(--border)",
                color: "var(--muted)",
              }}
            >
              {orgName}
            </span>
            <span
              style={{
                fontSize: 11,
                padding: "2px 8px",
                borderRadius: 999,
                background: "var(--panel-2)",
                border: "1px solid var(--border)",
                color: "var(--muted)",
              }}
            >
              {overrideCount} {overrideCount === 1 ? "override" : "overrides"}
            </span>
          </div>
          <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--muted)" }}>
            {statusMsg || "Org defaults stay visible alongside actual deal overrides. Land cost starts blank (0) per deal."}
          </p>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <select
            value={activeDealId ?? ""}
            onChange={(e) => {
              const found = deals.find((d) => d.id === e.target.value);
              if (found) selectDeal(found);
            }}
            style={{
              padding: "9px 10px",
              borderRadius: 8,
              border: "1px solid var(--border)",
              background: "var(--panel-2)",
              color: "var(--text)",
            }}
          >
            <option value="">{deals.length ? "Select saved deal" : "No saved deals yet"}</option>
            {deals.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Deal name"
            value={dealTitle}
            onChange={(e) => setDealTitle(e.target.value)}
            style={{
              width: 150,
              padding: "9px 10px",
              borderRadius: 8,
              border: "1px solid var(--border)",
              background: "var(--panel-2)",
              color: "var(--text)",
            }}
          />
          <input
            type="text"
            placeholder="Address or property link"
            value={addressQuery}
            onChange={(e) => setAddressQuery(e.target.value)}
            style={{
              width: 220,
              padding: "9px 10px",
              borderRadius: 8,
              border: "1px solid var(--border)",
              background: "var(--panel-2)",
              color: "var(--text)",
            }}
          />
          <button
            type="button"
            onClick={startNewDeal}
            style={{
              padding: "9px 12px",
              borderRadius: 8,
              border: "1px solid var(--border)",
              background: "transparent",
              color: "var(--text)",
              cursor: "pointer",
            }}
          >
            New
          </button>
          <button
            type="button"
            onClick={handleSaveDeal}
            disabled={saving}
            style={{
              padding: "9px 14px",
              borderRadius: 8,
              border: "none",
              background: "var(--accent)",
              color: "var(--accent-text)",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            {saving ? "Saving..." : "Save Deal"}
          </button>
          {overrideCount > 0 && (
            <button
              type="button"
              onClick={() => setOverrides({})}
              style={{
                padding: "9px 10px",
                borderRadius: 8,
                border: "1px solid var(--border)",
                background: "transparent",
                color: "var(--text)",
                cursor: "pointer",
              }}
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={handleSignOut}
            style={{
              padding: "9px 10px",
              borderRadius: 8,
              border: "1px solid var(--border)",
              background: "transparent",
              color: "var(--muted)",
              cursor: "pointer",
            }}
          >
            Sign Out
          </button>
        </div>
      </header>

      {landMissing && (
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            padding: "12px 16px",
            borderRadius: 10,
            background: "rgba(56, 189, 248, 0.08)",
            border: "1px solid rgba(56, 189, 248, 0.35)",
            marginBottom: 16,
            fontSize: 13,
          }}
        >
          <span>
            No deal Land Cost entered yet ($0). Underwriting metrics below reflect org-default soft, hard, and debt assumptions.
          </span>
          <button
            type="button"
            onClick={() => setActiveTab("Inputs")}
            style={{
              padding: "6px 12px",
              borderRadius: 7,
              border: "none",
              background: "var(--accent)",
              color: "var(--accent-text)",
              fontWeight: 600,
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            Enter Land Cost
          </button>
        </div>
      )}

      <nav
        style={{
          display: "flex",
          gap: 8,
          flexWrap: "wrap",
          marginBottom: 18,
        }}
      >
        {TABS.map((tab) => {
          const active = activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              style={{
                padding: "8px 14px",
                borderRadius: 8,
                border: active ? "1px solid var(--accent)" : "1px solid var(--border)",
                fontWeight: active ? 600 : 500,
                background: active ? "var(--accent)" : "var(--panel)",
                color: active ? "var(--accent-text)" : "var(--text)",
                cursor: "pointer",
              }}
            >
              {tab}
            </button>
          );
        })}
      </nav>

      {activeTab === "Inputs" && (
        <section
          style={{
            background: "var(--panel)",
            border: "1px solid var(--border)",
            borderRadius: 12,
            padding: 20,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 16 }}>
            <h2 style={{ margin: 0, fontSize: 17 }}>Org Defaults vs. Actual Deal Overrides</h2>
            <span style={{ fontSize: 12, color: "var(--muted)" }}>
              Blank override = inherit org default
            </span>
          </div>

          <div style={{ display: "grid", gap: 10 }}>
            {(
              [
                ["landCost", "Land Cost ($) — Required per deal"],
                ["closingCost", "Closing Cost ($)"],
                ["softCost", "Soft Cost ($)"],
                ["hardCost", "Hard Cost ($)"],
                ["contingencyPct", "Contingency (%)"],
                ["grossExitRevenue", "Gross Exit Revenue ($)"],
                ["ltcPct", "LTC (%)"],
                ["debtRatePct", "Debt Rate (%)"],
                ["holdMonths", "Hold (Months)"],
              ] as const
            ).map(([key, label]) => {
              const isOverridden = overrides[key] !== undefined;
              return (
                <div
                  key={key}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "minmax(200px, 1.4fr) minmax(140px, 0.9fr) minmax(160px, 1fr)",
                    gap: 12,
                    alignItems: "center",
                    padding: "10px 12px",
                    borderRadius: 8,
                    background: "var(--panel-2)",
                    border: isOverridden ? "1px solid var(--accent)" : "1px solid var(--border)",
                  }}
                >
                  <label style={{ fontSize: 14, fontWeight: 500 }}>{label}</label>
                  <span style={{ fontSize: 13, color: "var(--muted)" }}>
                    Org default: {formatMetricValue(key, orgDefaults[key])}
                  </span>
                  <input
                    type="number"
                    placeholder={key === "landCost" ? "Enter actual land $" : "Override"}
                    value={overrides[key] ?? ""}
                    onChange={(e) => setNumericField(key, e.target.value)}
                    style={{
                      padding: "8px 10px",
                      borderRadius: 6,
                      border: "1px solid var(--border)",
                      background: "var(--bg)",
                      color: "var(--text)",
                    }}
                  />
                </div>
              );
            })}
          </div>
        </section>
      )}

      {activeTab === "Underwriting" && (
        <section
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
            gap: 14,
          }}
        >
          {[
            ["All-In Cost", formatMoney(results.allInCost)],
            ["Net Profit", formatMoney(results.netProfit)],
            ["Margin", `${results.marginPct.toFixed(1)}%`],
            ["Max Land Price (Target)", formatMoney(maxLandPrice)],
            ["LP Distribution", formatMoney(waterfall.lpDistribution)],
            ["GP Distribution", formatMoney(waterfall.gpDistribution)],
          ].map(([label, value]) => (
            <div
              key={label}
              style={{
                background: "var(--panel)",
                border: "1px solid var(--border)",
                borderRadius: 12,
                padding: 18,
              }}
            >
              <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 6 }}>{label}</div>
              <div style={{ fontSize: 24, fontWeight: 700, letterSpacing: "-0.02em" }}>{value}</div>
            </div>
          ))}
        </section>
      )}

      {activeTab === "Scenarios" && <ScenariosPanel baseInput={effectiveInput} />}

      {activeTab === "Scopes & Draws" && <ScopesDrawsPanel dealId={activeDealId} orgId={orgId} userRole={userRole} />}

      {activeTab === "Map" && (
        <MapPanel
          addressOrLink={addressQuery}
          onAddressChange={setAddressQuery}
          onApplyLandOverride={(landCost) => setOverrides((prev) => ({ ...prev, landCost }))}
        />
      )}

      {activeTab === "Comps" && (
        <CompsPanel
          onApplyExitRevenue={(grossExitRevenue) => setOverrides((prev) => ({ ...prev, grossExitRevenue }))}
        />
      )}

      {activeTab === "Export" && (
        <ExportPanel
          dealTitle={dealTitle}
          addressOrLink={addressQuery}
          orgName={orgName}
          orgDefaults={orgDefaults}
          overrides={overrides}
          effectiveInput={effectiveInput}
        />
      )}

      {activeTab !== "Inputs" && activeTab !== "Underwriting" && activeTab !== "Scenarios" && activeTab !== "Scopes & Draws" && activeTab !== "Map" && activeTab !== "Export" && activeTab !== "Comps" && (
        <section
          style={{
            background: "var(--panel)",
            border: "1px solid var(--border)",
            borderRadius: 12,
            padding: 24,
          }}
        >
          <h2 style={{ margin: "0 0 6px", fontSize: 18 }}>{activeTab}</h2>
          <p style={{ margin: 0, color: "var(--muted)", fontSize: 14 }}>
            Supabase persistence wired. Next up: interactive Map/Turf parcel layers and Scopes &amp; Draws.
          </p>
        </section>
      )}
    </div>
  );
}
