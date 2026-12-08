import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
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

  const observations = useMemo(() => {
    const quotes = universe.data?.quotes ?? [];
    const asOf = universe.data?.breadth.asOf;
    const unusual = [...quotes]
      .filter((q) => Number.isFinite(q.changePercent) && Math.abs(q.changePercent) >= 3)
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
            title={`Forecast · ${symbol}`}
            subtitle="5-session drift + historical-vol bands"
            actions={<DataFreshnessIndicator freshness="MODEL_GENERATED" compact />}
          >
            {forecast ? (
              <div className="space-y-3">
                <p className="tnum text-3xl font-semibold">{forecast.central.toFixed(2)}</p>
                <p className="text-sm" style={{ color: "var(--ink-2)" }}>
                  Interval {forecast.low.toFixed(2)} – {forecast.high.toFixed(2)} (approx. 95% historical-vol band, not a
                  probability guarantee)
                </p>
                <p className="text-xs" style={{ color: "var(--ink-3)" }}>
                  Method: {forecast.method}. Walk-forward 1-step MAE on last 30 days:{" "}
                  {forecast.historicalMae == null ? "n/a" : forecast.historicalMae.toFixed(2)}.
                </p>
                <p className="text-xs leading-5" style={{ color: "var(--warn)" }}>
                  This is a statistical baseline, not a recommendation. It does not use deep learning and should not be
                  treated as a live quote.
                </p>
              </div>
            ) : (
              <p className="text-sm" style={{ color: "var(--ink-3)" }}>
                Need at least 40 EOD closes to emit a forecast.
              </p>
            )}
          </AnalyticalPanel>

          <AnalyticalPanel
            title="Scan observations"
            subtitle="|session change| ≥ 3% in the loaded universe"
          >
            {!observations.unusual.length ? (
              <p className="text-sm" style={{ color: "var(--ink-3)" }}>
                No names in the loaded universe currently exceed the 3% threshold, or quotes have not loaded.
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
