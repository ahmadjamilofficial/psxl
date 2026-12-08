import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQueries } from "@tanstack/react-query";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AnalyticalPageLayout, AnalyticalPanel } from "@/components/market/AnalyticalPageLayout";
import { CorrelationHeatmap } from "@/components/market/CorrelationHeatmap";
import {
  classifyRegime,
  correlationMatrix,
  dailyReturns,
  getHistoricalOHLCV,
  PSX_COMPANIES,
  regimeLabel,
  simpleMomentumBacktest,
  useMarketStatus,
} from "@/lib/market";

export const Route = createFileRoute("/app/quantitative-lab")({
  component: QuantitativeLabPage,
});

const DEFAULTS = ["HBL", "OGDC", "ENGRO", "LUCK", "SYS", "HUBC"];

function QuantitativeLabPage() {
  const [selected, setSelected] = useState<string[]>(DEFAULTS);
  const status = useMarketStatus();

  const histories = useQueries({
    queries: selected.map((symbol) => ({
      queryKey: ["psx-history", "PSX", symbol, "1y"],
      queryFn: () => getHistoricalOHLCV(symbol, "1y", "PSX"),
      staleTime: 5 * 60_000,
    })),
  });

  const series = useMemo(() => {
    const map: Record<string, number[]> = {};
    selected.forEach((symbol, i) => {
      const points = histories[i]?.data?.points ?? [];
      if (points.length > 10) map[symbol] = dailyReturns(points.map((p) => p.price)).slice(1);
    });
    return map;
  }, [histories, selected]);

  const corr = useMemo(() => correlationMatrix(series), [series]);

  const primary = selected[0] ?? "HBL";
  const primaryHist = histories[0]?.data;
  const primaryCloses = primaryHist?.points.map((p) => p.price) ?? [];
  const regime = primaryHist?.points ? classifyRegime(primaryHist.points) : null;
  const backtest = simpleMomentumBacktest(primaryCloses, 20, 5);

  const dist = useMemo(() => {
    const rets = series[primary] ?? [];
    if (!rets.length) return [];
    const bins = 16;
    const min = Math.min(...rets);
    const max = Math.max(...rets);
    const width = (max - min) / bins || 0.001;
    const counts = Array.from({ length: bins }, (_, i) => ({
      bucket: `${((min + i * width) * 100).toFixed(1)}%`,
      count: 0,
    }));
    for (const r of rets) {
      const idx = Math.min(bins - 1, Math.max(0, Math.floor((r - min) / width)));
      counts[idx]!.count += 1;
    }
    return counts;
  }, [series, primary]);

  function toggle(symbol: string) {
    setSelected((prev) => {
      if (prev.includes(symbol)) return prev.filter((s) => s !== symbol);
      if (prev.length >= 8) return prev;
      return [...prev, symbol];
    });
  }

  return (
    <AnalyticalPageLayout
      title="Quantitative Lab"
      subtitle="Statistical research on published PSX EOD closes. Heuristics, not investment advice."
      status={status.data}
      freshness="HISTORICAL"
      source="PSX EOD via PSXL market-data API"
    >
      <div className="space-y-5">
        <AnalyticalPanel title="Universe selection" subtitle="Up to 8 symbols · first symbol is the primary study">
          <div className="flex flex-wrap gap-1.5">
            {PSX_COMPANIES.map((c) => {
              const on = selected.includes(c.symbol);
              return (
                <button
                  key={c.symbol}
                  type="button"
                  onClick={() => toggle(c.symbol)}
                  className="rounded-md px-2 py-1 text-[11px] font-semibold"
                  style={{
                    border: "1px solid var(--hairline)",
                    background: on ? "var(--sidebar-accent)" : "transparent",
                    color: on ? "var(--sidebar-primary)" : "var(--ink-2)",
                  }}
                >
                  {c.symbol}
                </button>
              );
            })}
          </div>
        </AnalyticalPanel>

        <div className="grid gap-4 xl:grid-cols-2">
          <AnalyticalPanel
            title={`Return distribution · ${primary}`}
            subtitle="Daily simple returns from 1-year EOD history"
          >
            <ClientOnly fallback={<div className="h-72 animate-pulse rounded-lg bg-[var(--surface-sunken)]" />}>
              <div className="h-72">
                {dist.length ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dist}>
                      <CartesianGrid stroke="var(--hairline)" />
                      <XAxis dataKey="bucket" tick={{ fontSize: 9, fill: "var(--ink-3)" }} interval={3} />
                      <YAxis tick={{ fontSize: 10, fill: "var(--ink-3)" }} />
                      <Tooltip
                        contentStyle={{
                          background: "var(--surface)",
                          border: "1px solid var(--hairline)",
                          fontSize: 12,
                        }}
                      />
                      <Bar dataKey="count" fill="var(--color-accent)" />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="flex h-full items-center justify-center text-sm" style={{ color: "var(--ink-3)" }}>
                    Waiting for overlapping history.
                  </p>
                )}
              </div>
            </ClientOnly>
          </AnalyticalPanel>

          <AnalyticalPanel title={`Regime · ${primary}`} subtitle="Heuristic classification from EOD closes">
            {regime ? (
              <div className="space-y-3">
                <p className="text-xl font-semibold">{regimeLabel(regime.regime)}</p>
                <p className="text-sm" style={{ color: "var(--ink-2)" }}>
                  Model confidence {Math.round(regime.confidence * 100)}% · lookback {regime.lookbackBars} bars · as of{" "}
                  {new Date(regime.asOf).toLocaleDateString()}
                </p>
                <ul className="space-y-1 text-sm" style={{ color: "var(--ink-2)" }}>
                  {regime.observations.map((o) => (
                    <li key={o}>• {o}</li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="text-sm" style={{ color: "var(--ink-3)" }}>
                Need at least 30 EOD observations.
              </p>
            )}
          </AnalyticalPanel>
        </div>

        <AnalyticalPanel title="Correlation matrix" subtitle="Pearson on overlapping daily returns">
          <CorrelationHeatmap labels={corr.labels} matrix={corr.matrix} />
        </AnalyticalPanel>

        <AnalyticalPanel
          title={`Momentum study · ${primary}`}
          subtitle="Long-only 20-day momentum, 5-day hold · no costs"
        >
          <dl className="grid gap-3 sm:grid-cols-4">
            <div>
              <dt className="text-xs" style={{ color: "var(--ink-3)" }}>Trades</dt>
              <dd className="tnum text-lg font-semibold">{backtest.trades}</dd>
            </div>
            <div>
              <dt className="text-xs" style={{ color: "var(--ink-3)" }}>Win rate</dt>
              <dd className="tnum text-lg font-semibold">
                {backtest.trades ? `${(backtest.winRate * 100).toFixed(1)}%` : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs" style={{ color: "var(--ink-3)" }}>Sum of trade returns</dt>
              <dd className="tnum text-lg font-semibold">{(backtest.totalReturn * 100).toFixed(2)}%</dd>
            </div>
            <div>
              <dt className="text-xs" style={{ color: "var(--ink-3)" }}>Ann. Sharpe (naive)</dt>
              <dd className="tnum text-lg font-semibold">
                {backtest.sharpe == null ? "—" : backtest.sharpe.toFixed(2)}
              </dd>
            </div>
          </dl>
          <p className="mt-3 text-xs leading-5" style={{ color: "var(--ink-3)" }}>
            {backtest.note} This is not a production trading strategy and is not out-of-sample across multiple
            regimes.
          </p>
        </AnalyticalPanel>
      </div>
    </AnalyticalPageLayout>
  );
}
