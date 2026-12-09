import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AnalyticalPageLayout, AnalyticalPanel } from "@/components/market/AnalyticalPageLayout";
import { ChartWorkspace } from "@/components/market/ChartWorkspace";
import { DataFreshnessIndicator } from "@/components/market/DataFreshnessIndicator";
import {
  forecastNaive,
  PSX_COMPANIES,
  PSX_INDICES,
  useHistoricalSeries,
  useMarketStatus,
  useMarketUniverseAnalytics,
  type ChartRange,
} from "@/lib/market";

export const Route = createFileRoute("/app/market-analysis")({
  component: MarketAnalysisPage,
});

function formatPct(n: number) {
  if (!Number.isFinite(n)) return "—";
  return `${n > 0 ? "+" : ""}${n.toFixed(2)}%`;
}

export function MarketAnalysisPage() {
  const [symbol, setSymbol] = useState("KSE100");
  const [range, setRange] = useState<ChartRange>("1y");
  const status = useMarketStatus();
  const history = useHistoricalSeries(symbol, range);
  const universe = useMarketUniverseAnalytics();

  const forecast = useMemo(() => {
    const closes = history.data?.points.map((p) => p.price) ?? [];
    return forecastNaive(closes, 5);
  }, [history.data?.points]);

  const forecastPath = useMemo(() => {
    const points = history.data?.points ?? [];
    if (!forecast || points.length === 0) return [];
    const last = points[points.length - 1]!;
    const start = last.price;
    const project = (target: number, step: number) =>
      start > 0 && target > 0 ? start * Math.pow(target / start, step / 5) : start + (target - start) * step / 5;
    const actual = points.slice(-35).map((point) => ({
      label: new Date(point.time).toLocaleDateString("en-PK", { day: "2-digit", month: "short" }),
      actual: point.price,
      prediction: null as number | null,
      lower: null as number | null,
      upper: null as number | null,
    }));
    const projected = Array.from({ length: 5 }, (_, index) => {
      const step = index + 1;
      return { label: `T+${step}`, actual: null as number | null, prediction: project(forecast.central, step), lower: project(Math.max(0.01, forecast.low), step), upper: project(forecast.high, step) };
    });
    return [...actual, { ...actual[actual.length - 1]!, label: "Now", actual: start }, ...projected];
  }, [history.data?.points, forecast]);

  const observations = useMemo(() => {
    const quotes = universe.data?.quotes ?? [];
    const asOf = universe.data?.breadth.asOf;
    const unusual = [...quotes]
      .filter((q) => q.tradedToday === true && q.meta.freshness !== "CACHED" && Number.isFinite(Date.parse(q.lastUpdated)) && Date.now() - Date.parse(q.lastUpdated) <= 24 * 60 * 60 * 1000 && Number.isFinite(q.changePercent) && Math.abs(q.changePercent) >= 3)
      .sort((a, b) => Math.abs(b.changePercent) - Math.abs(a.changePercent))
      .slice(0, 10);
    return { unusual, asOf };
  }, [universe.data]);

  return (
    <AnalyticalPageLayout
      title="Market Analysis"
      subtitle="Scan of the published PSX market-watch universe plus a documented statistical forecast. Predictions are model-generated, not live prices."
      status={status.data}
      freshness={history.data?.meta.freshness ?? "HISTORICAL"}
      source={history.data?.meta.source}
      fetchedAt={history.data?.meta.fetchedAt}
      actions={
        <select
          value={symbol}
          onChange={(e) => setSymbol(e.target.value)}
          className="rounded-md px-3 py-2 text-sm"
          style={{ border: "1px solid var(--hairline)", background: "var(--surface-sunken)" }}
        >
          {PSX_INDICES.map((i) => (
            <option key={i.symbol} value={i.symbol}>
              {i.label}
            </option>
          ))}
          {(universe.data?.symbols ?? universe.data?.quotes ?? PSX_COMPANIES).map((c) => (
            <option key={c.symbol} value={c.symbol}>
              {c.symbol} — {"name" in c ? c.name : c.symbol}
            </option>
          ))}
        </select>
      }
    >
      <div className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-3">
          <EngineCard
            label="Ingestion"
            value={universe.isFetching ? "Refreshing quotes" : "Quote batch idle"}
            detail={universe.data?.breadth.meta.source ?? "PSX EOD"}
          />
          <EngineCard
            label="Session estimate"
            value={status.data?.session.replaceAll("_", " ") ?? "—"}
            detail={status.data?.note ?? ""}
          />
          <EngineCard
            label="Coverage"
            value={`${universe.data?.quotes.length ?? 0} active quotes`}
            detail={`${universe.data?.symbols.length ?? universe.data?.quotes.length ?? PSX_COMPANIES.length} PSX instruments in master list`}
          />
        </div>

        <ClientOnly fallback={<div className="h-[480px] animate-pulse rounded-xl bg-surface" />}>
          <ChartWorkspace
            points={history.data?.points ?? []}
            bars={history.data?.bars}
            range={range}
            onRange={setRange}
            height={440}
            loading={history.isLoading}
            error={history.data?.meta.error && !history.data.points.length ? history.data.meta.error : null}
          />
        </ClientOnly>

        <div className="grid gap-4 xl:grid-cols-2">
          <AnalyticalPanel
            title={`Forecast path · ${symbol}`}
            subtitle="Five-session model projection · refreshed when the verified EOD series changes"
            actions={<DataFreshnessIndicator freshness="MODEL_GENERATED" compact />}
          >
            {forecast && forecastPath.length ? (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-3">
                  <div><p className="text-[10px] uppercase tracking-wide" style={{ color: "var(--ink-3)" }}>Central estimate</p><p className="tnum text-lg font-semibold">{forecast.central.toFixed(2)}</p></div>
                  <div><p className="text-[10px] uppercase tracking-wide" style={{ color: "var(--ink-3)" }}>Lower scenario</p><p className="tnum text-lg font-semibold">{forecast.low.toFixed(2)}</p></div>
                  <div><p className="text-[10px] uppercase tracking-wide" style={{ color: "var(--ink-3)" }}>Upper scenario</p><p className="tnum text-lg font-semibold">{forecast.high.toFixed(2)}</p></div>
                </div>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={forecastPath} margin={{ top: 8, right: 10, bottom: 4, left: 4 }}>
                      <CartesianGrid stroke="var(--hairline)" />
                      <XAxis dataKey="label" tick={{ fontSize: 10, fill: "var(--ink-3)" }} />
                      <YAxis domain={["auto", "auto"]} tick={{ fontSize: 10, fill: "var(--ink-3)" }} width={68} />
                      <Tooltip contentStyle={{ background: "var(--surface)", border: "1px solid var(--hairline)", borderRadius: 8, fontSize: 12 }} />
                      <Line type="monotone" dataKey="actual" name="Verified close" stroke="var(--ink-2)" strokeWidth={2} dot={false} connectNulls={false} />
                      <Line type="monotone" dataKey="prediction" name="Model path" stroke="var(--color-accent)" strokeWidth={2.5} strokeDasharray="5 4" dot={{ r: 2 }} connectNulls={false} />
                      <Line type="monotone" dataKey="lower" name="Lower scenario" stroke="var(--bad)" strokeDasharray="3 4" strokeWidth={1} dot={false} />
                      <Line type="monotone" dataKey="upper" name="Upper scenario" stroke="var(--ok)" strokeDasharray="3 4" strokeWidth={1} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <p className="text-xs leading-5" style={{ color: "var(--ink-3)" }}>
                  {forecast.method}. Walk-forward one-session MAE (last 30 observations): {forecast.historicalMae == null ? "not available" : forecast.historicalMae.toFixed(2)}. Scenario bounds are model estimates, not guaranteed confidence intervals or trading signals.
                </p>
              </div>
            ) : (
              <p className="text-sm" style={{ color: "var(--ink-3)" }}>A forecast is withheld until at least 40 verified EOD closes are available.</p>
            )}
          </AnalyticalPanel>
          
<AnalyticalPanel
            title="Scan observations"
            subtitle="|session change| ≥ 3% in the loaded universe"
          >
            {!observations.unusual.length ? (
              <p className="text-sm" style={{ color: "var(--ink-3)" }}>
                No verified, recently traded quotes exceed the 3% threshold. Cached, stale, and unknown-session rows are excluded.
              </p>
            ) : (
              <ul className="space-y-2">
                {observations.unusual.map((q) => (
                  <li key={q.symbol} className="flex justify-between text-sm">
                    <span className="font-semibold">{q.symbol}</span>
                    <span className="tnum" style={{ color: q.changePercent >= 0 ? "var(--ok)" : "var(--bad)" }}>
                      {formatPct(q.changePercent)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-[11px]" style={{ color: "var(--ink-3)" }}>
              Timestamp {observations.asOf ? new Date(observations.asOf).toLocaleString() : "—"}. Evidence is the EOD
              quote batch, not Level 2 data.
            </p>
          </AnalyticalPanel>
        </div>
      </div>
    </AnalyticalPageLayout>
  );
}

function EngineCard({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="rounded-xl p-4" style={{ border: "1px solid var(--hairline)", background: "var(--surface)" }}>
      <p className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--ink-3)" }}>
        {label}
      </p>
      <p className="mt-1 text-sm font-semibold">{value}</p>
      <p className="mt-1 text-xs" style={{ color: "var(--ink-3)" }}>
        {detail}
      </p>
    </div>
  );
}
