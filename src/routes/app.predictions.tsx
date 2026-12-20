import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AnalyticalPageLayout, AnalyticalPanel } from "@/components/market/AnalyticalPageLayout";
import {
  dailyReturns,
  forecastNaive,
  PSX_COMPANIES,
  PSX_INDICES,
  rollingVolatility,
  useHistoricalSeries,
  useMarketStatus,
  useMarketUniverseAnalytics,
} from "@/lib/market";

export const Route = createFileRoute("/app/predictions")({
  head: () => ({ meta: [
    { title: "PSXL — Market Forecasts & Price Scenarios" },
    { name: "description", content: "Explore model-based PSX price forecasts, possible outcomes, historical volatility and forecast ranges. Estimates are not guarantees." },
  ] }),
  component: PredictionsPage,
});

const HORIZONS = [1, 5, 10, 20] as const;
type Horizon = (typeof HORIZONS)[number];

export function PredictionsPage() {
  const [symbol, setSymbol] = useState("KSE100");
  const [horizon, setHorizon] = useState<Horizon>(5);
  const status = useMarketStatus();
  const universe = useMarketUniverseAnalytics();
  const history = useHistoricalSeries(symbol, "1y");
  const points = history.data?.points ?? [];
  const closes = useMemo(() => points.map((point) => point.price), [points]);
  const lastClose = closes.at(-1) ?? null;

  const instruments = useMemo(() => {
    const items = new Map<string, string>();
    for (const index of PSX_INDICES) items.set(index.symbol, index.label);
    for (const company of PSX_COMPANIES) items.set(company.symbol, company.name);
    for (const company of universe.data?.symbols ?? []) items.set(company.symbol, company.name);
    for (const quote of universe.data?.quotes ?? []) {
      if (!items.has(quote.symbol)) items.set(quote.symbol, quote.name ?? quote.symbol);
    }
    return [...items.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [universe.data?.symbols, universe.data?.quotes]);

  const scenarios = useMemo(() => HORIZONS.flatMap((days) => {
    const forecast = forecastNaive(closes, days);
    if (!forecast || !lastClose) return [];
    return [{
      days,
      central: forecast.central,
      low: forecast.low,
      high: forecast.high,
      centralReturn: (forecast.central / lastClose - 1) * 100,
      lowReturn: (forecast.low / lastClose - 1) * 100,
      highReturn: (forecast.high / lastClose - 1) * 100,
      mae: forecast.historicalMae,
      method: forecast.method,
    }];
  }), [closes, lastClose]);

  const selectedForecast = scenarios.find((item) => item.days === horizon) ?? null;

  const forecastPath = useMemo(() => {
    if (!lastClose || closes.length < 40) return [];
    const actual = points.slice(-45).map((point) => ({
      label: new Date(point.time).toLocaleDateString("en-PK", { day: "2-digit", month: "short" }),
      actual: point.price,
      central: null as number | null,
      lower: null as number | null,
      upper: null as number | null,
    }));
    const projection = Array.from({ length: horizon }, (_, index) => {
      const step = index + 1;
      const forecast = forecastNaive(closes, step);
      return {
        label: `T+${step}`,
        actual: null as number | null,
        central: forecast?.central ?? null,
        lower: forecast?.low ?? null,
        upper: forecast?.high ?? null,
      };
    });
    return [...actual, { ...actual[actual.length - 1]!, label: "Now" }, ...projection];
  }, [points, closes, lastClose, horizon]);

  const horizonChart = scenarios.map((item) => ({
    horizon: `${item.days} session${item.days === 1 ? "" : "s"}`,
    central: Number(item.centralReturn.toFixed(2)),
    lower: Number(item.lowReturn.toFixed(2)),
    upper: Number(item.highReturn.toFixed(2)),
  }));

  const volatility = useMemo(() => {
    const returns = dailyReturns(closes);
    const values = rollingVolatility(returns, 20);
    return points.map((point, index) => ({
      date: new Date(point.time).toLocaleDateString("en-PK", { day: "2-digit", month: "short" }),
      volatility: values[index] == null ? null : Number((values[index]! * 100).toFixed(2)),
    })).filter((point) => point.volatility != null).slice(-90);
  }, [points, closes]);

  const freshness = history.data?.meta.freshness ?? "HISTORICAL";
  const hasEnoughHistory = closes.length >= 40;

  return (
    <AnalyticalPageLayout
      title="Market Forecasts"
      subtitle="Explore model-based price paths, possible outcomes and volatility scenarios using available PSX closing-price history. Forecasts are estimates, not guarantees."
      status={status.data}
      freshness={freshness}
      source={history.data?.meta.source ?? "PSX EOD history"}
      fetchedAt={history.data?.meta.fetchedAt}
      actions={
        <select
          aria-label="Select PSX instrument"
          value={symbol}
          onChange={(event) => setSymbol(event.target.value)}
          className="min-w-[190px] rounded-md px-3 py-2 text-sm"
          style={{ border: "1px solid var(--hairline)", background: "var(--surface-sunken)", color: "var(--color-text)" }}
        >
          {instruments.map(([ticker, name]) => (
            <option key={ticker} value={ticker}>{ticker} · {name}</option>
          ))}
        </select>
      }
    >
      <div className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Metric label="Latest EOD close" value={lastClose == null ? "—" : lastClose.toLocaleString("en-PK", { maximumFractionDigits: 2 })} detail={symbol + " · PKR / index points"} />
          <Metric label="5-session central scenario" value={scenarios.find((item) => item.days === 5) ? formatPct(scenarios.find((item) => item.days === 5)!.centralReturn) : "—"} detail="Model estimate, not a target" />
          <Metric label="5-session scenario range" value={scenarios.find((item) => item.days === 5) ? `${formatPct(scenarios.find((item) => item.days === 5)!.lowReturn)} to ${formatPct(scenarios.find((item) => item.days === 5)!.highReturn)}` : "—"} detail="Volatility-based scenario bounds" />
          <Metric label="Walk-forward 1-day MAE" value={scenarios.find((item) => item.days === 5)?.mae == null ? "—" : scenarios.find((item) => item.days === 5)!.mae!.toFixed(2)} detail="PKR / index points · last 30 observations" />
        </div>

        <AnalyticalPanel
          title={`Forecast price path · ${symbol}`}
          subtitle="Historical closes followed by modelled future sessions. Select a horizon to change the projection."
          actions={
            <select
              aria-label="Forecast horizon"
              value={horizon}
              onChange={(event) => setHorizon(Number(event.target.value) as Horizon)}
              className="rounded-md px-3 py-2 text-xs"
              style={{ border: "1px solid var(--hairline)", background: "var(--surface-sunken)", color: "var(--color-text)" }}
            >
              {HORIZONS.map((days) => <option key={days} value={days}>{days} session{days === 1 ? "" : "s"}</option>)}
            </select>
          }
        >
          <ClientOnly fallback={<div className="h-[360px] animate-pulse rounded-lg bg-[var(--surface-sunken)]" />}>
            <div className="h-[360px]">
              {hasEnoughHistory && forecastPath.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={forecastPath} margin={{ top: 10, right: 14, bottom: 4, left: 6 }}>
                    <CartesianGrid stroke="var(--hairline)" />
                    <XAxis dataKey="label" tick={{ fontSize: 10, fill: "var(--ink-3)" }} minTickGap={20} />
                    <YAxis domain={["auto", "auto"]} tick={{ fontSize: 10, fill: "var(--ink-3)" }} width={76} />
                    <Tooltip contentStyle={{ background: "var(--surface)", border: "1px solid var(--hairline)", borderRadius: 8, fontSize: 12 }} />
                    <Line type="monotone" dataKey="actual" name="Historical EOD close" stroke="var(--ink-2)" strokeWidth={2} dot={false} connectNulls={false} />
                    <Line type="monotone" dataKey="central" name="Central projection" stroke="var(--color-accent)" strokeWidth={2.5} strokeDasharray="6 4" dot={{ r: 3 }} connectNulls={false} />
                    <Line type="monotone" dataKey="lower" name="Lower scenario" stroke="var(--bad)" strokeWidth={1.5} strokeDasharray="3 4" dot={false} connectNulls={false} />
                    <Line type="monotone" dataKey="upper" name="Upper scenario" stroke="var(--ok)" strokeWidth={1.5} strokeDasharray="3 4" dot={false} connectNulls={false} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <EmptyState loading={history.isLoading} error={history.data?.meta.error} />
              )}
            </div>
          </ClientOnly>
          {selectedForecast && (
            <p className="mt-3 text-xs" style={{ color: "var(--ink-3)" }}>
              {selectedForecast.method}. Central estimate: {selectedForecast.central.toLocaleString("en-PK", { maximumFractionDigits: 2 })}; scenario interval: {selectedForecast.low.toLocaleString("en-PK", { maximumFractionDigits: 2 })}–{selectedForecast.high.toLocaleString("en-PK", { maximumFractionDigits: 2 })}. The interval is a model scenario range, not a calibrated confidence interval.
            </p>
          )}
        </AnalyticalPanel>

        <div className="grid gap-4 xl:grid-cols-2">
          <AnalyticalPanel title={`Expected return by horizon · ${symbol}`} subtitle="Central estimate and volatility-based lower / upper scenarios, relative to the latest close">
            <ClientOnly fallback={<div className="h-72 animate-pulse rounded-lg bg-[var(--surface-sunken)]" />}>
              <div className="h-72">
                {horizonChart.length ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={horizonChart} margin={{ top: 8, right: 10, bottom: 4, left: 4 }}>
                      <CartesianGrid stroke="var(--hairline)" />
                      <XAxis dataKey="horizon" tick={{ fontSize: 10, fill: "var(--ink-3)" }} />
                      <YAxis unit="%" tick={{ fontSize: 10, fill: "var(--ink-3)" }} />
                      <Tooltip formatter={(value: number) => [formatPct(value), "Scenario return"]} contentStyle={{ background: "var(--surface)", border: "1px solid var(--hairline)", borderRadius: 8, fontSize: 12 }} />
                      <Line type="monotone" dataKey="central" name="Central estimate" stroke="var(--color-accent)" strokeWidth={2.5} dot={{ r: 4 }} />
                      <Line type="monotone" dataKey="lower" name="Lower scenario" stroke="var(--bad)" strokeDasharray="4 4" dot={{ r: 3 }} />
                      <Line type="monotone" dataKey="upper" name="Upper scenario" stroke="var(--ok)" strokeDasharray="4 4" dot={{ r: 3 }} />
                    </LineChart>
                  </ResponsiveContainer>
                ) : <EmptyState loading={history.isLoading} error={history.data?.meta.error} />}
              </div>
            </ClientOnly>
          </AnalyticalPanel>

          <AnalyticalPanel title={`20-session rolling volatility · ${symbol}`} subtitle="Annualised realised volatility from daily EOD returns">
            <ClientOnly fallback={<div className="h-72 animate-pulse rounded-lg bg-[var(--surface-sunken)]" />}>
              <div className="h-72">
                {volatility.length ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={volatility} margin={{ top: 8, right: 10, bottom: 4, left: 4 }}>
                      <CartesianGrid stroke="var(--hairline)" />
                      <XAxis dataKey="date" tick={{ fontSize: 10, fill: "var(--ink-3)" }} minTickGap={24} />
                      <YAxis unit="%" tick={{ fontSize: 10, fill: "var(--ink-3)" }} />
                      <Tooltip formatter={(value: number) => [`${value.toFixed(2)}%`, "Annualised volatility"]} contentStyle={{ background: "var(--surface)", border: "1px solid var(--hairline)", borderRadius: 8, fontSize: 12 }} />
                      <Line type="monotone" dataKey="volatility" name="Realised volatility" stroke="var(--color-accent)" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                ) : <EmptyState loading={history.isLoading} error={history.data?.meta.error} />}
              </div>
            </ClientOnly>
          </AnalyticalPanel>
        </div>

        <AnalyticalPanel title="Forecast methodology & data integrity" subtitle="What the model uses — and what it does not claim">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <h3 className="text-sm font-semibold">Model inputs</h3>
              <ul className="mt-2 space-y-1 text-sm" style={{ color: "var(--ink-2)" }}>
                <li>• Latest available daily closing-price history</li>
                <li>• Recent 20-session log-return drift</li>
                <li>• Recent 20-session realised volatility</li>
                <li>• 1, 5, 10 and 20-session forecast horizons</li>
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-semibold">Data limitations</h3>
              <ul className="mt-2 space-y-1 text-sm" style={{ color: "var(--ink-2)" }}>
                <li>• Predictions are refreshed when new EOD history is fetched.</li>
                <li>• This baseline model is not trained on news or company fundamentals.</li>
                <li>• Historical data gaps can change the output.</li>
                <li>• Scenario bounds are not guaranteed probability intervals.</li>
              </ul>
            </div>
          </div>
        </AnalyticalPanel>
      </div>
    </AnalyticalPageLayout>
  );
}

function Metric({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="rounded-xl p-4" style={{ border: "1px solid var(--hairline)", background: "var(--surface)" }}>
      <p className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: "var(--ink-3)" }}>{label}</p>
      <p className="mt-1 break-words text-lg font-semibold tnum">{value}</p>
      <p className="mt-1 text-xs" style={{ color: "var(--ink-3)" }}>{detail}</p>
    </div>
  );
}

function EmptyState({ loading, error }: { loading: boolean; error?: string }) {
  return (
    <p className="flex h-full items-center justify-center px-4 text-center text-sm" style={{ color: "var(--ink-3)" }}>
      {loading ? "Loading verified PSX history…" : error ?? "At least 40 EOD closes are required to generate a forecast."}
    </p>
  );
}

function formatPct(value: number) {
  if (!Number.isFinite(value)) return "—";
  return `${value > 0 ? "+" : ""}${value.toFixed(2)}%`;
}
