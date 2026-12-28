import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import area from "@turf/area";
import { polygon } from "@turf/helpers";

interface MapPanelProps {
  addressOrLink: string;
  onApplyLandCost: (landCost: number) => void;
}

type ZoningKey =
  | "res_infill"
  | "multifamily"
  | "commercial"
  | "industrial"
  | "raw_ag";

const DEFAULT_ZONING_BENCHMARKS: Record<
  ZoningKey,
  { label: string; defaultPricePerAcre: number; hint: string }
> = {
  res_infill: {
    label: "Residential Infill",
    defaultPricePerAcre: 65000,
    hint: "Suburban/urban single-family or townhome lots with public water/sewer nearby",
  },
  multifamily: {
    label: "Multifamily",
    defaultPricePerAcre: 140000,
    hint: "Higher-density zoning; verify units-per-acre cap and utility capacity",
  },
  commercial: {
    label: "Commercial / Retail",
    defaultPricePerAcre: 225000,
    hint: "Corridor frontage, traffic count, and curb-cut access drive wide variance",
  },
  industrial: {
    label: "Industrial / Flex",
    defaultPricePerAcre: 95000,
    hint: "Highway proximity, flat topo, and 3-phase power matter most",
  },
  raw_ag: {
    label: "Raw / Agricultural",
    defaultPricePerAcre: 18000,
    hint: "Large unimproved tracts; discount for septic, well, or grading costs",
  },
};

const STORAGE_KEY = "kiger_surveyos_zoning_benchmarks_v1";

function loadSavedBenchmarks(): Record<ZoningKey, number> {
  const base: Record<ZoningKey, number> = {
    res_infill: DEFAULT_ZONING_BENCHMARKS.res_infill.defaultPricePerAcre,
    multifamily: DEFAULT_ZONING_BENCHMARKS.multifamily.defaultPricePerAcre,
    commercial: DEFAULT_ZONING_BENCHMARKS.commercial.defaultPricePerAcre,
    industrial: DEFAULT_ZONING_BENCHMARKS.industrial.defaultPricePerAcre,
    raw_ag: DEFAULT_ZONING_BENCHMARKS.raw_ag.defaultPricePerAcre,
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<Record<ZoningKey, number>>;
    return { ...base, ...parsed };
  } catch {
    return base;
  }
}

function fmtMoney(val: number): string {
  return `$${Math.round(val).toLocaleString()}`;
}

export function MapPanel({ addressOrLink, onApplyLandCost }: MapPanelProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);

  const [points, setPoints] = useState<[number, number][]>([]);
  const [zoning, setZoning] = useState<ZoningKey>("res_infill");
  const [benchmarks, setBenchmarks] = useState<Record<ZoningKey, number>>(loadSavedBenchmarks);
  const [pricePerAcre, setPricePerAcre] = useState<string>(() =>
    String(loadSavedBenchmarks().res_infill)
  );
  const [layerMode, setLayerMode] = useState<"satellite" | "street">("satellite");
  const [status, setStatus] = useState<string>(
    "Click the map to drop parcel corners. Drag any pin to adjust."
  );

  const sqft =
    points.length >= 3
      ? (() => {
          const ring = [...points.map(([lat, lng]) => [lng, lat]), [points[0][1], points[0][0]]];
          try {
            return area(polygon([ring])) * 10.7639104167;
          } catch {
            return 0;
          }
        })()
      : 0;

  const acres = sqft / 43560;
  const impliedLandCost = acres * (Number(pricePerAcre) || 0);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [36.0999, -80.2442],
      zoom: 13,
      zoomControl: true,
    });

    const satLayer = L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      { attribution: "Tiles &copy; Esri", maxZoom: 19 }
    ).addTo(map);

    const group = L.layerGroup().addTo(map);

    map.on("click", (e: L.LeafletMouseEvent) => {
      setPoints((prev) => [...prev, [e.latlng.lat, e.latlng.lng]]);
    });

    mapRef.current = map;
    layerGroupRef.current = group;
    tileLayerRef.current = satLayer;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
      tileLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const url =
      layerMode === "satellite"
        ? "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
        : "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";

    const attribution =
      layerMode === "satellite" ? "Tiles &copy; Esri" : "&copy; OpenStreetMap contributors";

    tileLayerRef.current = L.tileLayer(url, { attribution, maxZoom: 19 }).addTo(map);
  }, [layerMode]);

  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    if (points.length >= 2) {
      if (points.length >= 3) {
        L.polygon(points, {
          color: "#38bdf8",
          weight: 2,
          fillColor: "#38bdf8",
          fillOpacity: 0.22,
          interactive: false,
        }).addTo(group);
      } else {
        L.polyline(points, {
          color: "#38bdf8",
          weight: 2,
          dashArray: "6 6",
          interactive: false,
        }).addTo(group);
      }
    }

    points.forEach((pt, idx) => {
      const icon = L.divIcon({
        className: "kiger-pin",
        html: `<div style="width:14px;height:14px;border-radius:50%;background:#38bdf8;border:2px solid #04121f;box-shadow:0 0 0 2px rgba(56,189,248,0.4);cursor:grab;"></div>`,
        iconSize: [14, 14],
        iconAnchor: [7, 7],
      });

      const marker = L.marker(pt, { icon, draggable: true })
        .bindTooltip(`P${idx + 1}`, { direction: "top", offset: [0, -8] })
        .addTo(group);

      marker.on("drag", (ev) => {
        const ll = (ev.target as L.Marker).getLatLng();
        setPoints((prev) => prev.map((p, i) => (i === idx ? [ll.lat, ll.lng] : p)));
      });
    });
  }, [points]);

  function handleZoningChange(next: ZoningKey) {
    setZoning(next);
    setPricePerAcre(String(benchmarks[next]));
    setStatus(`Loaded ${DEFAULT_ZONING_BENCHMARKS[next].label} benchmark (${fmtMoney(benchmarks[next])}/ac).`);
  }

  function handleSaveBenchmark() {
    const val = Number(pricePerAcre);
    if (!Number.isFinite(val) || val <= 0) return;
    const updated = { ...benchmarks, [zoning]: val };
    setBenchmarks(updated);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // ignore storage errors
    }
    setStatus(`Saved ${fmtMoney(val)}/ac as your default for ${DEFAULT_ZONING_BENCHMARKS[zoning].label}.`);
  }

  const mapsSearchUrl = addressOrLink?.startsWith("http")
    ? addressOrLink
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        addressOrLink || "Winston-Salem, NC"
      )}`;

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
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 17 }}>Interactive Parcel Map &amp; Zoning Comps</h2>
          <p style={{ margin: "4px 0 0", fontSize: 12, color: "var(--muted)" }}>{status}</p>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <button
            type="button"
            onClick={() => setLayerMode((m) => (m === "satellite" ? "street" : "satellite"))}
            style={{
              padding: "7px 12px",
              borderRadius: 8,
              border: "1px solid var(--border-strong)",
              background: "var(--panel-2)",
              color: "var(--text)",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            {layerMode === "satellite" ? "Switch to Street" : "Switch to Satellite"}
          </button>
          <button
            type="button"
            disabled={points.length === 0}
            onClick={() => setPoints((prev) => prev.slice(0, -1))}
            style={{
              padding: "7px 12px",
              borderRadius: 8,
              border: "1px solid var(--border-strong)",
              background: "var(--panel-2)",
              color: "var(--text)",
              cursor: points.length === 0 ? "not-allowed" : "pointer",
              opacity: points.length === 0 ? 0.5 : 1,
            }}
          >
            Undo Pin
          </button>
          <button
            type="button"
            disabled={points.length === 0}
            onClick={() => {
              setPoints([]);
              setStatus("Cleared parcel boundary. Click the map to drop new pins.");
            }}
            style={{
              padding: "7px 12px",
              borderRadius: 8,
              border: "1px solid var(--border-strong)",
              background: "var(--panel-2)",
              color: "var(--danger)",
              cursor: points.length === 0 ? "not-allowed" : "pointer",
              opacity: points.length === 0 ? 0.5 : 1,
            }}
          >
            Clear
          </button>
          <a
            href={mapsSearchUrl}
            target="_blank"
            rel="noreferrer"
            style={{
              padding: "7px 12px",
              borderRadius: 8,
              border: "1px solid var(--border-strong)",
              background: "var(--panel-2)",
              color: "var(--accent)",
              textDecoration: "none",
              fontWeight: 600,
              fontSize: 13,
            }}
          >
            Open in Google Maps
          </a>
        </div>
      </div>

      <div
        ref={mapContainerRef}
        style={{
          height: 420,
          width: "100%",
          borderRadius: 10,
          overflow: "hidden",
          border: "1px solid var(--border-strong)",
          zIndex: 0,
        }}
      />

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
          gap: 12,
          alignItems: "end",
        }}
      >
        <div style={{ padding: 12, borderRadius: 8, background: "var(--panel-2)", border: "1px solid var(--border)" }}>
          <div style={{ fontSize: 11, color: "var(--muted)", textTransform: "uppercase" }}>Parcel Area</div>
          <div style={{ fontSize: 20, fontWeight: 700, marginTop: 4 }}>
            {acres.toFixed(2)} ac{" "}
            <span style={{ fontSize: 12, color: "var(--muted)", fontWeight: 400 }}>
              ({Math.round(sqft).toLocaleString()} sqft)
            </span>
          </div>
        </div>

        <label style={{ display: "grid", gap: 6 }}>
          <span style={{ fontSize: 11, color: "var(--muted)", textTransform: "uppercase" }}>
            Zoning / Use
          </span>
          <select
            value={zoning}
            onChange={(e) => handleZoningChange(e.target.value as ZoningKey)}
            style={{ width: "100%", height: 40 }}
          >
            {(Object.keys(DEFAULT_ZONING_BENCHMARKS) as ZoningKey[]).map((key) => (
              <option key={key} value={key}>
                {DEFAULT_ZONING_BENCHMARKS[key].label}
              </option>
            ))}
          </select>
        </label>

        <label style={{ display: "grid", gap: 6 }}>
          <span style={{ fontSize: 11, color: "var(--muted)", textTransform: "uppercase" }}>
            Comp $/Acre
          </span>
          <div style={{ display: "flex", gap: 6 }}>
            <input
              type="number"
              value={pricePerAcre}
              onChange={(e) => setPricePerAcre(e.target.value)}
              style={{ width: "100%", height: 40 }}
            />
            <button
              type="button"
              onClick={handleSaveBenchmark}
              title="Save as your default $/acre for this zoning"
              style={{
                padding: "0 10px",
                borderRadius: 8,
                border: "1px solid var(--border-strong)",
                background: "var(--panel-2)",
                color: "var(--text)",
                fontWeight: 600,
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              Save
            </button>
          </div>
        </label>

        <button
          type="button"
          disabled={impliedLandCost <= 0}
          onClick={() => {
            const rounded = Math.round(impliedLandCost);
            onApplyLandCost(rounded);
            setStatus(
              `Applied ${fmtMoney(rounded)} (${acres.toFixed(2)} ac · ${DEFAULT_ZONING_BENCHMARKS[zoning].label}) to Land Cost.`
            );
          }}
          style={{
            padding: "10px 14px",
            borderRadius: 8,
            border: "none",
            background: impliedLandCost > 0 ? "var(--accent)" : "var(--panel-2)",
            color: impliedLandCost > 0 ? "var(--accent-text)" : "var(--muted)",
            fontWeight: 700,
            cursor: impliedLandCost > 0 ? "pointer" : "not-allowed",
            height: 40,
          }}
        >
          {impliedLandCost > 0 ? `Apply ${fmtMoney(impliedLandCost)} to Land` : "Drop 3+ Pins for Value"}
        </button>
      </div>

      <p style={{ margin: 0, fontSize: 12, color: "var(--muted)" }}>
        <strong>{DEFAULT_ZONING_BENCHMARKS[zoning].label}:</strong> {DEFAULT_ZONING_BENCHMARKS[zoning].hint}
      </p>
    </section>
  );
}
