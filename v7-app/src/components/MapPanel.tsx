import { useState } from "react";
import area from "@turf/area";

interface MapPanelProps {
  addressOrLink: string;
  onAddressChange: (val: string) => void;
  onApplyLandOverride: (landCost: number) => void;
}

const SQ_METERS_PER_ACRE = 4046.8564224;

function parsePolygonCoords(raw: string): [number, number][] | null {
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length < 3) return null;
    const coords: [number, number][] = parsed.map((pt) => {
      if (!Array.isArray(pt) || pt.length < 2) throw new Error("bad pt");
      return [Number(pt[0]), Number(pt[1])];
    });
    const first = coords[0];
    const last = coords[coords.length - 1];
    if (first[0] !== last[0] || first[1] !== last[1]) {
      coords.push([first[0], first[1]]);
    }
    return coords;
  } catch {
    return null;
  }
}

export function MapPanel({
  addressOrLink,
  onAddressChange,
  onApplyLandOverride,
}: MapPanelProps) {
  const [polygonJson, setPolygonJson] = useState(
    "[[-80.4215,36.0285],[-80.4185,36.0285],[-80.4185,36.0262],[-80.4215,36.0262]]"
  );
  const [pricePerAcre, setPricePerAcre] = useState("65000");
  const [note, setNote] = useState("");

  const coords = parsePolygonCoords(polygonJson);
  const sqMeters = coords
    ? area({
        type: "Polygon",
        coordinates: [coords],
      })
    : 0;
  const acres = sqMeters / SQ_METERS_PER_ACRE;
  const estimatedLand = acres * (Number(pricePerAcre) || 0);

  const mapsSearchUrl = addressOrLink.trim()
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addressOrLink.trim())}`
    : "";

  function handleApplyToDeal() {
    if (estimatedLand <= 0) {
      setNote("Enter valid polygon coordinates and price per acre first.");
      return;
    }
    onApplyLandOverride(Math.round(estimatedLand));
    setNote(`Applied $${Math.round(estimatedLand).toLocaleString()} (${acres.toFixed(2)} ac) to deal Land Cost override.`);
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
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: 10 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 17 }}>Parcel Lookup &amp; Turf Acreage</h2>
          <p style={{ margin: "4px 0 0", fontSize: 12, color: "var(--muted)" }}>
            {note || "Paste [lng, lat] parcel ring coordinates to compute acreage with @turf/area."}
          </p>
        </div>
        {mapsSearchUrl && (
          <a
            href={mapsSearchUrl}
            target="_blank"
            rel="noreferrer"
            style={{
              padding: "7px 12px",
              borderRadius: 7,
              border: "1px solid var(--border)",
              color: "var(--accent)",
              textDecoration: "none",
              fontSize: 13,
              fontWeight: 600,
            }}
          >
            Open in Google Maps
          </a>
        )}
      </div>

      <div style={{ display: "grid", gap: 8 }}>
        <label style={{ fontSize: 13, color: "var(--muted)" }}>Address or Listing Link</label>
        <input
          type="text"
          placeholder="e.g., 1200 Stratford Rd, Winston-Salem, NC or parcel URL"
          value={addressOrLink}
          onChange={(e) => onAddressChange(e.target.value)}
          style={{
            padding: "9px 12px",
            borderRadius: 8,
            border: "1px solid var(--border)",
            background: "var(--panel-2)",
            color: "var(--text)",
          }}
        />
      </div>

      <div style={{ display: "grid", gap: 8 }}>
        <label style={{ fontSize: 13, color: "var(--muted)" }}>
          Polygon Coordinates JSON ([lng, lat] pairs)
        </label>
        <textarea
          rows={3}
          value={polygonJson}
          onChange={(e) => setPolygonJson(e.target.value)}
          style={{
            padding: "10px 12px",
            borderRadius: 8,
            border: "1px solid var(--border)",
            background: "var(--panel-2)",
            color: "var(--text)",
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
            fontSize: 12,
          }}
        />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 12, alignItems: "end" }}>
        <div style={{ background: "var(--panel-2)", border: "1px solid var(--border)", borderRadius: 10, padding: 14 }}>
          <div style={{ fontSize: 12, color: "var(--muted)" }}>Computed Acreage</div>
          <div style={{ fontSize: 22, fontWeight: 700 }}>
            {coords ? `${acres.toFixed(2)} ac` : "Invalid ring"}
          </div>
        </div>

        <div style={{ display: "grid", gap: 6 }}>
          <label style={{ fontSize: 12, color: "var(--muted)" }}>Target Land Price / Acre ($)</label>
          <input
            type="number"
            value={pricePerAcre}
            onChange={(e) => setPricePerAcre(e.target.value)}
            style={{
              padding: "9px 12px",
              borderRadius: 8,
              border: "1px solid var(--border)",
              background: "var(--panel-2)",
              color: "var(--text)",
            }}
          />
        </div>

        <button
          type="button"
          onClick={handleApplyToDeal}
          style={{
            padding: "10px 14px",
            borderRadius: 8,
            border: "none",
            background: "var(--accent)",
            color: "var(--accent-text)",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Apply {coords ? `$${Math.round(estimatedLand).toLocaleString()}` : ""} to Land Cost
        </button>
      </div>
    </section>
  );
}
