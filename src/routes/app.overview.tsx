import { ClientOnly, createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AnalyticalPageLayout, AnalyticalPanel } from "@/components/market/AnalyticalPageLayout";
import { ChartWorkspace } from "@/components/market/ChartWorkspace";
import { SymbolLink } from "@/components/market/FinancialDataTable";
import { DEMO_ORG_ID, useAuth } from "@/lib/auth-context";
import { useTransactions } from "@/lib/data-hooks";
import { usePortfolioSummary } from "@/lib/financial-intelligence-hooks";
import { planOf } from "@/lib/plans";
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
  head: () => ({ meta: [
    { title: "PSXL — Market Overview & Early Signals" },
    { name: "description", content: "Review PSX indices, market breadth, sector moves and price action in one market intelligence workspace." },
  ] }),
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
  const demoMode = profile?.org_id === DEMO_ORG_ID;
  const activePlan = planOf(profile?.plan);
  const planHighlights = activePlan.id === "free"
    ? ["Essential ledger and portfolio tracking", "Basic market and quantitative previews", "30 AI credits and 2 uploads per 30 days"]
    : activePlan.id === "investor"
      ? ["Expanded portfolio and document analysis", "Investor prediction horizons and fan-chart access", "300 AI credits and 30 uploads per 30 days"]
      : activePlan.id === "tax_pro"
        ? ["Advanced tax, reconciliation and risk intelligence", "Background tasks and specialist agents", "1,500 AI credits and high-volume uploads"]
        : ["Multi-portfolio and advanced scenario workspace", "Specialist agents and priority processing", "3,000 AI credits and high-volume uploads"];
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
      <AnalyticalPageLayout
        title="Market Intelligence"
        subtitle="Get a clearer view of market conditions, price action and emerging signals before you plan your next move."
        status={status.data}
        freshness={selectedIndex?.meta.freshness ?? history.data?.meta.freshness}
        source={selectedIndex?.meta.source ?? history.data?.meta.source}
        fetchedAt={selectedIndex?.meta.fetchedAt ?? history.data?.meta.fetchedAt}
        actions={
          <select
            aria-label="Select market index"
            value={indexSymbol}
            onChange={(event) => setIndexSymbol(event.target.value)}
            className="rounded-md px-3 py-2 text-sm"
            style={{ border: "1px solid var(--hairline)", background: "var(--surface-sunken)", color: "var(--color-text)" }}
          >
            {PSX_INDICES.map((index) => (
              <option key={index.symbol} value={index.symbol}>{index.label}</option>
            ))}
          </select>
        }
      >
        <div className="space-y-5">
          <section aria-label="Plan capabilities" className="min-w-0 rounded-xl p-4 sm:p-5" style={{ border: "1px solid var(--hairline)", background: "var(--surface)" }}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: "var(--ink-3)" }}>Workspace tier</p>
                <h2 className="mt-1 text-lg font-semibold">{activePlan.name} workspace</h2>
                <p className="mt-1 max-w-2xl text-xs leading-relaxed" style={{ color: "var(--ink-2)" }}>{activePlan.note}</p>
              </div>
              <Link to="/app/billing" className="shrink-0 rounded-lg px-3 py-2 text-xs font-semibold" style={{ border: "1px solid var(--hairline)", color: "var(--color-accent)" }}>Manage plan</Link>
            </div>
            <div className="mt-4 grid min-w-0 gap-3 sm:grid-cols-3">
              <div className="rounded-lg p-3" style={{ background: "var(--surface-sunken)" }}><p className="text-[10px] uppercase tracking-wide" style={{ color: "var(--ink-3)" }}>AI credits / 30d</p><p className="mt-1 text-xl font-semibold tnum">{activePlan.monthlyAiCredits.toLocaleString()}</p></div>
              <div className="rounded-lg p-3" style={{ background: "var(--surface-sunken)" }}><p className="text-[10px] uppercase tracking-wide" style={{ color: "var(--ink-3)" }}>Ledger / 30d</p><p className="mt-1 text-xl font-semibold tnum">{activePlan.transactionsPerMonth == null ? "Unlimited" : activePlan.transactionsPerMonth.toLocaleString()}</p></div>
              <div className="rounded-lg p-3" style={{ background: "var(--surface-sunken)" }}><p className="text-[10px] uppercase tracking-wide" style={{ color: "var(--ink-3)" }}>Uploads / 30d</p><p className="mt-1 text-xl font-semibold tnum">{activePlan.uploadsPerMonth.toLocaleString()}</p></div>
            </div>
            <ul className="mt-3 grid gap-2 text-xs sm:grid-cols-2 xl:grid-cols-3" style={{ color: "var(--ink-2)" }}>
              {planHighlights.map((item) => <li key={item} className="flex min-w-0 items-start gap-2"><span aria-hidden="true" style={{ color: "var(--color-accent)" }}>•</span><span>{item}</span></li>)}
            </ul>
            <p className="mt-3 text-[10px]" style={{ color: "var(--ink-3)" }}>Your plan controls access and limits. Actual usage and billing status remain server-authoritative.</p>
          </section>
          <div className="grid gap-3 md:grid-cols-3">
            {(() => {
              const top = [...(universe.data?.quotes ?? [])]
                .filter((quote) => Number.isFinite(quote.price) && quote.price > 0 && Number.isFinite(quote.changePercent))
                .filter((quote) => quote.peRatio != null && quote.peRatio > 0 && quote.changePercent > 0 && quote.tradedToday !== false)
                .sort((a, b) => b.changePercent - a.changePercent)[0];
              const company = top ? findPsxCompany(top.symbol) : undefined;
              const updatedAt = top?.lastUpdated && Number.isFinite(Date.parse(top.lastUpdated))
                ? new Date(top.lastUpdated).toLocaleString()
                : "Time unavailable";
              const changeLabel = top
                ? `${top.change >= 0 ? "+" : ""}${formatPkr(top.change)} PKR · ${formatPct(top.changePercent)}`
                : "No verified profitable mover";
              const cards = [
                {
                  label: "Top profitable session performer",
                  value: top ? (top.name ?? company?.name ?? top.symbol) : universe.isLoading ? "Loading market data…" : "No verified quote",
                  detail: top ? `${top.symbol} · P/E ${top.peRatio?.toFixed(2)}` : "Awaiting a verified positive-P/E quote",
                },
                {
                  label: "Session increase",
                  value: top ? formatPct(top.changePercent) : "—",
                  detail: top ? changeLabel : "No profitable positive session change available",
                  positive: Boolean(top),
                },
                {
                  label: "Latest traded rate",
                  value: top ? `${formatPkr(top.price)} PKR` : "—",
                  detail: top ? `Updated ${updatedAt}` : "Price and timestamp unavailable",
                },
              ];
              return cards.map((card) => (
                <div
                  key={card.label}
                  className="min-w-0 rounded-xl p-4"
                  style={{ border: "1px solid var(--hairline)", background: "var(--surface)" }}
                >
                  <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--ink-3)" }}>
                    {card.label}
                  </p>
                  <p
                    className="mt-2 truncate text-xl font-semibold"
                    style={{ color: card.positive ? "var(--ok)" : "var(--color-text)" }}
                    title={card.value}
                  >
                    {card.value}
                  </p>
                  <p className="mt-1 text-xs" style={{ color: "var(--ink-3)" }}>
                    {card.detail}
                  </p>
                </div>
              ));
            })()}
          </div>
          <p className="text-[11px]" style={{ color: "var(--ink-3)" }}>
            Ranked by positive session change among traded companies with a positive reported P/E (an earnings-based screen). P/E and price moves are not guarantees of future returns or a buy recommendation.
          </p>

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
                        <SymbolLink symbol={q.symbol} />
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
                <Link to={demoMode ? "/demo?view=portfolio" : "/app/portfolio"} className="text-xs font-semibold" style={{ color: "var(--color-accent)" }}>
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
