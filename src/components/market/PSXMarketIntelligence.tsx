import { ClientOnly, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { DEMO_ORG_ID, useAuth } from "@/lib/auth-context";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AnalyticalPageLayout, AnalyticalPanel } from "@/components/market/AnalyticalPageLayout";
import { ChartWorkspace } from "@/components/market/ChartWorkspace";
import { MarketTreemap } from "@/components/market/MarketTreemap";
import { SymbolLink } from "@/components/market/FinancialDataTable";
import {
  classifyRegime,
  dailyReturns,
  regimeLabel,
  rollingVolatility,
  useHistoricalSeries,
  type ChartRange,
  useMarketStatus,
  useMarketUniverseAnalytics,
} from "@/lib/market";


function formatPct(n: number) {
  if (!Number.isFinite(n)) return "—";
  return `${n > 0 ? "+" : ""}${n.toFixed(2)}%`;
}

export function PsxMarketIntelligence() {
  const { profile } = useAuth();
  const demoMode = profile?.org_id === DEMO_ORG_ID;
  const status = useMarketStatus();
  const universe = useMarketUniverseAnalytics();
  const [chartRange, setChartRange] = useState<ChartRange>("1y");
  const kse = useHistoricalSeries("KSE100", "1y");
  const chartHistory = useHistoricalSeries("KSE100", chartRange);

  const regime = useMemo(
    () => (kse.data?.points.length ? classifyRegime(kse.data.points) : null),
    [kse.data?.points],
  );

  const volChart = useMemo(() => {
    const points = kse.data?.points ?? [];
    if (points.length < 25) return [];
    const closes = points.map((p) => p.price);
    const rets = dailyReturns(closes);
    const vol = rollingVolatility(rets, 20);
    return points
      .map((p, i) => ({
        t: new Date(p.time).toISOString().slice(0, 10),
        vol: vol[i] == null ? null : Number((vol[i]! * 100).toFixed(2)),
      }))
      .filter((d) => d.vol != null);
  }, [kse.data?.points]);

  const breadth = universe.data?.breadth;
  const sectors = universe.data?.sectors ?? [];
  const quotes = universe.data?.quotes ?? [];

  const activity = useMemo(() => {
    const asOf = breadth?.asOf ?? new Date().toISOString();
    const reviewRequiredCount = quotes.filter((q) => q.qualityStatus !== "VALID").length;
    return [...quotes]
      .filter((q) => q.qualityStatus === "VALID" && Number.isFinite(q.changePercent) && Math.abs(q.changePercent) >= 2.5)
      .sort((a, b) => Math.abs(b.changePercent) - Math.abs(a.changePercent))
      .slice(0, 12)
      .map((q) => ({
        symbol: q.symbol,
        changePercent: q.changePercent,
        asOf: q.lastUpdated || asOf,
        evidence: "EOD / published quote batch vs prior close; not executed-trade or Level 2 evidence",
      }));
  }, [quotes, breadth?.asOf]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <AnalyticalPageLayout
        title="Market Intelligence"
        subtitle="Regime, breadth, and sector structure from the published PSX market-watch snapshot. Classifications are heuristic."
        status={status.data}
        freshness={universe.data?.breadth.meta.freshness ?? "END_OF_DAY"}
        source={universe.data?.breadth.meta.source}
        fetchedAt={universe.data?.breadth.meta.fetchedAt}
      >
        <div className="space-y-5">
          <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
            <AnalyticalPanel
              title="Market regime"
              subtitle="KSE-100 EOD heuristic — not a certainty"
            >
              {kse.isLoading ? (
                <p className="text-sm" style={{ color: "var(--ink-3)" }}>
                  Loading KSE-100 history…
                </p>
              ) : regime ? (
                <div>
                  <p className="text-2xl font-semibold">{regimeLabel(regime.regime)}</p>
                  <p className="mt-2 text-sm" style={{ color: "var(--ink-2)" }}>
                    Confidence {Math.round(regime.confidence * 100)}% · {regime.lookbackBars} bars · classified{" "}
                    {new Date(regime.asOf).toLocaleString()}
                  </p>
                  <ul className="mt-3 space-y-1 text-sm" style={{ color: "var(--ink-2)" }}>
                    {regime.observations.map((o) => (
                      <li key={o}>• {o}</li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="text-sm" style={{ color: "var(--warn)" }}>
                  {kse.data?.meta.error ?? "Insufficient KSE-100 history to classify a regime."}
                </p>
              )}
            </AnalyticalPanel>

            <AnalyticalPanel title="Market breadth" subtitle="Advancers vs decliners in the loaded universe">
              {breadth ? (
                <div>
                  <p className="text-sm">
                    {breadth.advancing} advancing · {breadth.declining} declining · {breadth.unchanged} unchanged
                  </p>
                  <p className="mt-2 tnum text-3xl font-semibold">
                    {Number.isFinite(breadth.advanceDeclineRatio) ? breadth.advanceDeclineRatio.toFixed(2) : "—"}
                    <span className="ml-2 text-sm font-medium" style={{ color: "var(--ink-3)" }}>
                      A/D ratio
                    </span>
                  </p>
                  <p className="mt-2 text-xs" style={{ color: "var(--ink-3)" }}>
                    Participation {Math.round(breadth.participation * 100)}% of returned market-watch names. As of{" "}
                    {new Date(breadth.asOf).toLocaleString()}.
                  </p>
                  <ClientOnly fallback={<div className="mt-4 h-40 animate-pulse rounded-lg bg-[var(--surface-sunken)]" />}>
                    <div className="mt-4 h-40">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={[
                            { k: "Adv", v: breadth.advancing, fill: "var(--ok)" },
                            { k: "Dec", v: breadth.declining, fill: "var(--bad)" },
                            { k: "Unch", v: breadth.unchanged, fill: "var(--ink-3)" },
                          ]}
                        >
                          <CartesianGrid stroke="var(--hairline)" vertical={false} />
                          <XAxis dataKey="k" tick={{ fontSize: 11, fill: "var(--ink-3)" }} />
                          <YAxis tick={{ fontSize: 11, fill: "var(--ink-3)" }} allowDecimals={false} />
                          <Bar dataKey="v">
                            {["var(--ok)", "var(--bad)", "var(--ink-3)"].map((c) => (
                              <Cell key={c} fill={c} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </ClientOnly>
                </div>
              ) : (
                <p className="text-sm" style={{ color: "var(--ink-3)" }}>
                  Breadth loads with universe quotes.
                </p>
              )}
            </AnalyticalPanel>
          </div>

          <AnalyticalPanel title="KSE-100 price history" subtitle="Published PSX daily closes with selectable time range">
            <ClientOnly fallback={<div className="h-[440px] animate-pulse rounded-lg bg-[var(--surface-sunken)]" />}>
              <ChartWorkspace
                points={chartHistory.data?.points ?? []}
                bars={chartHistory.data?.bars}
                range={chartRange}
                onRange={setChartRange}
                height={420}
                loading={chartHistory.isLoading}
                error={chartHistory.isError
                  ? (chartHistory.error as Error).message
                  : chartHistory.data?.meta.error && !chartHistory.data.points.length
                    ? chartHistory.data.meta.error
                    : null}
              />
            </ClientOnly>
          </AnalyticalPanel>

          <AnalyticalPanel title="Sector treemap" subtitle="Size ≈ market-cap hint · color = session change">
            <MarketTreemap quotes={quotes} height={440} />
          </AnalyticalPanel>

          <div className="grid gap-4 xl:grid-cols-2">
            <AnalyticalPanel title="Sector returns" subtitle="Equal-weight average of constituents with quotes">
              <ClientOnly fallback={<div className="h-80 animate-pulse rounded-lg bg-[var(--surface-sunken)]" />}>
                <div className="h-80">
                  {sectors.length ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={sectors.map((s) => ({
                          name: s.sector.length > 16 ? `${s.sector.slice(0, 14)}…` : s.sector,
                          full: s.sector,
                          v: s.returnPercent,
                        }))}
                        layout="vertical"
                        margin={{ left: 4, right: 12 }}
                      >
                        <CartesianGrid stroke="var(--hairline)" horizontal={false} />
                        <XAxis type="number" unit="%" tick={{ fontSize: 10, fill: "var(--ink-3)" }} />
                        <YAxis type="category" dataKey="name" width={108} tick={{ fontSize: 10, fill: "var(--ink-2)" }} />
                        <Tooltip
                          formatter={(v: number) => [formatPct(v), "Avg return"]}
                          labelFormatter={(_, p) => p?.[0]?.payload?.full ?? ""}
                          contentStyle={{ background: "var(--surface)", border: "1px solid var(--hairline)" }}
                        />
                        <Bar dataKey="v">
                          {sectors.map((s) => (
                            <Cell key={s.sector} fill={s.returnPercent >= 0 ? "var(--ok)" : "var(--bad)"} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <p className="flex h-full items-center justify-center text-sm" style={{ color: "var(--ink-3)" }}>
                      No sector series yet.
                    </p>
                  )}
                </div>
              </ClientOnly>
            </AnalyticalPanel>

            <AnalyticalPanel title="KSE-100 rolling volatility" subtitle="20-day annualised, from daily returns">
              <ClientOnly fallback={<div className="h-80 animate-pulse rounded-lg bg-[var(--surface-sunken)]" />}>
                <div className="h-80">
                  {volChart.length ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={volChart}>
                        <CartesianGrid stroke="var(--hairline)" />
                        <XAxis dataKey="t" tick={{ fontSize: 9, fill: "var(--ink-3)" }} interval={18} />
                        <YAxis unit="%" tick={{ fontSize: 10, fill: "var(--ink-3)" }} />
                        <Tooltip contentStyle={{ background: "var(--surface)", border: "1px solid var(--hairline)" }} />
                        <Bar dataKey="vol" fill="var(--info)" />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <p className="flex h-full items-center justify-center text-sm" style={{ color: "var(--ink-3)" }}>
                      Volatility series needs KSE-100 history.
                    </p>
                  )}
                </div>
              </ClientOnly>
            </AnalyticalPanel>
          </div>

          <AnalyticalPanel title="Market activity" subtitle="Validated EOD / published quote changes only; |change| ≥ 2.5%. Not Level 2 or execution evidence.">
            {reviewRequiredCount > 0 && (
              <p className="mb-3 text-xs" style={{ color: "var(--warn)" }}>
                {reviewRequiredCount} quote{reviewRequiredCount === 1 ? "" : "s"} excluded because the previous-close comparison is missing or anomalous.
              </p>
            )}
            {!activity.length ? (
              <p className="text-sm" style={{ color: "var(--ink-3)" }}>
                No names currently exceed the threshold, or quotes have not loaded.
              </p>
            ) : (
              <ul className="divide-y" style={{ borderColor: "var(--hairline)" }}>
                {activity.map((row) => (
                  <li key={row.symbol} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                    <SymbolLink symbol={row.symbol} />
                    <span className="tnum font-medium" style={{ color: row.changePercent >= 0 ? "var(--ok)" : "var(--bad)" }}>
                      {formatPct(row.changePercent)}
                    </span>
                    <span className="text-xs" style={{ color: "var(--ink-3)" }}>
                      {row.evidence} · {new Date(row.asOf).toLocaleString()}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </AnalyticalPanel>

          <p className="text-xs" style={{ color: "var(--ink-3)" }}>
            Connected account balances, valuation snapshots, and the corporate-actions register remain at{" "}
            <Link to={demoMode ? "/demo?view=financial-world" : "/app/financial-world"} className="font-semibold underline">
              Financial world
            </Link>
            . Ledger analytics live on{" "}
            <Link to={demoMode ? "/demo?view=portfolio" : "/app/portfolio"} className="font-semibold underline">
              Portfolio
            </Link>
            .
          </p>
        </div>
      </AnalyticalPageLayout>
    </div>
  );
}
