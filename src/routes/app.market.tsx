import { ClientOnly, createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { AnalyticalPageLayout, AnalyticalPanel } from "@/components/market/AnalyticalPageLayout";
import { ChartWorkspace } from "@/components/market/ChartWorkspace";
import { MarketTicker } from "@/components/market/MarketTicker";
import { SymbolLink } from "@/components/market/FinancialDataTable";
import {
  findPsxCompany,
  PSX_INDICES,
  useHistoricalSeries,
  useMarketStatus,
  useMarketUniverseAnalytics,
  usePsxQuote,
  type ChartRange,
} from "@/lib/market";

export const Route = createFileRoute("/app/market")({
  validateSearch: (search: Record<string, unknown>) => ({
    symbol: typeof search.symbol === "string" ? search.symbol : undefined,
  }),
  component: MarketTerminalPage,
});

function formatPkr(n: number) {
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

function formatPct(n: number) {
  if (!Number.isFinite(n)) return "—";
  return `${n > 0 ? "+" : ""}${n.toFixed(2)}%`;
}

export function MarketTerminalPage() {
  const { symbol: requestedSymbol } = Route.useSearch();
  const [symbol, setSymbol] = useState<string>("KSE100");
  const [range, setRange] = useState<ChartRange>("1mo");
  useEffect(() => {
    if (requestedSymbol) setSymbol(requestedSymbol.toUpperCase());
  }, [requestedSymbol]);
  const status = useMarketStatus();
  const quote = usePsxQuote(symbol);
  const history = useHistoricalSeries(symbol, range);
  const universe = useMarketUniverseAnalytics();

  const selectable = useMemo(() => {
    const dynamic = (universe.data?.symbols ?? universe.data?.quotes ?? []).map((item) => ({
      symbol: item.symbol,
      label: item.name ?? item.symbol,
      kind: "equity" as const,
    }));
    const bySymbol = new Map([
      ...PSX_INDICES.map((i) => [i.symbol, { symbol: i.symbol, label: i.label, kind: "index" as const }] as const),
      ...dynamic.map((item) => [item.symbol, item] as const),
    ]);
    return [...bySymbol.values()];
  }, [universe.data?.symbols, universe.data?.quotes]);

  const company = findPsxCompany(symbol) ?? universe.data?.symbols.find((q) => q.symbol === symbol) ?? universe.data?.quotes.find((q) => q.symbol === symbol);
  const indexMeta = PSX_INDICES.find((i) => i.symbol === symbol);

  const movers = useMemo(() => {
    const quotes = universe.data?.quotes ?? [];
    const sorted = [...quotes].filter((q) => Number.isFinite(q.changePercent));
    const gainers = [...sorted].sort((a, b) => b.changePercent - a.changePercent).slice(0, 8);
    const losers = [...sorted].sort((a, b) => a.changePercent - b.changePercent).slice(0, 8);
    return { gainers, losers };
  }, [universe.data?.quotes]);

  const freshness = quote.data?.meta.freshness ?? history.data?.meta.freshness;
  const source = quote.data?.meta.source ?? history.data?.meta.source;
  const fetchedAt = quote.data?.meta.fetchedAt ?? history.data?.meta.fetchedAt;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <MarketTicker />
      <AnalyticalPageLayout
        title="Market Terminal"
        subtitle="PSX indices and the exchange-wide published market-watch universe, with historical series where available."
        status={status.data}
        freshness={freshness}
        source={source}
        fetchedAt={fetchedAt}
        fullBleed
        actions={
          <select
            aria-label="Symbol"
            value={symbol}
            onChange={(e) => setSymbol(e.target.value)}
            className="rounded-md px-3 py-2 text-sm"
            style={{ border: "1px solid var(--hairline)", background: "var(--surface-sunken)", color: "var(--color-text)" }}
          >
            <optgroup label="Indices">
              {selectable.filter((s) => s.kind === "index").map((s) => (
                <option key={s.symbol} value={s.symbol}>
                  {s.symbol} — {s.label}
                </option>
              ))}
            </optgroup>
            <optgroup label="Companies">
              {selectable.filter((s) => s.kind === "equity").map((s) => (
                <option key={s.symbol} value={s.symbol}>
                  {s.symbol} — {s.label}
                </option>
              ))}
            </optgroup>
          </select>
        }
      >
        <div className="grid min-h-0 gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
          <div className="min-h-[520px]">
            <ClientOnly
              fallback={
                <div
                  className="flex h-[520px] items-center justify-center text-sm"
                  style={{ border: "1px solid var(--hairline)", color: "var(--ink-3)" }}
                >
                  Loading chart workspace…
                </div>
              }
            >
              <ChartWorkspace
                points={history.data?.points ?? []}
                bars={history.data?.bars}
                range={range}
                onRange={setRange}
                height={560}
                loading={history.isLoading}
                error={
                  history.isError
                    ? (history.error as Error).message
                    : history.data?.meta.error && !(history.data?.points.length)
                      ? history.data.meta.error
                      : null
                }
              />
            </ClientOnly>
          </div>

          <div className="space-y-4">
            <AnalyticalPanel title="Selected quote" subtitle={company?.name ?? indexMeta?.label ?? symbol}>
              {quote.isLoading ? (
                <p className="text-sm" style={{ color: "var(--ink-3)" }}>
                  Loading quote…
                </p>
              ) : quote.data && Number.isFinite(quote.data.price) ? (
                <div className="space-y-3">
                  <p className="tnum text-3xl font-semibold tracking-tight">
                    {formatPkr(quote.data.price)}{" "}
                    <span className="text-sm font-medium" style={{ color: "var(--ink-3)" }}>
                      PKR
                    </span>
                  </p>
                  <p
                    className="tnum text-sm font-medium"
                    style={{
                      color:
                        quote.data.changePercent > 0
                          ? "var(--ok)"
                          : quote.data.changePercent < 0
                            ? "var(--bad)"
                            : "var(--ink-2)",
                    }}
                  >
                    {formatPct(quote.data.change)} ({formatPct(quote.data.changePercent)})
                  </p>
                  <dl className="grid grid-cols-2 gap-2 text-xs" style={{ color: "var(--ink-3)" }}>
                    <div>
                      <dt>Last updated</dt>
                      <dd className="tnum mt-0.5" style={{ color: "var(--ink-2)" }}>
                        {new Date(quote.data.lastUpdated).toLocaleString()}
                      </dd>
                    </div>
                    <div>
                      <dt>Freshness</dt>
                      <dd className="mt-0.5" style={{ color: "var(--ink-2)" }}>
                        {quote.data.meta.freshness}
                      </dd>
                    </div>
                  </dl>
                  {company ? (
                    <Link
                      to="/app/companies/$symbol"
                      params={{ symbol: company.symbol }}
                      className="inline-flex text-xs font-semibold"
                      style={{ color: "var(--color-accent)" }}
                    >
                      Open company research →
                    </Link>
                  ) : null}
                </div>
              ) : (
                <p className="text-sm" style={{ color: "var(--warn)" }}>
                  No verified quote available for {symbol}.
                </p>
              )}
            </AnalyticalPanel>

            <AnalyticalPanel title="Gainers" subtitle="Universe session change %">
              <MoverList rows={movers.gainers} empty="No advancing names in the loaded universe." />
            </AnalyticalPanel>

            <AnalyticalPanel title="Losers" subtitle="Universe session change %">
              <MoverList rows={movers.losers} empty="No declining names in the loaded universe." />
            </AnalyticalPanel>
          </div>
        </div>
      </AnalyticalPageLayout>
    </div>
  );
}

function MoverList({
  rows,
  empty,
}: {
  rows: Array<{ symbol: string; changePercent: number; price: number }>;
  empty: string;
}) {
  if (!rows.length) {
    return (
      <p className="text-xs" style={{ color: "var(--ink-3)" }}>
        {empty}
      </p>
    );
  }
  return (
    <ul className="space-y-2">
      {rows.map((q) => (
        <li key={q.symbol} className="flex items-center justify-between gap-2 text-xs">
          <SymbolLink symbol={q.symbol} />
          <span className="tnum" style={{ color: "var(--ink-3)" }}>
            {formatPkr(q.price)}
          </span>
          <span
            className="tnum font-semibold"
            style={{ color: q.changePercent >= 0 ? "var(--ok)" : "var(--bad)" }}
          >
            {formatPct(q.changePercent)}
          </span>
        </li>
      ))}
    </ul>
  );
}
