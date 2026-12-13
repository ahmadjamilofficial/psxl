import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Globe2, Search } from "lucide-react";
import { ChartWorkspace } from "@/components/market/ChartWorkspace";
import { AnalyticalPageLayout, AnalyticalPanel } from "@/components/market/AnalyticalPageLayout";
import { SUPPORTED_EXCHANGES, exchangeInfo, normalizeMarketTicker } from "@/lib/market-currency";
import type { ChartRange } from "@/lib/market";

type QuoteRow = {
  ticker: string; exchange: string; price: number; change: number; changePercent: number;
  currency: string; lastUpdated: string; name?: string; freshness?: "DELAYED" | "END_OF_DAY" | "STALE";
};
type SeriesPayload = {
  points: Array<{ time: number; price: number }>;
  meta?: { source?: string; freshness?: string; fetchedAt?: string; currency?: string };
  error?: string;
};

const RANGES: ChartRange[] = ["1d", "5d", "1mo", "3mo", "6mo", "1y", "5y", "max"];
const DEFAULT_EXCHANGE = "NASDAQ";

const MARKET_BENCHMARKS: Record<string, { symbol: string; label: string }> = {
  PSX: { symbol: "KSE100", label: "KSE-100" },
  NSE: { symbol: "^NSEI", label: "NIFTY 50" },
  BSE: { symbol: "^BSESN", label: "S&P BSE SENSEX" },
  NYSE: { symbol: "^NYA", label: "NYSE Composite" },
  NASDAQ: { symbol: "^IXIC", label: "NASDAQ Composite" },
  LSE: { symbol: "^FTSE", label: "FTSE 100" },
  TSX: { symbol: "^GSPTSE", label: "S&P/TSX Composite" },
  ASX: { symbol: "^AXJO", label: "S&P/ASX 200" },
  HKEX: { symbol: "^HSI", label: "Hang Seng Index" },
  TSE: { symbol: "^N225", label: "Nikkei 225" },
  JPX: { symbol: "^N225", label: "Nikkei 225" },
  KRX: { symbol: "^KS11", label: "KOSPI" },
  SGX: { symbol: "^STI", label: "Straits Times Index" },
  SIX: { symbol: "^SSMI", label: "SMI" },
  XETRA: { symbol: "^GDAXI", label: "DAX" },
  FRA: { symbol: "^GDAXI", label: "DAX" },
  EPA: { symbol: "^FCHI", label: "CAC 40" },
  AMS: { symbol: "^AEX", label: "AEX" },
  B3: { symbol: "^BVSP", label: "IBOVESPA" },
  BMV: { symbol: "^MXX", label: "S&P/BMV IPC" },
  TADAWUL: { symbol: "^TASI", label: "Tadawul All Share" },
};

function money(value: number, currency: string) {
  if (!Number.isFinite(value)) return "—";
  try { return new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 2 }).format(value); }
  catch { return value.toLocaleString(undefined, { maximumFractionDigits: 2 }) + " " + currency; }
}
function pct(value: number) { return Number.isFinite(value) ? `${value > 0 ? "+" : ""}${value.toFixed(2)}%` : "—"; }
function average(values: number[]) { return values.length ? values.reduce((a,b)=>a+b,0)/values.length : null; }

export function GlobalMarketExplorer() {
  const [exchange, setExchange] = useState(DEFAULT_EXCHANGE);
  const [symbolInput, setSymbolInput] = useState("AAPL");
  const [symbol, setSymbol] = useState("AAPL");
  const [range, setRange] = useState<ChartRange>("1y");
  const market = exchangeInfo(exchange);
  const providerSymbol = normalizeMarketTicker(symbol, exchange);

  const quote = useQuery({
    queryKey: ["global-market-quote", exchange, symbol],
    enabled: Boolean(providerSymbol),
    queryFn: async () => {
      const response = await fetch("/api/market-data", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tickers: [{ ticker: symbol, exchange }] }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Quote request failed.");
      const row = (payload.prices ?? [])[0] as QuoteRow | undefined;
      if (!row) throw new Error(`No verified quote returned for ${symbol} on ${exchange}. Check the ticker and exchange.`);
      return row;
    },
    staleTime: 60_000,
    retry: 1,
  });

  const history = useQuery({
    queryKey: ["global-market-history", exchange, symbol, range],
    enabled: Boolean(providerSymbol),
    queryFn: async () => {
      const params = new URLSearchParams({ symbol, exchange, range, interval: range === "1d" ? "5m" : "1d" });
      const response = await fetch(`/api/market-data?${params.toString()}`, { cache: "no-store" });
      const payload = await response.json() as SeriesPayload;
      if (!response.ok && !payload.points?.length) throw new Error(payload.error || "Historical market data is unavailable.");
      if (payload.error && !payload.points?.length) throw new Error(payload.error);
      return payload;
    },
    staleTime: 5 * 60_000,
    retry: 1,
  });

  const analytics = useMemo(() => {
    const points = history.data?.points ?? [];
    const values = points.map(point => point.price).filter(value => Number.isFinite(value) && value > 0);
    if (!values.length) return null;
    const first = values[0]!, last = values[values.length - 1]!;
    const peak = Math.max(...values);
    const trough = Math.min(...values);
    const returns = values.slice(1).map((value, index) => values[index]! > 0 ? value / values[index]! - 1 : 0);
    const mean = average(returns);
    const variance = mean == null ? null : average(returns.map(value => (value - mean) ** 2));
    const volatility = variance == null ? null : Math.sqrt(variance) * Math.sqrt(252) * 100;
    const sma = (period: number) => values.length >= period ? average(values.slice(-period)) : null;
    let runningPeak = values[0]!;
    let maxDrawdown = 0;
    for (const value of values) { runningPeak = Math.max(runningPeak, value); maxDrawdown = Math.min(maxDrawdown, value / runningPeak - 1); }
    return {
      points: values.length, first, last, high: peak, low: trough,
      periodReturn: (last / first - 1) * 100,
      volatility, sma20: sma(20), sma50: sma(50), maxDrawdown: maxDrawdown * 100,
      direction: last >= first ? "positive" : "negative",
    };
  }, [history.data?.points]);

  // The chart endpoint is historical by definition; its HISTORICAL label must not
  // be used as the freshness of the latest quote shown in the metric cards.
  const freshness = quote.data?.freshness ?? (quote.isError ? "UNAVAILABLE" : "UNAVAILABLE");
  const source = exchange === "PSX" ? "Pakistan Stock Exchange" : "Yahoo Finance";
  const submit = () => {
    const next = symbolInput.trim().toUpperCase();
    if (!next) return;
    setSymbol(next);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <AnalyticalPageLayout
        title="Global Markets"
        subtitle="Explore listed equities across supported exchanges, inspect historical prices, and review instrument-level risk and trend statistics. Data availability varies by exchange and provider."
        freshness={freshness as never}
        source={source}
        fetchedAt={quote.data?.lastUpdated}
        fullBleed
        hideMarketStatus
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select aria-label="Exchange" value={exchange} onChange={event => setExchange(event.target.value)}
              className="max-w-[230px] rounded-md px-3 py-2 text-sm"
              style={{ border: "1px solid var(--hairline)", background: "var(--surface-sunken)", color: "var(--color-text)" }}>
              {SUPPORTED_EXCHANGES.map(item => <option key={item.code} value={item.code}>{item.name} · {item.code}</option>)}
            </select>
            {MARKET_BENCHMARKS[exchange] ? <button type="button" onClick={() => { const benchmark = MARKET_BENCHMARKS[exchange]!; setSymbolInput(benchmark.symbol); setSymbol(benchmark.symbol); }} className="rounded-md border px-3 py-2 text-xs font-medium" style={{borderColor:"var(--hairline)",color:"var(--color-text)"}}>Load {MARKET_BENCHMARKS[exchange]!.label}</button> : null}
            <div className="flex items-center gap-1 rounded-md border px-2" style={{ borderColor: "var(--hairline)", background: "var(--surface-sunken)" }}>
              <input aria-label="Ticker symbol" value={symbolInput} onChange={event => setSymbolInput(event.target.value.toUpperCase())}
                onKeyDown={event => { if (event.key === "Enter") submit(); }} placeholder="Ticker"
                className="w-24 bg-transparent py-2 text-sm outline-none" />
              <button type="button" onClick={submit} className="p-1.5" aria-label="Load ticker"><Search size={15}/></button>
            </div>
          </div>
        }
      >
        <div className="space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4" style={{ borderColor: "var(--hairline)" }}>
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-lg" style={{ background: "var(--surface-sunken)" }}><Globe2 size={19}/></div>
              <div>
                <p className="text-sm font-semibold">{market?.name ?? exchange}</p>
                <p className="text-xs" style={{ color: "var(--ink-3)" }}>{market?.country ?? "Exchange"} · {market?.currency ?? "—"} · {symbol}</p>
              </div>
            </div>
          </div>

          {quote.isError && <p role="alert" className="rounded-lg border p-3 text-sm" style={{borderColor:"var(--hairline)",color:"var(--bad)"}}>{(quote.error as Error).message}</p>}
          {history.isError && <p role="alert" className="rounded-lg border p-3 text-sm" style={{borderColor:"var(--hairline)",color:"var(--bad)"}}>{(history.error as Error).message}</p>}

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Metric label="Latest price" value={quote.data ? money(quote.data.price, quote.data.currency || market?.currency || "USD") : "—"} detail={quote.data ? new Date(quote.data.lastUpdated).toLocaleString() : quote.isLoading ? "Fetching quote…" : "No verified quote"} />
            <Metric label="Session change" value={quote.data ? pct(quote.data.changePercent) : "—"} detail={quote.data ? money(quote.data.change, quote.data.currency || market?.currency || "USD") : "Awaiting quote"} positive={quote.data ? quote.data.changePercent >= 0 : undefined} />
            <Metric label="Selected-period return" value={analytics ? pct(analytics.periodReturn) : "—"} detail={analytics ? `${analytics.points.toLocaleString()} observations` : "Historical series unavailable"} positive={analytics ? analytics.periodReturn >= 0 : undefined}/>
            <Metric label="Annualised volatility" value={analytics?.volatility == null ? "—" : pct(analytics.volatility)} detail="Historical standard deviation · annualised"/>
          </div>

          <AnalyticalPanel title={`${symbol} · Price history`} subtitle={`${market?.name ?? exchange} · ${range} · ${history.data?.meta?.currency ?? market?.currency ?? ""}`}>
            <ChartWorkspace points={history.data?.points ?? []} range={range} onRange={setRange} height={430} loading={history.isLoading} error={history.isError ? (history.error as Error).message : null}/>
          </AnalyticalPanel>

          <div className="grid gap-4 xl:grid-cols-2">
            <AnalyticalPanel title="Trend & valuation context" subtitle="Computed from the returned historical price series">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                <Stat label="Period high" value={analytics ? money(analytics.high, market?.currency ?? "USD") : "—"}/>
                <Stat label="Period low" value={analytics ? money(analytics.low, market?.currency ?? "USD") : "—"}/>
                <Stat label="Max drawdown" value={analytics ? pct(analytics.maxDrawdown) : "—"}/>
                <Stat label="20-period average" value={analytics?.sma20 == null ? "—" : money(analytics.sma20, market?.currency ?? "USD")}/>
                <Stat label="50-period average" value={analytics?.sma50 == null ? "—" : money(analytics.sma50, market?.currency ?? "USD")}/>
                <Stat label="Observations" value={analytics ? analytics.points.toLocaleString() : "—"}/>
              </div>
              <p className="mt-4 text-xs leading-5" style={{color:"var(--ink-3)"}}>Moving averages use available closes. Volatility is an annualised estimate from observed returns; it is not a forecast. These metrics describe historical data and are not investment recommendations.</p>
            </AnalyticalPanel>
            <AnalyticalPanel title="Exchange profile" subtitle="Listing venue and data coverage">
              <dl className="grid grid-cols-2 gap-x-4 gap-y-4 text-sm">
                <Info label="Exchange" value={market?.name ?? exchange}/>
                <Info label="Country / region" value={market?.country ?? "Not classified"}/>
                <Info label="Trading currency" value={market?.currency ?? "Not mapped"}/>
                <Info label="Provider symbol" value={providerSymbol ?? "Not supported"}/>
                <Info label="Quote status" value={quote.data ? "Quote available" : quote.isLoading ? "Loading" : "Unavailable"}/>
                <Info label="History status" value={history.data?.points?.length ? "History available" : history.isLoading ? "Loading" : "Unavailable"}/>
              </dl>
              {!providerSymbol && <p className="mt-4 text-xs" style={{color:"var(--bad)"}}>This exchange is recognised for portfolio records and currency accounting, but does not currently have a configured quote-provider mapping.</p>}
            </AnalyticalPanel>
          </div>
          <p className="text-[11px] leading-5" style={{color:"var(--ink-3)"}}>Coverage includes exchanges with a configured Yahoo Finance symbol mapping and the dedicated PSX data adapter. A market being listed in the exchange directory does not guarantee a quote or historical feed for every security. Always check the source and timestamp before relying on a value.</p>
        </div>
      </AnalyticalPageLayout>
    </div>
  );
}

function Metric({label,value,detail,positive}:{label:string;value:string;detail:string;positive?:boolean}) {
  return <div className="min-w-0 rounded-xl border p-4" style={{borderColor:"var(--hairline)",background:"var(--surface)"}}>
    <p className="text-xs" style={{color:"var(--ink-3)"}}>{label}</p>
    <p className="tnum mt-2 truncate text-xl font-semibold" style={{color:positive===undefined?"var(--color-text)":positive?"var(--ok)":"var(--bad)"}}>{value}</p>
    <p className="mt-1 truncate text-[11px]" style={{color:"var(--ink-3)"}}>{detail}</p>
  </div>;
}
function Stat({label,value}:{label:string;value:string}) { return <div><p className="text-[10px] uppercase tracking-wide" style={{color:"var(--ink-3)"}}>{label}</p><p className="tnum mt-1 text-sm font-semibold">{value}</p></div>; }
function Info({label,value}:{label:string;value:string}) { return <div><dt className="text-xs" style={{color:"var(--ink-3)"}}>{label}</dt><dd className="mt-1 break-words text-sm font-medium">{value}</dd></div>; }
