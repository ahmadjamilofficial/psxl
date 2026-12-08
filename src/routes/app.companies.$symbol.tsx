import { ClientOnly, createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AnalyticalPageLayout, AnalyticalPanel } from "@/components/market/AnalyticalPageLayout";
import { ChartWorkspace } from "@/components/market/ChartWorkspace";
import { MarketTicker } from "@/components/market/MarketTicker";
import {
  bollinger,
  dailyReturns,
  findPsxCompany,
  maxDrawdown,
  rsi,
  sma,
  useHistoricalSeries,
  useMarketStatus,
  usePsxQuote,
  type ChartRange,
} from "@/lib/market";

export const Route = createFileRoute("/app/companies/$symbol")({
  component: CompanyResearchPage,
});

function formatPkr(n: number) {
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

function formatPct(n: number) {
  if (!Number.isFinite(n)) return "—";
  return `${n > 0 ? "+" : ""}${n.toFixed(2)}%`;
}

function CompanyResearchPage() {
  const { symbol: raw } = Route.useParams();
  const symbol = raw.trim().toUpperCase();
  const [range, setRange] = useState<ChartRange>("1y");
  const company = findPsxCompany(symbol);
  const status = useMarketStatus();
  const quote = usePsxQuote(symbol);
  const history = useHistoricalSeries(symbol, range);

  const stats = useMemo(() => {
    const points = history.data?.points ?? [];
    if (points.length < 5) return null;
    const closes = points.map((p) => p.price);
    const first = closes[0]!;
    const last = closes[closes.length - 1]!;
    const ret = (last - first) / first;
    const rets = dailyReturns(closes).slice(1);
    const mean = rets.reduce((a, b) => a + b, 0) / rets.length;
    const vol = Math.sqrt(rets.reduce((a, b) => a + (b - mean) ** 2, 0) / rets.length) * Math.sqrt(252);
    const { maxDd } = maxDrawdown(closes);
    const sma20 = sma(closes, 20).at(-1) ?? null;
    const sma50 = sma(closes, Math.min(50, closes.length)).at(-1) ?? null;
    const rsi14 = rsi(closes, 14).at(-1) ?? null;
    const bb = bollinger(closes, 20, 2);
    return {
      ret,
      vol,
      maxDd,
      sma20,
      sma50,
      rsi14,
      bbUpper: bb.upper.at(-1) ?? null,
      bbLower: bb.lower.at(-1) ?? null,
      bars: points.length,
      from: new Date(points[0]!.time).toISOString().slice(0, 10),
      to: new Date(points[points.length - 1]!.time).toISOString().slice(0, 10),
    };
  }, [history.data?.points]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <MarketTicker />
      <AnalyticalPageLayout
        title={company?.name ?? symbol}
        subtitle={`${symbol} · ${company?.sector ?? "PSX listing"} · ${company?.headquartersCity ?? "HQ not in curated directory"}`}
        status={status.data}
        freshness={quote.data?.meta.freshness ?? history.data?.meta.freshness}
        source={quote.data?.meta.source ?? history.data?.meta.source}
        fetchedAt={quote.data?.meta.fetchedAt ?? history.data?.meta.fetchedAt}
        fullBleed
        actions={
          quote.data && Number.isFinite(quote.data.price) ? (
            <div className="text-right">
              <p className="tnum text-2xl font-semibold">{formatPkr(quote.data.price)} PKR</p>
              <p
                className="tnum text-sm font-medium"
                style={{
                  color:
                    quote.data.changePercent > 0 ? "var(--ok)" : quote.data.changePercent < 0 ? "var(--bad)" : "var(--ink-2)",
                }}
              >
                {formatPct(quote.data.changePercent)}
              </p>
            </div>
          ) : null
        }
      >
        <div className="space-y-4 pb-6">
          <ClientOnly fallback={<div className="h-[520px] animate-pulse rounded-xl bg-surface" />}>
            <ChartWorkspace
              points={history.data?.points ?? []}
              bars={history.data?.bars}
              range={range}
              onRange={setRange}
              height={520}
              loading={history.isLoading}
              error={
                history.isError
                  ? (history.error as Error).message
                  : history.data?.meta.error && !history.data.points.length
                    ? history.data.meta.error
                    : null
              }
            />
          </ClientOnly>

          <div className="grid gap-4 lg:grid-cols-3">
            <AnalyticalPanel title="Price performance" subtitle={stats ? `${stats.from} → ${stats.to}` : "Requires history"}>
              {stats ? (
                <dl className="grid grid-cols-2 gap-3 text-sm">
                  <Stat label="Period return" value={formatPct(stats.ret * 100)} tone={stats.ret >= 0 ? "ok" : "bad"} />
                  <Stat label="Observations" value={String(stats.bars)} />
                  <Stat label="Ann. volatility" value={formatPct(stats.vol * 100)} />
                  <Stat label="Max drawdown" value={formatPct(stats.maxDd * 100)} tone="bad" />
                </dl>
              ) : (
                <p className="text-sm" style={{ color: "var(--ink-3)" }}>
                  Not enough published EOD points to compute performance.
                </p>
              )}
            </AnalyticalPanel>
            <AnalyticalPanel title="Moving averages" subtitle="From EOD closes">
              {stats ? (
                <dl className="space-y-2 text-sm">
                  <Stat label="SMA 20" value={stats.sma20 == null ? "—" : formatPkr(stats.sma20)} />
                  <Stat label="SMA 50" value={stats.sma50 == null ? "—" : formatPkr(stats.sma50)} />
                  <Stat label="RSI 14" value={stats.rsi14 == null ? "—" : stats.rsi14.toFixed(1)} />
                  <Stat
                    label="Bollinger 20"
                    value={
                      stats.bbLower == null || stats.bbUpper == null
                        ? "—"
                        : `${formatPkr(stats.bbLower)} – ${formatPkr(stats.bbUpper)}`
                    }
                  />
                </dl>
              ) : (
                <p className="text-sm" style={{ color: "var(--ink-3)" }}>
                  Indicators require a published close series.
                </p>
              )}
            </AnalyticalPanel>
            <AnalyticalPanel title="Profile" subtitle="Curated public metadata only">
              {company ? (
                <dl className="space-y-2 text-sm">
                  <div>
                    <dt style={{ color: "var(--ink-3)" }}>Sector</dt>
                    <dd>{company.sector}</dd>
                  </div>
                  <div>
                    <dt style={{ color: "var(--ink-3)" }}>Headquarters</dt>
                    <dd>
                      {company.headquartersCity ?? "Not verified"}
                      {company.headquartersRegion ? `, ${company.headquartersRegion}` : ""}
                    </dd>
                  </div>
                  <div>
                    <dt style={{ color: "var(--ink-3)" }}>Location note</dt>
                    <dd className="text-xs leading-5" style={{ color: "var(--ink-2)" }}>
                      {company.locationNote}
                    </dd>
                  </div>
                  <Link
                    to="/app/market-geography"
                    className="inline-flex text-xs font-semibold"
                    style={{ color: "var(--color-accent)" }}
                  >
                    View on geography map →
                  </Link>
                </dl>
              ) : (
                <p className="text-sm" style={{ color: "var(--warn)" }}>
                  {symbol} is not in the curated PSX directory. Charting still uses the PSX EOD feed when the
                  symbol exists on the exchange.
                </p>
              )}
            </AnalyticalPanel>
          </div>

          <AnalyticalPanel
            title="Data limitations"
            subtitle="Fundamental statements, dividends, and forecasts are shown only when a verified source exists"
          >
            <p className="text-sm leading-6" style={{ color: "var(--ink-2)" }}>
              This page does not invent revenue, earnings, valuation multiples, or corporate announcements.
              Price statistics are computed from the PSX EOD series returned by the market-data API. For ledger
              holdings of this name, open{" "}
              <Link to="/app/portfolio" className="font-semibold underline">
                Portfolio
              </Link>
              . For statistical modelling, open{" "}
              <Link to="/app/quantitative-lab" className="font-semibold underline">
                Quantitative Lab
              </Link>
              .
            </p>
          </AnalyticalPanel>
        </div>
      </AnalyticalPageLayout>
    </div>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "ok" | "bad";
}) {
  return (
    <div>
      <dt className="text-xs" style={{ color: "var(--ink-3)" }}>
        {label}
      </dt>
      <dd
        className="tnum mt-0.5 font-semibold"
        style={{ color: tone === "ok" ? "var(--ok)" : tone === "bad" ? "var(--bad)" : "var(--color-text)" }}
      >
        {value}
      </dd>
    </div>
  );
}
