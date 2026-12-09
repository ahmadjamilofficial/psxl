import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQueries } from "@tanstack/react-query";
import { DEMO_ORG_ID, useAuth } from "@/lib/auth-context";
import { getDemoHistoricalSeries } from "@/lib/market/hooks";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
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
  forecastNaive,
  getHistoricalOHLCV,
  PSX_COMPANIES,
  regimeLabel,
  simpleMomentumBacktest,
  useMarketStatus,
  useMarketUniverseAnalytics,
} from "@/lib/market";

export const Route = createFileRoute("/app/quantitative-lab")({
  component: QuantitativeLabPage,
});

const DEFAULTS = ["HBL", "OGDC", "ENGRO", "LUCK", "SYS", "HUBC"];

export function QuantitativeLabPage() {
  const [selected, setSelected] = useState<string[]>(DEFAULTS);
  const [companySearch, setCompanySearch] = useState("");
  const [companyToAdd, setCompanyToAdd] = useState("");
  const { profile } = useAuth();
  const demoMode = profile?.org_id === DEMO_ORG_ID;
  const status = useMarketStatus();
  const universe = useMarketUniverseAnalytics();
  const companies = useMemo(() => {
    const master = new Map<string, { symbol: string; name: string; sector?: string }>();
    for (const company of PSX_COMPANIES) master.set(company.symbol, {
      symbol: company.symbol, name: company.name, sector: company.sector,
    });
    for (const item of universe.data?.symbols ?? []) master.set(item.symbol, {
      symbol: item.symbol, name: item.name, sector: item.sector,
    });
    for (const quote of universe.data?.quotes ?? []) if (!master.has(quote.symbol)) master.set(quote.symbol, {
      symbol: quote.symbol, name: quote.name ?? quote.symbol, sector: quote.sector,
    });
    const q = companySearch.trim().toLowerCase();
    return [...master.values()].filter((item) =>
      !q || item.symbol.toLowerCase().includes(q) ||
      item.name.toLowerCase().includes(q) ||
      (item.sector ?? "").toLowerCase().includes(q),
    );
  }, [universe.data?.symbols, universe.data?.quotes, companySearch]);

  const histories = useQueries({
    queries: selected.map((symbol) => ({
      queryKey: ["psx-history", "PSX", symbol, "1y", demoMode],
      queryFn: () => demoMode ? getDemoHistoricalSeries(symbol, "1y") : getHistoricalOHLCV(symbol, "1y", "PSX"),
      staleTime: 5 * 60_000,
      refetchInterval: 30 * 60_000,
      refetchOnWindowFocus: true,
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
  const forecast = useMemo(() => forecastNaive(primaryCloses, 5), [primaryCloses]);
  const forecastPath = useMemo(() => {
    const points = primaryHist?.points ?? [];
    if (!forecast || !points.length) return [];
    const last = points[points.length - 1]!;
    const start = last.price;
    const project = (target: number, step: number) =>
      start > 0 && target > 0 ? start * Math.pow(target / start, step / 5) : start + (target - start) * step / 5;
    const actual = points.slice(-30).map((point) => ({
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
  }, [primaryHist?.points, forecast]);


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

  function selectPrimary(symbol: string) {
    setSelected((prev) => [symbol, ...prev.filter((item) => item !== symbol)].slice(0, 8));
  }

  function removeSelected(symbol: string) {
    setSelected((prev) => prev.filter((item) => item !== symbol));
  }

  function addSelected(symbol: string) {
    if (!symbol) return;
    selectPrimary(symbol);
    setCompanyToAdd("");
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
        <AnalyticalPanel title="Company selection" subtitle="Choose from the PSX instrument master · up to 8 studies · selecting any chip makes it the primary company">
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(220px,320px)]">
            <input
              value={companySearch}
              onChange={(event) => setCompanySearch(event.target.value)}
              placeholder="Search all PSX companies by name, symbol or sector"
              className="min-w-0 rounded-md px-3 py-2 text-sm"
              style={{ border: "1px solid var(--hairline)", background: "var(--surface-sunken)", color: "var(--color-text)" }}
            />
            <select
              value={companyToAdd}
              onChange={(event) => addSelected(event.target.value)}
              className="min-w-0 rounded-md px-3 py-2 text-sm"
              style={{ border: "1px solid var(--hairline)", background: "var(--surface-sunken)", color: "var(--color-text)" }}
            >
              <option value="">Add / make primary company…</option>
              {companies.map((company) => (
                <option key={company.symbol} value={company.symbol}>
                  {company.symbol} · {company.name}
                </option>
              ))}
            </select>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {selected.map((symbol, index) => (
              <div key={symbol} className="inline-flex items-center overflow-hidden rounded-md border" style={{ borderColor: index === 0 ? "var(--color-accent)" : "var(--hairline)", background: index === 0 ? "var(--sidebar-accent)" : "transparent" }}>
                <button type="button" onClick={() => selectPrimary(symbol)} className="px-2.5 py-1.5 text-xs font-semibold" style={{ color: index === 0 ? "var(--sidebar-primary)" : "var(--ink-2)" }}>
                  {symbol}{index === 0 ? " · Primary" : ""}
                </button>
                <button type="button" onClick={() => removeSelected(symbol)} aria-label={`Remove ${symbol}`} className="px-2 py-1.5 text-xs" style={{ color: "var(--ink-3)", borderLeft: "1px solid var(--hairline)" }}>×</button>
              </div>
            ))}
            {!selected.length && <span className="text-xs" style={{ color: "var(--ink-3)" }}>Select a company to begin the study.</span>}
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px]" style={{ color: "var(--ink-3)" }}>
            <span>{universe.data?.symbols?.length ?? PSX_COMPANIES.length} instruments available in the current directory snapshot</span>
            <span>{selected.length}/8 selected</span>
          </div>
          {universe.isError && <p className="mt-2 text-xs" style={{ color: "var(--ink-3)" }}>Live instrument master could not be refreshed; showing the locally available directory.</p>}
        </AnalyticalPanel>

        <AnalyticalPanel title={`Price history · ${primary}`} subtitle="The primary selection controls this chart and all single-company statistics · PSX EOD closes">
          <ClientOnly fallback={<div className="h-80 animate-pulse rounded-lg bg-[var(--surface-sunken)]" />}>
            <div className="h-80">
              {primaryHist?.points.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={primaryHist.points.map((point) => ({
                    date: new Date(point.time).toLocaleDateString("en-PK", { day: "2-digit", month: "short" }),
                    price: point.price,
                  }))} margin={{ top: 8, right: 12, bottom: 4, left: 4 }}>
                    <CartesianGrid stroke="var(--hairline)" />
                    <XAxis dataKey="date" tick={{ fontSize: 10, fill: "var(--ink-3)" }} minTickGap={28} />
                    <YAxis domain={["auto", "auto"]} tick={{ fontSize: 10, fill: "var(--ink-3)" }} width={72} />
                    <Tooltip contentStyle={{ background: "var(--surface)", border: "1px solid var(--hairline)", borderRadius: 8, fontSize: 12 }} formatter={(value: number) => [value.toLocaleString("en-PK", { maximumFractionDigits: 2 }), "Close (PKR)"]} />
                    <Line type="monotone" dataKey="price" stroke="var(--color-accent)" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <p className="flex h-full items-center justify-center px-4 text-center text-sm" style={{ color: "var(--ink-3)" }}>
                  {histories[0]?.isLoading ? "Loading selected company history…" : primaryHist?.meta.error ?? `No verified EOD history is currently available for ${primary}.`}
                </p>
              )}
            </div>
          </ClientOnly>
        </AnalyticalPanel>

        <AnalyticalPanel
          title={`Five-session projection · ${primary}`}
          subtitle="Daily-updated drift and volatility scenario from the latest verified EOD history"
        >
          {forecast && forecastPath.length ? (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-3">
                <div><p className="text-[10px] uppercase tracking-wide" style={{ color: "var(--ink-3)" }}>Central</p><p className="tnum text-lg font-semibold">{forecast.central.toFixed(2)}</p></div>
                <div><p className="text-[10px] uppercase tracking-wide" style={{ color: "var(--ink-3)" }}>Lower</p><p className="tnum text-lg font-semibold">{forecast.low.toFixed(2)}</p></div>
                <div><p className="text-[10px] uppercase tracking-wide" style={{ color: "var(--ink-3)" }}>Upper</p><p className="tnum text-lg font-semibold">{forecast.high.toFixed(2)}</p></div>
              </div>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={forecastPath} margin={{ top: 8, right: 12, bottom: 4, left: 4 }}>
                    <CartesianGrid stroke="var(--hairline)" />
                    <XAxis dataKey="label" tick={{ fontSize: 10, fill: "var(--ink-3)" }} minTickGap={18} />
                    <YAxis domain={["auto", "auto"]} tick={{ fontSize: 10, fill: "var(--ink-3)" }} width={72} />
                    <Tooltip contentStyle={{ background: "var(--surface)", border: "1px solid var(--hairline)", borderRadius: 8, fontSize: 12 }} />
                    <Line type="monotone" dataKey="actual" name="Verified close" stroke="var(--ink-2)" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="prediction" name="Model projection" stroke="var(--color-accent)" strokeWidth={2.5} strokeDasharray="5 4" dot={{ r: 2 }} />
                    <Line type="monotone" dataKey="lower" name="Lower scenario" stroke="var(--bad)" strokeWidth={1} strokeDasharray="3 4" dot={false} />
                    <Line type="monotone" dataKey="upper" name="Upper scenario" stroke="var(--ok)" strokeWidth={1} strokeDasharray="3 4" dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <p className="text-xs leading-5" style={{ color: "var(--ink-3)" }}>
                {forecast.method}. Walk-forward one-session MAE: {forecast.historicalMae == null ? "not available" : forecast.historicalMae.toFixed(2)}. Scenario bounds are estimates, not guaranteed confidence intervals. History is polled periodically and the projection recalculates when new closes arrive.
              </p>
            </div>
          ) : (
            <p className="text-sm" style={{ color: "var(--ink-3)" }}>A projection is withheld until at least 40 verified EOD closes are available.</p>
          )}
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
                  Heuristic classification · lookback {regime.lookbackBars} bars · as of{" "}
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
