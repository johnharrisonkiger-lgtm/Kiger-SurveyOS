import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

interface ScopeRow {
  id: string;
  deal_id: string;
  trade: string;
  budget: number;
  draw_pct: number;
  assigned_sub_user_id: string | null;
}

interface ScopesDrawsPanelProps {
  dealId: string | null;
  orgId: string | null;
  userRole?: "owner" | "analyst" | "subcontractor" | null;
}

function fmtMoney(val: number): string {
  return `$${Math.round(val).toLocaleString()}`;
}

export function ScopesDrawsPanel({ dealId, orgId, userRole }: ScopesDrawsPanelProps) {
  const [role, setRole] = useState<"owner" | "analyst" | "subcontractor" | null>(userRole ?? null);
  const [scopes, setScopes] = useState<ScopeRow[]>([]);
  const [trade, setTrade] = useState("");
  const [budget, setBudget] = useState("");
  const [drawPct, setDrawPct] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);

  const isSub = role === "subcontractor";
  const canManage = role === "owner" || role === "analyst";

  useEffect(() => {
    let cancelled = false;
    async function loadRoleAndScopes() {
      setLoading(true);
      let resolvedRole = userRole ?? null;

      if (!resolvedRole && orgId) {
        const { data: authData } = await supabase.auth.getUser();
        const uid = authData.user?.id;
        if (uid) {
          const { data: memberRow } = await supabase
            .from("org_members")
            .select("role")
            .eq("org_id", orgId)
            .eq("user_id", uid)
            .maybeSingle();
          if (memberRow?.role) {
            resolvedRole = memberRow.role as "owner" | "analyst" | "subcontractor";
          }
        }
      }

      if (!cancelled) {
        setRole(resolvedRole);
      }

      // Subcontractors query their assigned scopes directly (RLS filters to assigned_sub_user_id = auth.uid())
      if (resolvedRole === "subcontractor") {
        const { data: rows, error } = await supabase
          .from("deal_scopes")
          .select("id, deal_id, trade, budget, draw_pct, assigned_sub_user_id")
          .order("trade", { ascending: true });

        if (!cancelled) {
          setLoading(false);
          if (error) {
            setStatus(`Could not load assigned scopes: ${error.message}`);
          } else {
            setScopes((rows ?? []) as ScopeRow[]);
            setStatus("");
          }
        }
        return;
      }

      if (!dealId) {
        if (!cancelled) {
          setScopes([]);
          setLoading(false);
        }
        return;
      }

      const { data: rows, error } = await supabase
        .from("deal_scopes")
        .select("id, deal_id, trade, budget, draw_pct, assigned_sub_user_id")
        .eq("deal_id", dealId)
        .order("trade", { ascending: true });

      if (!cancelled) {
        setLoading(false);
        if (error) {
          setStatus(`Could not load scopes: ${error.message}`);
        } else {
          setScopes((rows ?? []) as ScopeRow[]);
          setStatus("");
        }
      }
    }
    loadRoleAndScopes();
    return () => {
      cancelled = true;
    };
  }, [dealId, orgId, userRole]);

  async function handleAddScope(e: React.FormEvent) {
    e.preventDefault();
    if (!dealId || !canManage || !trade.trim()) return;
    const budgetNum = Number(budget) || 0;
    const drawNum = Math.min(100, Math.max(0, Number(drawPct) || 0));

    const { data, error } = await supabase
      .from("deal_scopes")
      .insert({
        deal_id: dealId,
        trade: trade.trim(),
        budget: budgetNum,
        draw_pct: drawNum,
      })
      .select("id, deal_id, trade, budget, draw_pct, assigned_sub_user_id")
      .single();

    if (error) {
      setStatus(`Add failed: ${error.message}`);
      return;
    }
    setScopes((prev) => [...prev, data as ScopeRow]);
    setTrade("");
    setBudget("");
    setDrawPct("");
    setStatus("Scope added.");
  }

  async function handleDrawChange(row: ScopeRow, nextPctRaw: string) {
    if (!canManage) return;
    const nextPct = Math.min(100, Math.max(0, Number(nextPctRaw) || 0));
    const { error } = await supabase
      .from("deal_scopes")
      .update({ draw_pct: nextPct })
      .eq("id", row.id);
    if (error) {
      setStatus(`Update failed: ${error.message}`);
      return;
    }
    setScopes((prev) => prev.map((s) => (s.id === row.id ? { ...s, draw_pct: nextPct } : s)));
  }

  if (!isSub && !dealId) {
    return (
      <section
        style={{
          background: "var(--panel)",
          border: "1px solid var(--border)",
          borderRadius: 12,
          padding: 24,
        }}
      >
        <h2 style={{ margin: "0 0 6px", fontSize: 18 }}>Scopes &amp; Draws</h2>
        <p style={{ margin: 0, color: "var(--muted)", fontSize: 14 }}>
          Save or select a deal first to manage trade scopes and draw percentages.
        </p>
      </section>
    );
  }

  const totalBudget = scopes.reduce((sum, s) => sum + Number(s.budget || 0), 0);
  const totalDrawn = scopes.reduce((sum, s) => sum + Number(s.budget || 0) * (Number(s.draw_pct || 0) / 100), 0);

  return (
    <section
      style={{
        background: "var(--panel)",
        border: "1px solid var(--border)",
        borderRadius: 12,
        padding: 20,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, marginBottom: 14, flexWrap: "wrap" }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 17 }}>
            {isSub ? "Assigned Trade Scopes" : "Scopes & Draws"}
          </h2>
          <p style={{ margin: "4px 0 0", fontSize: 12, color: "var(--muted)" }}>
            {status || (isSub ? "Subcontractor view: assigned scopes only. Deal economics are hidden." : `Role: ${role ?? "member"} — RLS enforces subcontractor isolation.`)}
          </p>
        </div>
        {canManage && (
          <div style={{ fontSize: 13, color: "var(--muted)" }}>
            Budget: <strong style={{ color: "var(--text)" }}>{fmtMoney(totalBudget)}</strong> · Drawn:{" "}
            <strong style={{ color: "var(--accent)" }}>{fmtMoney(totalDrawn)}</strong>
          </div>
        )}
      </div>

      {canManage && (
        <form
          onSubmit={handleAddScope}
          style={{
            display: "grid",
            gridTemplateColumns: "2fr 1fr 1fr auto",
            gap: 8,
            marginBottom: 16,
          }}
        >
          <input
            type="text"
            placeholder="Trade (e.g., Grading, Concrete, Framing)"
            value={trade}
            onChange={(e) => setTrade(e.target.value)}
            style={{ padding: "8px 10px", borderRadius: 6, border: "1px solid var(--border)", background: "var(--panel-2)", color: "var(--text)" }}
          />
          <input
            type="number"
            placeholder="Budget ($)"
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
            style={{ padding: "8px 10px", borderRadius: 6, border: "1px solid var(--border)", background: "var(--panel-2)", color: "var(--text)" }}
          />
          <input
            type="number"
            placeholder="Draw %"
            value={drawPct}
            onChange={(e) => setDrawPct(e.target.value)}
            style={{ padding: "8px 10px", borderRadius: 6, border: "1px solid var(--border)", background: "var(--panel-2)", color: "var(--text)" }}
          />
          <button
            type="submit"
            style={{
              padding: "8px 14px",
              borderRadius: 6,
              border: "none",
              background: "var(--accent)",
              color: "var(--accent-text)",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Add Scope
          </button>
        </form>
      )}

      {loading ? (
        <p style={{ color: "var(--muted)", fontSize: 14 }}>Loading scopes...</p>
      ) : scopes.length === 0 ? (
        <p style={{ color: "var(--muted)", fontSize: 14 }}>
          {isSub ? "No trade scopes are assigned to your account yet." : "No scopes logged for this deal yet."}
        </p>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
            <thead>
              <tr style={{ borderBottom: "1px solid var(--border)", textAlign: "left", color: "var(--muted)" }}>
                <th style={{ padding: "10px 8px" }}>Trade</th>
                <th style={{ padding: "10px 8px" }}>Budget</th>
                <th style={{ padding: "10px 8px" }}>Draw %</th>
                <th style={{ padding: "10px 8px" }}>Drawn Amount</th>
              </tr>
            </thead>
            <tbody>
              {scopes.map((s) => {
                const drawnAmt = Number(s.budget || 0) * (Number(s.draw_pct || 0) / 100);
                return (
                  <tr key={s.id} style={{ borderBottom: "1px solid var(--border)" }}>
                    <td style={{ padding: "10px 8px", fontWeight: 600 }}>{s.trade}</td>
                    <td style={{ padding: "10px 8px" }}>{fmtMoney(s.budget)}</td>
                    <td style={{ padding: "10px 8px" }}>
                      {canManage ? (
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={s.draw_pct}
                          onChange={(e) => handleDrawChange(s, e.target.value)}
                          style={{ width: 76, padding: "4px 6px", borderRadius: 4, border: "1px solid var(--border)", background: "var(--panel-2)", color: "var(--text)" }}
                        />
                      ) : (
                        `${s.draw_pct}%`
                      )}
                    </td>
                    <td style={{ padding: "10px 8px" }}>{fmtMoney(drawnAmt)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
