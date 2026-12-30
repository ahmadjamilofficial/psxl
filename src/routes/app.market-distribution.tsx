import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import { AnalyticalPageLayout, AnalyticalPanel } from "@/components/market/AnalyticalPageLayout";
import { FinancialDataTable, SymbolLink, type Column } from "@/components/market/FinancialDataTable";
import { MarketTreemap } from "@/components/market/MarketTreemap";
import {
  findPsxCompany,
  useMarketStatus,
  useMarketUniverseAnalytics,
} from "@/lib/market";

export const Route = createFileRoute("/app/market-distribution")({
  component: MarketDistributionPage,
});

function formatPkr(n: number) {
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

function formatPct(n: number) {
  if (!Number.isFinite(n)) return "—";
  return `${n > 0 ? "+" : ""}${n.toFixed(2)}%`;
}

function sizeWeight(symbol: string): number {
  const hint = findPsxCompany(symbol)?.marketCapHint;
  if (hint === "mega") return 8;
  if (hint === "large") return 5;
  if (hint === "mid") return 3;
  if (hint === "small") return 2;
  return 2.5;
}

type RankRow = {
  id: string;
  symbol: string;
  name: string;
  sector: string;
  price: number | null;
  changePercent: number | null;
};

export function MarketDistributionPage() {
  const status = useMarketStatus();
  const universe = useMarketUniverseAnalytics();
  const quotes = universe.data?.quotes ?? [];
  const sectors = universe.data?.sectors ?? [];
  const listings = useMemo(() => {
    const master = new Map<string, { symbol: string; name: string; sector?: string }>();
    for (const item of universe.data?.symbols ?? []) master.set(item.symbol, item);
    for (const quote of quotes) if (!master.has(quote.symbol)) master.set(quote.symbol, {
      symbol: quote.symbol, name: quote.name ?? quote.symbol, sector: quote.sector,
    });
    return [...master.values()];
  }, [universe.data?.symbols, quotes]);
  const listingSectors = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of listings) {
      const sector = item.sector || "Unclassified";
      counts.set(sector, (counts.get(sector) ?? 0) + 1);
    }
    return [...counts.entries()].map(([sector, constituents]) => ({ sector, constituents }));
  }, [listings]);

  const verifiedMoveQuotes = useMemo(
    () => quotes.filter((q) =>
      q.qualityStatus === "VALID" &&
      Number.isFinite(q.price) && q.price > 0 &&
      Number.isFinite(q.changePercent) && Number.isFinite(q.change)
    ),
    [quotes],
  );
  const scatter = useMemo(
    () =>
      verifiedMoveQuotes
        .map((q) => ({
          symbol: q.symbol,
          x: sizeWeight(q.symbol),
          y: q.changePercent,
          z: Math.max(0.5, Math.abs(q.changePercent)),
          fill: q.changePercent >= 0 ? "var(--ok)" : "var(--bad)",
        })),
    [verifiedMoveQuotes],
  );

  const tableRows: RankRow[] = useMemo(
    () => listings.map((item) => {
      const quote = quotes.find((q) => q.symbol === item.symbol);
      const company = findPsxCompany(item.symbol);
      return {
        id: item.symbol,
        symbol: item.symbol,
        name: item.name || company?.name || item.symbol,
        sector: item.sector || company?.sector || "Unclassified",
        price: quote && Number.isFinite(quote.price) ? quote.price : null,
        changePercent: quote?.qualityStatus === "VALID" && Number.isFinite(quote.changePercent)
          ? quote.changePercent : null,
      };
    }),
    [listings, quotes],
  );

  const columns: Column<RankRow>[] = [
    {
      key: "symbol",
      label: "Symbol",
      sortValue: (r) => r.symbol,
      render: (r) => <SymbolLink symbol={r.symbol} />,
    },
    {
      key: "name",
      label: "Name",
      sortValue: (r) => r.name,
      render: (r) => <span style={{ color: "var(--ink-2)" }}>{r.name}</span>,
    },
    {
      key: "sector",
      label: "Sector",
      sortValue: (r) => r.sector,
      render: (r) => r.sector,
    },
    {
      key: "price",
      label: "Price (PKR)",
      align: "right",
      sortValue: (r) => r.price ?? -Infinity,
      render: (r) => <span className="tnum">{r.price == null ? "—" : formatPkr(r.price)}</span>,
    },
    {
      key: "change",
      label: "Change %",
      align: "right",
      sortValue: (r) => r.changePercent ?? -Infinity,
      render: (r) => r.changePercent == null ? (
        <span style={{ color: "var(--ink-3)" }}>—</span>
      ) : (
        <span className="tnum font-medium" style={{ color: r.changePercent >= 0 ? "var(--ok)" : "var(--bad)" }}>
          {formatPct(r.changePercent)}
        </span>
      ),
    },
  ];

  return (
    <AnalyticalPageLayout
      title="Market Distribution"
      subtitle="PSX instrument coverage, independently validated session moves, and sector-level participation."
      status={status.data}
      freshness={universe.data?.breadth.meta.freshness}
      source={universe.data?.breadth.meta.source}
      fetchedAt={universe.data?.breadth.meta.fetchedAt}
    >
      {universe.isLoading ? (
        <p className="text-sm" style={{ color: "var(--ink-3)" }}>
          Loading universe quotes…
        </p>
      ) : universe.isError ? (
        <p className="text-sm" style={{ color: "var(--bad)" }}>
          Universe analytics unavailable. {(universe.error as Error).message}
        </p>
      ) : (
        <div className="space-y-5">
          <AnalyticalPanel title="PSX listing treemap" subtitle="Equal-size proxy · green/red = independently validated session move · neutral = price-only or unavailable quote">
            <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs" style={{ color: "var(--ink-3)" }}><span>{listings.length.toLocaleString()} listed instruments</span><span>{quotes.length.toLocaleString()} price observations</span><span>{verifiedMoveQuotes.length.toLocaleString()} verified session moves</span><span>{Math.max(0, listings.length - quotes.length).toLocaleString()} without a current price</span></div><MarketTreemap quotes={quotes} listings={listings} height={480} />
          </AnalyticalPanel>

          <div className="grid gap-4 xl:grid-cols-2">
            <AnalyticalPanel
              title="Size vs change"
              subtitle="Verified session moves only · X = approximate size weight · Y = change % · bubble = |change|"
            >
              <ClientOnly fallback={<div className="h-80 animate-pulse rounded-lg bg-[var(--surface-sunken)]" />}>
                <div className="h-80">
                  {scatter.length ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <ScatterChart margin={{ top: 8, right: 12, bottom: 8, left: 0 }}>
                        <CartesianGrid stroke="var(--hairline)" />
                        <XAxis
                          type="number"
                          dataKey="x"
                          name="Size weight"
                          tick={{ fontSize: 11, fill: "var(--ink-3)" }}
                          label={{ value: "Approx size", position: "insideBottom", offset: -2, fill: "var(--ink-3)", fontSize: 11 }}
                        />
                        <YAxis
                          type="number"
                          dataKey="y"
                          name="Change %"
                          tick={{ fontSize: 11, fill: "var(--ink-3)" }}
                          unit="%"
                        />
                        <ZAxis type="number" dataKey="z" range={[40, 280]} />
                        <Tooltip
                          cursor={{ strokeDasharray: "3 3" }}
                          contentStyle={{
                            background: "var(--surface)",
                            border: "1px solid var(--hairline)",
                            borderRadius: 8,
                            fontSize: 12,
                            color: "var(--ink-1)",
                            boxShadow: "var(--shadow-hover)",
                          }}
                          labelStyle={{ color: "var(--ink-1)", fontWeight: 600 }}
                          itemStyle={{ color: "var(--ink-1)" }}
                          wrapperStyle={{ zIndex: 50, outline: "none" }}
                          formatter={(value: number, name: string) =>
                            name === "y" || name === "Change %"
                              ? [formatPct(value), "Change"]
                              : [value, name]
                          }
                          labelFormatter={(_, payload) => payload?.[0]?.payload?.symbol ?? ""}
                        />
                        <Scatter data={scatter} fill="var(--color-accent)">
                          {scatter.map((p) => (
                            <Cell key={p.symbol} fill={p.fill} />
                          ))}
                        </Scatter>
                      </ScatterChart>
                    </ResponsiveContainer>
                  ) : (
                    <p className="flex h-full items-center justify-center text-sm" style={{ color: "var(--ink-3)" }}>
                      No independently verified session moves are available. Price-only observations are intentionally excluded from this chart.
                    </p>
                  )}
                </div>
              </ClientOnly>
            </AnalyticalPanel>

            <AnalyticalPanel title="Sector distribution" subtitle={sectors.length ? "Equal-weight average of independently validated session returns" : "Listed instrument counts by sector · no verified session returns are available"}>
              <ClientOnly fallback={<div className="h-80 animate-pulse rounded-lg bg-[var(--surface-sunken)]" />}>
                <div className="h-80">
                  {sectors.length ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={sectors.map((s) => ({
                          sector: s.sector.length > 18 ? `${s.sector.slice(0, 16)}…` : s.sector,
                          full: s.sector,
                          returnPercent: s.returnPercent,
                          constituents: s.constituents,
                        }))}
                        layout="vertical"
                        margin={{ left: 8, right: 12, top: 4, bottom: 4 }}
                      >
                        <CartesianGrid stroke="var(--hairline)" horizontal={false} />
                        <XAxis type="number" tick={{ fontSize: 10, fill: "var(--ink-3)" }} unit="%" />
                        <YAxis type="category" dataKey="sector" width={110} tick={{ fontSize: 10, fill: "var(--ink-2)" }} />
                        <Tooltip
                          contentStyle={{
                            background: "var(--surface)",
                            border: "1px solid var(--hairline)",
                            borderRadius: 8,
                            fontSize: 12,
                            color: "var(--ink-1)",
                            boxShadow: "var(--shadow-hover)",
                          }}
                          labelStyle={{ color: "var(--ink-1)", fontWeight: 600 }}
                          itemStyle={{ color: "var(--ink-1)" }}
                          wrapperStyle={{ zIndex: 50, outline: "none" }}
                          formatter={(v: number) => [formatPct(v), "Avg return"]}
                          labelFormatter={(_, payload) => payload?.[0]?.payload?.full ?? ""}
                        />
                        <Bar dataKey="returnPercent" radius={[0, 3, 3, 0]}>
                          {sectors.map((s) => (
                            <Cell
                              key={s.sector}
                              fill={s.returnPercent >= 0 ? "var(--ok)" : "var(--bad)"}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  ) : listingSectors.length ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={listingSectors.map((s) => ({
                        sector: s.sector.length > 18 ? `${s.sector.slice(0, 16)}…` : s.sector,
                        full: s.sector,
                        constituents: s.constituents,
                      }))} layout="vertical" margin={{ left: 8, right: 12, top: 4, bottom: 4 }}>
                        <CartesianGrid stroke="var(--hairline)" horizontal={false} />
                        <XAxis type="number" tick={{ fontSize: 10, fill: "var(--ink-3)" }} />
                        <YAxis type="category" dataKey="sector" width={110} tick={{ fontSize: 10, fill: "var(--ink-2)" }} />
                        <Tooltip contentStyle={{ background: "var(--surface)", border: "1px solid var(--hairline)", borderRadius: 8, fontSize: 12 }} labelFormatter={(_, payload) => payload?.[0]?.payload?.full ?? ""} />
                        <Bar dataKey="constituents" name="Listed instruments" fill="var(--color-accent)" radius={[0, 3, 3, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <p className="flex h-full items-center justify-center text-sm" style={{ color: "var(--ink-3)" }}>
                      No sector listing data is available from the PSX instrument master.
                    </p>
                  )}
                </div>
              </ClientOnly>
            </AnalyticalPanel>
          </div>

          <AnalyticalPanel title="Company ranking" subtitle="Full PSX instrument master · quote columns are populated only when PSX publishes a verified price">
            <FinancialDataTable rows={tableRows} columns={columns} initialSortKey="change" />
          </AnalyticalPanel>
        </div>
      )}
    </AnalyticalPageLayout>
  );
}
