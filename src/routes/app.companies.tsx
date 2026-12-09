import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { DEMO_ORG_ID, useAuth } from "@/lib/auth-context";
import { AnalyticalPageLayout, AnalyticalPanel } from "@/components/market/AnalyticalPageLayout";
import { FinancialDataTable, SymbolLink, type Column } from "@/components/market/FinancialDataTable";
import { MarketTreemap } from "@/components/market/MarketTreemap";
import {
  PSX_COMPANIES,
  PSX_SECTORS,
  useMarketStatus,
  useMarketUniverseAnalytics,
} from "@/lib/market";

export const Route = createFileRoute("/app/companies")({
  component: CompaniesDirectoryPage,
});

function formatPkr(n: number) {
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

function formatPct(n: number) {
  if (!Number.isFinite(n)) return "—";
  return `${n > 0 ? "+" : ""}${n.toFixed(2)}%`;
}

type CompanyRow = {
  id: string;
  symbol: string;
  name: string;
  sector: string;
  city: string;
  price: number | null;
  changePercent: number | null;
};

export function CompaniesDirectoryPage() {
  const { profile } = useAuth();
  const demoMode = profile?.org_id === DEMO_ORG_ID;
  const [query, setQuery] = useState("");
  const [sector, setSector] = useState<string>("ALL");
  const [mode, setMode] = useState<"table" | "treemap">("table");
  const status = useMarketStatus();
  const universe = useMarketUniverseAnalytics();

  const quoteMap = useMemo(() => {
    const map = new Map<string, { price: number; changePercent: number }>();
    for (const q of universe.data?.quotes ?? []) {
      if (Number.isFinite(q.price)) map.set(q.symbol, { price: q.price, changePercent: q.changePercent });
    }
    return map;
  }, [universe.data?.quotes]);

  const rows: CompanyRow[] = useMemo(() => {
    const q = query.trim().toUpperCase();
    const master = new Map<string, { symbol: string; name: string; sector?: string }>();
    for (const company of PSX_COMPANIES) master.set(company.symbol, {
      symbol: company.symbol, name: company.name, sector: company.sector,
    });
    for (const item of universe.data?.symbols ?? []) master.set(item.symbol, {
      symbol: item.symbol, name: item.name, sector: item.sector,
    });
    for (const quote of universe.data?.quotes ?? []) if (!master.has(quote.symbol)) master.set(quote.symbol, {
      symbol: quote.symbol, name: quote.name ?? quote.symbol, sector: quote.sector,
    });
    return [...master.values()]
      .map((item) => {
        const profile = PSX_COMPANIES.find((company) => company.symbol === item.symbol);
        const resolvedSector = item.sector ?? profile?.sector ?? "Unclassified";
        return {
          id: item.symbol,
          symbol: item.symbol,
          name: item.name || profile?.name || item.symbol,
          sector: resolvedSector,
          city: profile?.headquartersCity ?? "—",
          price: quoteMap.get(item.symbol)?.price ?? null,
          changePercent: quoteMap.get(item.symbol)?.changePercent ?? null,
        };
      })
      .filter((row) => sector === "ALL" || row.sector === sector)
      .filter((row) => !q || row.symbol.includes(q) || row.name.toUpperCase().includes(q) || row.sector.toUpperCase().includes(q));
  }, [query, sector, quoteMap, universe.data?.symbols, universe.data?.quotes]);

  const treemapQuotes = useMemo(() => {
    const symbols = new Set(rows.map((r) => r.symbol));
    return (universe.data?.quotes ?? []).filter((q) => symbols.has(q.symbol));
  }, [rows, universe.data?.quotes]);

  const columns: Column<CompanyRow>[] = [
    {
      key: "symbol",
      label: "Symbol",
      sortValue: (r) => r.symbol,
      render: (r) => <SymbolLink symbol={r.symbol} />,
    },
    {
      key: "name",
      label: "Company",
      sortValue: (r) => r.name,
      render: (r) => (
        <a
          href={demoMode ? "/demo?view=company&symbol=" + encodeURIComponent(r.symbol) : "/app/companies/" + encodeURIComponent(r.symbol)}
          className="hover:underline"
          style={{ color: "var(--ink-2)" }}
        >
          {r.name}
        </a>
      ),
    },
    {
      key: "sector",
      label: "Sector",
      sortValue: (r) => r.sector,
      render: (r) => r.sector,
    },
    {
      key: "city",
      label: "HQ city",
      sortValue: (r) => r.city,
      render: (r) => r.city,
    },
    {
      key: "price",
      label: "Price (PKR)",
      align: "right",
      sortValue: (r) => r.price ?? -Infinity,
      render: (r) => (
        <span className="tnum">{r.price == null ? "—" : formatPkr(r.price)}</span>
      ),
    },
    {
      key: "change",
      label: "Change %",
      align: "right",
      sortValue: (r) => r.changePercent ?? -Infinity,
      render: (r) =>
        r.changePercent == null ? (
          <span style={{ color: "var(--ink-3)" }}>—</span>
        ) : (
          <span
            className="tnum font-medium"
            style={{ color: r.changePercent >= 0 ? "var(--ok)" : "var(--bad)" }}
          >
            {formatPct(r.changePercent)}
          </span>
        ),
    },
  ];

  return (
    <AnalyticalPageLayout
      title="Companies"
      subtitle="PSX instrument master and discovered market-watch symbols · verified quotes appear when PSX publishes a session price."
      status={status.data}
      freshness={universe.data?.breadth.meta.freshness}
      source={universe.data?.breadth.meta.source}
      fetchedAt={universe.data?.breadth.meta.fetchedAt}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search symbol or name"
            className="rounded-md px-3 py-2 text-sm"
            style={{ border: "1px solid var(--hairline)", background: "var(--surface-sunken)", minWidth: 180 }}
          />
          <select
            value={sector}
            onChange={(e) => setSector(e.target.value)}
            className="rounded-md px-3 py-2 text-sm"
            style={{ border: "1px solid var(--hairline)", background: "var(--surface-sunken)" }}
          >
            <option value="ALL">All sectors</option>
            {[...new Set([...PSX_SECTORS, ...(universe.data?.symbols ?? []).map((item) => item.sector).filter((value): value is string => Boolean(value))])].sort().map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <div className="inline-flex overflow-hidden rounded-md" style={{ border: "1px solid var(--hairline)" }}>
            <button
              type="button"
              onClick={() => setMode("table")}
              className="px-3 py-2 text-xs font-semibold"
              style={{
                background: mode === "table" ? "var(--surface-sunken)" : "transparent",
                color: "var(--color-text)",
              }}
            >
              Table
            </button>
            <button
              type="button"
              onClick={() => setMode("treemap")}
              className="px-3 py-2 text-xs font-semibold"
              style={{
                background: mode === "treemap" ? "var(--surface-sunken)" : "transparent",
                color: "var(--color-text)",
                borderLeft: "1px solid var(--hairline)",
              }}
            >
              Treemap
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs" style={{ color: "var(--ink-3)" }}>
        <span>{rows.length.toLocaleString()} matching instruments</span>
        <span>{(universe.data?.symbols?.length ?? 0).toLocaleString()} PSX directory records · {(universe.data?.quotes?.length ?? 0).toLocaleString()} verified quote rows</span>
      </div>
      <AnalyticalPanel
        title={mode === "table" ? "Directory" : "Performance map"}
        subtitle={`${rows.length} companies · quotes may be delayed or unavailable`}
      >
        {mode === "table" ? (
          <FinancialDataTable rows={rows} columns={columns} initialSortKey="symbol" />
        ) : universe.isLoading ? (
          <p className="text-sm" style={{ color: "var(--ink-3)" }}>
            Loading quotes for treemap…
          </p>
        ) : (
          <MarketTreemap quotes={treemapQuotes} height={560} />
        )}
      </AnalyticalPanel>
      </div>
    </AnalyticalPageLayout>
  );
}
