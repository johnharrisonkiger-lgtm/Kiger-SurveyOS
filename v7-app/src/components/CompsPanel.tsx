import { useState } from "react";

interface CompRow {
  id: string;
  address: string;
  salePrice: number;
  sqft: number;
  acres: number;
  note: string;
}

interface CompsPanelProps {
  onApplyExitRevenue: (grossExitRevenue: number) => void;
}

function fmtMoney(val: number): string {
  return `$${Math.round(val).toLocaleString()}`;
}

export function CompsPanel({ onApplyExitRevenue }: CompsPanelProps) {
  const [comps, setComps] = useState<CompRow[]>([]);
  const [address, setAddress] = useState("");
  const [salePrice, setSalePrice] = useState("");
  const [sqft, setSqft] = useState("");
  const [acres, setAcres] = useState("");
  const [note, setNote] = useState("");
  const [status, setStatus] = useState("");

  function handleAddComp(e: React.FormEvent) {
    e.preventDefault();
    const priceNum = Number(salePrice) || 0;
    if (!address.trim() || priceNum <= 0) {
      setStatus("Enter an address and sale price > 0.");
      return;
    }
    setComps((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        address: address.trim(),
        salePrice: priceNum,
        sqft: Number(sqft) || 0,
        acres: Number(acres) || 0,
        note: note.trim(),
      },
    ]);
    setAddress("");
    setSalePrice("");
    setSqft("");
    setAcres("");
    setNote("");
    setStatus("Comp added.");
  }

  const avgPrice = comps.length
    ? comps.reduce((sum, c) => sum + c.salePrice, 0) / comps.length
    : 0;
  const sqftComps = comps.filter((c) => c.sqft > 0);
  const avgPsf = sqftComps.length
    ? sqftComps.reduce((sum, c) => sum + c.salePrice / c.sqft, 0) / sqftComps.length
    : 0;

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
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: 10 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 17 }}>Comparable Sales</h2>
          <p style={{ margin: "4px 0 0", fontSize: 12, color: "var(--muted)" }}>
            {status || "Log local comps to benchmark gross exit revenue."}
          </p>
        </div>
        {avgPrice > 0 && (
          <button
            type="button"
            onClick={() => {
              onApplyExitRevenue(Math.round(avgPrice));
              setStatus(`Applied avg comp ${fmtMoney(avgPrice)} to Gross Exit Revenue override.`);
            }}
            style={{
              padding: "8px 14px",
              borderRadius: 8,
              border: "none",
              background: "var(--accent)",
              color: "var(--accent-text)",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Apply Avg {fmtMoney(avgPrice)} to Exit
          </button>
        )}
      </div>

      <form
        onSubmit={handleAddComp}
        style={{
          display: "grid",
          gridTemplateColumns: "2fr 1fr 0.8fr 0.8fr 1.2fr auto",
          gap: 8,
        }}
      >
        <input
          type="text"
          placeholder="Comp address"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          style={{ padding: "8px 10px", borderRadius: 6, border: "1px solid var(--border)", background: "var(--panel-2)", color: "var(--text)" }}
        />
        <input
          type="number"
          placeholder="Sale Price ($)"
          value={salePrice}
          onChange={(e) => setSalePrice(e.target.value)}
          style={{ padding: "8px 10px", borderRadius: 6, border: "1px solid var(--border)", background: "var(--panel-2)", color: "var(--text)" }}
        />
        <input
          type="number"
          placeholder="SqFt"
          value={sqft}
          onChange={(e) => setSqft(e.target.value)}
          style={{ padding: "8px 10px", borderRadius: 6, border: "1px solid var(--border)", background: "var(--panel-2)", color: "var(--text)" }}
        />
        <input
          type="number"
          placeholder="Acres"
          step="0.01"
          value={acres}
          onChange={(e) => setAcres(e.target.value)}
          style={{ padding: "8px 10px", borderRadius: 6, border: "1px solid var(--border)", background: "var(--panel-2)", color: "var(--text)" }}
        />
        <input
          type="text"
          placeholder="Notes"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          style={{ padding: "8px 10px", borderRadius: 6, border: "1px solid var(--border)", background: "var(--panel-2)", color: "var(--text)" }}
        />
        <button
          type="submit"
          style={{
            padding: "8px 14px",
            borderRadius: 6,
            border: "1px solid var(--border)",
            background: "var(--panel-2)",
            color: "var(--text)",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Add
        </button>
      </form>

      {comps.length === 0 ? (
        <p style={{ color: "var(--muted)", fontSize: 14, margin: 0 }}>No comps added yet.</p>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
            <thead>
              <tr style={{ borderBottom: "1px solid var(--border)", textAlign: "left", color: "var(--muted)" }}>
                <th style={{ padding: "10px 8px" }}>Address</th>
                <th style={{ padding: "10px 8px" }}>Sale Price</th>
                <th style={{ padding: "10px 8px" }}>$/SqFt</th>
                <th style={{ padding: "10px 8px" }}>Acres</th>
                <th style={{ padding: "10px 8px" }}>Notes</th>
              </tr>
            </thead>
            <tbody>
              {comps.map((c) => (
                <tr key={c.id} style={{ borderBottom: "1px solid var(--border)" }}>
                  <td style={{ padding: "10px 8px", fontWeight: 600 }}>{c.address}</td>
                  <td style={{ padding: "10px 8px" }}>{fmtMoney(c.salePrice)}</td>
                  <td style={{ padding: "10px 8px" }}>{c.sqft > 0 ? `$${Math.round(c.salePrice / c.sqft)}` : "-"}</td>
                  <td style={{ padding: "10px 8px" }}>{c.acres > 0 ? c.acres.toFixed(2) : "-"}</td>
                  <td style={{ padding: "10px 8px", color: "var(--muted)" }}>{c.note || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {avgPsf > 0 && (
            <div style={{ marginTop: 10, fontSize: 12, color: "var(--muted)" }}>
              Average across {sqftComps.length} comps with SqFt: <strong style={{ color: "var(--text)" }}>${Math.round(avgPsf)}/SqFt</strong>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
