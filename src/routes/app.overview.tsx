import { ClientOnly, createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AnalyticalPageLayout, AnalyticalPanel } from "@/components/market/AnalyticalPageLayout";
import { ChartWorkspace } from "@/components/market/ChartWorkspace";
import { MarketTicker } from "@/components/market/MarketTicker";
import { useAuth } from "@/lib/auth-context";
import { useTransactions } from "@/lib/data-hooks";
import { usePortfolioSummary } from "@/lib/financial-intelligence-hooks";
import {
  findPsxCompany,
  PSX_INDICES,
  useHistoricalSeries,
  useMarketStatus,
  useMarketUniverseAnalytics,
  usePsxIndices,
  type ChartRange,
} from "@/lib/market";
export { MissionControl } from "./app.portfolio";

export const Route = createFileRoute("/app/overview")({
  component: MarketOverviewPage,
});

function formatPkr(n: number) {
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

function formatPct(n: number) {
  if (!Number.isFinite(n)) return "—";
  return `${n > 0 ? "+" : ""}${n.toFixed(2)}%`;
}

export function MarketOverviewPage() {
  const [indexSymbol, setIndexSymbol] = useState("KSE100");
  const [range, setRange] = useState<ChartRange>("3mo");
  const { profile } = useAuth();
  const status = useMarketStatus();
  const indices = usePsxIndices();
  const history = useHistoricalSeries(indexSymbol, range);
  const universe = useMarketUniverseAnalytics();
  const { summary } = usePortfolioSummary();
  const { data: transactions = [] } = useTransactions(profile?.org_id);

  const observations = useMemo(() => {
    const sectors = universe.data?.sectors ?? [];
    const quotes = universe.data?.quotes ?? [];
    const strongest = sectors[0];
    const weakest = sectors[sectors.length - 1];
    const gainers = [...quotes].sort((a, b) => b.changePercent - a.changePercent).slice(0, 5);
    const losers = [...quotes].sort((a, b) => a.changePercent - b.changePercent).slice(0, 5);
    return { strongest, weakest, gainers, losers, breadth: universe.data?.breadth };
  }, [universe.data]);

  const recentTx = transactions.slice(0, 6);
  const selectedIndex = indices.data?.find((i) => i.symbol === indexSymbol);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <MarketTicker />
      <AnalyticalPageLayout
        title="Market Overview"
        subtitle="Briefing on PSX indices, exchange-wide market observations, and your ledger-derived portfolio position."
        status={status.data}
        freshness={selectedIndex?.meta.freshness ?? history.data?.meta.freshness}
        source={selectedIndex?.meta.source ?? history.data?.meta.source}
        fetchedAt={selectedIndex?.meta.fetchedAt ?? history.data?.meta.fetchedAt}
      >
        <div className="space-y-5">
          <div className="grid gap-3 md:grid-cols-3">
            {(indices.data ?? PSX_INDICES.map((i) => ({ symbol: i.symbol, label: i.label, price: Number.NaN, change: Number.NaN, changePercent: Number.NaN, lastUpdated: "", meta: { freshness: "UNAVAILABLE" as const } }))).map(
              (idx) => {
                const active = idx.symbol === indexSymbol;
                const missing = !Number.isFinite(idx.price);
                return (
                  <button
                    key={idx.symbol}
                    type="button"
                    onClick={() => setIndexSymbol(idx.symbol)}
                    className="rounded-xl p-4 text-left"
                    style={{
                      border: active ? "1px solid var(--hairline-strong)" : "1px solid var(--hairline)",
                      background: "var(--surface)",
                    }}
                  >
                    <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--ink-3)" }}>
                      {"label" in idx ? idx.label : idx.symbol}
                    </p>
                    <p className="tnum mt-2 text-2xl font-semibold">{missing ? "—" : formatPkr(idx.price)}</p>
                    <p
                      className="tnum mt-1 text-sm font-medium"
                      style={{
                        color: missing
                          ? "var(--ink-3)"
                          : idx.changePercent > 0
                            ? "var(--ok)"
                            : idx.changePercent < 0
                              ? "var(--bad)"
                              : "var(--ink-2)",
                      }}
                    >
                      {missing ? "No published quote" : formatPct(idx.changePercent)}
                    </p>
                    {idx.lastUpdated && Number.isFinite(Date.parse(idx.lastUpdated)) ? (
                      <p className="mt-2 text-[11px]" style={{ color: "var(--ink-3)" }}>
                        {new Date(idx.lastUpdated).toLocaleString()} · {idx.meta.freshness}
                      </p>
                    ) : (
                      <p className="mt-2 text-[11px]" style={{ color: "var(--ink-3)" }}>
                        {idx.meta.freshness ?? "UNAVAILABLE"}
                      </p>
                    )}
                  </button>
                );
              },
            )}
          </div>

          <ClientOnly fallback={<div className="h-[420px] animate-pulse rounded-xl bg-surface" />}>
            <ChartWorkspace
              points={history.data?.points ?? []}
              bars={history.data?.bars}
              range={range}
              onRange={setRange}
              height={420}
              loading={history.isLoading}
              error={history.data?.meta.error && !history.data.points.length ? history.data.meta.error : null}
            />
          </ClientOnly>

          <div className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
            <AnalyticalPanel title="Market observations" subtitle="Published PSX market-watch snapshot">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-semibold uppercase" style={{ color: "var(--ink-3)" }}>
                    Breadth
                  </p>
                  {observations.breadth ? (
                    <p className="mt-2 text-sm">
                      {observations.breadth.advancing} advancing · {observations.breadth.declining} declining ·{" "}
                      {observations.breadth.unchanged} unchanged
                    </p>
                  ) : (
                    <p className="mt-2 text-sm" style={{ color: "var(--ink-3)" }}>
                      Breadth unavailable until quotes load.
                    </p>
                  )}
                  {observations.strongest ? (
                    <p className="mt-2 text-xs" style={{ color: "var(--ok)" }}>
                      Strongest sector: {observations.strongest.sector} ({formatPct(observations.strongest.returnPercent)})
                    </p>
                  ) : null}
                  {observations.weakest ? (
                    <p className="mt-1 text-xs" style={{ color: "var(--bad)" }}>
                      Weakest sector: {observations.weakest.sector} ({formatPct(observations.weakest.returnPercent)})
                    </p>
                  ) : null}
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase" style={{ color: "var(--ink-3)" }}>
                    Gainers / losers
                  </p>
                  <ul className="mt-2 space-y-1 text-xs">
                    {observations.gainers.map((q) => (
                      <li key={`g-${q.symbol}`} className="flex justify-between">
                        <Link to="/app/companies/$symbol" params={{ symbol: q.symbol }} className="font-semibold">
                          {q.symbol}
                        </Link>
                        <span className="tnum" style={{ color: "var(--ok)" }}>
                          {formatPct(q.changePercent)}
                        </span>
                      </li>
                    ))}
                    {observations.losers.map((q) => (
                      <li key={`l-${q.symbol}`} className="flex justify-between">
                        <span className="font-semibold">{findPsxCompany(q.symbol)?.symbol ?? q.symbol}</span>
                        <span className="tnum" style={{ color: "var(--bad)" }}>
                          {formatPct(q.changePercent)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </AnalyticalPanel>

            <AnalyticalPanel
              title="Portfolio summary"
              subtitle="Ledger-derived · not marked to an invented live NAV"
              actions={
                <Link to="/app/portfolio" className="text-xs font-semibold" style={{ color: "var(--color-accent)" }}>
                  Open portfolio →
                </Link>
              }
            >
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt style={{ color: "var(--ink-3)" }}>Reported value</dt>
                  <dd className="tnum mt-1 font-semibold">
                    {summary?.totalValue != null ? formatPkr(summary.totalValue) : "—"}
                  </dd>
                </div>
                <div>
                  <dt style={{ color: "var(--ink-3)" }}>Posted trades</dt>
                  <dd className="tnum mt-1 font-semibold">{transactions.length}</dd>
                </div>
              </dl>
              <p className="mt-3 text-xs" style={{ color: "var(--ink-3)" }}>
                Recent ledger rows
              </p>
              <ul className="mt-2 space-y-1 text-xs">
                {recentTx.length === 0 ? (
                  <li style={{ color: "var(--ink-3)" }}>No posted transactions yet.</li>
                ) : (
                  recentTx.map((tx) => (
                    <li key={tx.id} className="flex justify-between gap-2">
                      <span>
                        {tx.ticker} {tx.action}
                      </span>
                      <span className="tnum" style={{ color: "var(--ink-3)" }}>
                        {tx.trade_date}
                      </span>
                    </li>
                  ))
                )}
              </ul>
            </AnalyticalPanel>
          </div>
        </div>
      </AnalyticalPageLayout>
    </div>
  );
}
