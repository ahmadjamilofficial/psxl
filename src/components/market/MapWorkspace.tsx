import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { PSX_COMPANIES, PSX_SECTORS } from "@/lib/market/psx-universe";
import type { CompanyProfile } from "@/lib/market/types";

/** Approximate Pakistan land outline in viewBox coordinates (lon/lat projected). */
function project(lon: number, lat: number) {
  const minLon = 60.8;
  const maxLon = 77.2;
  const minLat = 23.5;
  const maxLat = 37.2;
  const x = ((lon - minLon) / (maxLon - minLon)) * 100;
  const y = (1 - (lat - minLat) / (maxLat - minLat)) * 100;
  return { x, y };
}

export function MapWorkspace({
  onSelect,
  selected,
  instrumentCount,
}: {
  onSelect?: (company: CompanyProfile) => void;
  selected?: string | null;
  instrumentCount?: number;
}) {
  const [sector, setSector] = useState<string>("ALL");
  const [query, setQuery] = useState("");

  const markers = useMemo(() => {
    return PSX_COMPANIES.filter((c) => c.locationVerified && c.latitude != null && c.longitude != null)
      .filter((c) => (sector === "ALL" ? true : c.sector === sector))
      .filter((c) => {
        const q = query.trim().toUpperCase();
        if (!q) return true;
        return c.symbol.includes(q) || c.name.toUpperCase().includes(q);
      });
  }, [sector, query]);

  const clusters = useMemo(() => {
    const grouped = new Map<string, CompanyProfile[]>();
    for (const company of markers) {
      const city = company.headquartersCity ?? "Unknown";
      const group = ["Islamabad", "Rawalpindi"].includes(city) ? "Islamabad–Rawalpindi" : city;
      const list = grouped.get(group) ?? [];
      list.push(company);
      grouped.set(group, list);
    }
    return [...grouped.entries()].map(([city, companies]) => ({
      city,
      companies,
      latitude: companies.reduce((sum, company) => sum + (company.latitude ?? 0), 0) / companies.length,
      longitude: companies.reduce((sum, company) => sum + (company.longitude ?? 0), 0) / companies.length,
    }));
  }, [markers]);

  const selectedCompany = selected
    ? PSX_COMPANIES.find((c) => c.symbol === selected)
    : null;

  const regionCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of markers) {
      const key = c.headquartersRegion ?? "Unknown";
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [markers]);

  return (
    <div className="grid min-h-[560px] gap-4 lg:grid-cols-[1fr_320px]">
      <div className="relative overflow-hidden rounded-xl bg-surface" style={{ border: "1px solid var(--hairline)" }}>
        <div className="flex flex-wrap gap-2 border-b p-3" style={{ borderColor: "var(--hairline)" }}>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search companies"
            className="rounded-md px-3 py-1.5 text-sm"
            style={{ border: "1px solid var(--hairline)", background: "var(--surface-sunken)" }}
          />
          <select
            value={sector}
            onChange={(e) => setSector(e.target.value)}
            className="rounded-md px-3 py-1.5 text-sm"
            style={{ border: "1px solid var(--hairline)", background: "var(--surface-sunken)" }}
          >
            <option value="ALL">All sectors</option>
            {PSX_SECTORS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <svg viewBox="0 0 100 100" className="h-[520px] w-full">
          <rect width="100" height="100" fill="var(--surface-sunken)" />
          {/* Simplified Pakistan silhouette */}
          <path
            d="M28 18 L42 12 L55 14 L68 22 L78 38 L82 52 L76 68 L68 78 L52 86 L38 84 L30 72 L24 58 L22 42 L24 28 Z"
            fill="color-mix(in srgb, var(--color-accent) 6%, var(--surface))"
            stroke="var(--hairline-strong)"
            strokeWidth="0.4"
          />
          {clusters.map((cluster) => {
            const { x, y } = project(cluster.longitude, cluster.latitude);
            const active = cluster.companies.some((company) => company.symbol === selected);
            const radius = Math.min(3.4, 1.7 + Math.sqrt(cluster.companies.length) * 0.22);
            return (
              <g
                key={cluster.city}
                style={{ cursor: "pointer" }}
                onClick={() => onSelect?.(cluster.companies[0]!)}
              >
                <circle
                  cx={x}
                  cy={y}
                  r={radius}
                  fill={active ? "var(--color-accent)" : "var(--info)"}
                  fillOpacity="0.9"
                  stroke="var(--surface)"
                  strokeWidth="0.5"
                />
                <text
                  x={x}
                  y={y + 0.65}
                  textAnchor="middle"
                  fontSize="2.1"
                  fill="white"
                  fontWeight={700}
                >
                  {cluster.companies.length}
                </text>
                <text
                  x={x}
                  y={y + radius + 2.5}
                  textAnchor="middle"
                  fontSize="2.5"
                  fill="var(--color-text)"
                  fontWeight={600}
                >
                  {cluster.city}
                </text>
              </g>
            );
          })}
        </svg>
        <p className="absolute bottom-3 left-3 max-w-md text-[11px]" style={{ color: "var(--ink-3)" }}>
          Markers use verified headquarters cities only (city centroids). Facility-level sites are not invented.
        </p>
      </div>

      <aside className="space-y-3">
        <div className="rounded-xl p-4" style={{ border: "1px solid var(--hairline)", background: "var(--surface)" }}>
          <h3 className="text-sm font-semibold">Region concentration</h3>
          <ul className="mt-3 space-y-2">
            {regionCounts.map(([region, count]) => (
              <li key={region} className="flex justify-between text-xs">
                <span style={{ color: "var(--ink-2)" }}>{region}</span>
                <span className="tnum font-semibold">{count}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-xl p-4" style={{ border: "1px solid var(--hairline)", background: "var(--surface)" }}>
          <h3 className="text-sm font-semibold">Selected company</h3>
          {selectedCompany ? (
            <div className="mt-3 space-y-2 text-sm">
              <p className="font-semibold">{selectedCompany.name}</p>
              <p style={{ color: "var(--ink-3)" }}>
                {selectedCompany.symbol} · {selectedCompany.sector}
              </p>
              <p style={{ color: "var(--ink-2)" }}>
                {selectedCompany.headquartersCity}, {selectedCompany.headquartersRegion}
              </p>
              <p className="text-xs" style={{ color: "var(--ink-3)" }}>
                {selectedCompany.locationNote}
              </p>
              <Link
                to="/app/companies/$symbol"
                params={{ symbol: selectedCompany.symbol }}
                className="inline-flex text-xs font-semibold"
                style={{ color: "var(--color-accent)" }}
              >
                Open company research →
              </Link>
            </div>
          ) : (
            <p className="mt-2 text-xs" style={{ color: "var(--ink-3)" }}>
              Select a marker to inspect verified location metadata.
            </p>
          )}
        </div>
        <div className="rounded-xl p-4" style={{ border: "1px solid var(--hairline)", background: "var(--surface)" }}>
          <h3 className="text-sm font-semibold">Coverage</h3>
          <p className="mt-2 text-xs leading-5" style={{ color: "var(--ink-3)" }}>
            PSX instrument master: {instrumentCount ?? "loading"} instruments. Map coverage: {markers.length} companies grouped into {clusters.length} verified headquarters-city clusters. Each marker shows its company count; no unverified company coordinates are inferred.
          </p>
        </div>
      </aside>
    </div>
  );
}
