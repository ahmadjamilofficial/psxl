import { useQuery } from "@tanstack/react-query";
import { useAuth, DEMO_ORG_ID } from "@/lib/auth-context";
import {
  getHistoricalOHLCV,
  getIndices,
  getMarketBreadthFromUniverse,
  getMarketStatus,
  getQuote,
  getQuotes,
} from "./provider";
import type {
  ChartRange,
  HistoricalSeries,
  IndexSnapshot,
  MarketBreadth,
  MarketStatus,
  Quote,
  SectorPerformance,
} from "./types";
import { PSX_COMPANIES, PSX_INDICES, PSX_TICKER_DEFAULTS } from "./psx-universe";

const DEMO_META = {
  source: "Fictitious PSXL demo dataset",
  fetchedAt: "2026-12-09T12:00:00.000Z",
  freshness: "MODEL_GENERATED" as const,
  currency: "PKR",
};

function demoBasePrice(symbol: string): number {
  if (symbol === "KSE100") return 168_500;
  if (symbol === "KSE30") return 51_200;
  if (symbol === "KMI30") return 82_400;
  const company = PSX_COMPANIES.find((item) => item.symbol === symbol);
  if (company?.marketCapHint === "mega") return 420 + (symbol.length * 31);
  if (company?.marketCapHint === "large") return 210 + (symbol.length * 19);
  return 75 + (symbol.length * 23);
}

export function getDemoQuote(symbol: string): Quote {
  const ticker = symbol.toUpperCase();
  const company = PSX_COMPANIES.find((item) => item.symbol === ticker);
  const seed = [...ticker].reduce((total, char) => total + char.charCodeAt(0), 0);
  const changePercent = Number((((seed % 190) - 92) / 100).toFixed(2));
  const price = Number((demoBasePrice(ticker) * (1 + changePercent / 100)).toFixed(2));
  return {
    symbol: ticker,
    exchange: "PSX",
    name: company?.name ?? (ticker === "KSE100" ? "KSE-100 Index" : ticker === "KSE30" ? "KSE-30 Index" : ticker === "KMI30" ? "KMI-30 Index" : ticker),
    sector: company?.sector ?? "Market Index",
    price,
    change: Number((price * changePercent / 100).toFixed(2)),
    changePercent,
    previousClose: Number((price - price * changePercent / 100).toFixed(2)),
    peRatio: 5 + (seed % 240) / 10,
    dividendYield: Number(((seed % 65) / 10).toFixed(2)),
    tradedToday: true,
    sessionHigh: Number((price * 1.018).toFixed(2)),
    sessionLow: Number((price * 0.982).toFixed(2)),
    volume: 125_000 + seed * 1_337,
    currency: "PKR",
    marketState: "CLOSED",
    lastUpdated: DEMO_META.fetchedAt,
    meta: { ...DEMO_META },
  };
}

const rangePoints: Record<ChartRange, number> = {
  "1d": 78, "5d": 30, "1mo": 22, "3mo": 66, "6mo": 132, "1y": 252, "5y": 1260, max: 1500,
};

export function getDemoHistoricalSeries(symbol: string, range: ChartRange = "1mo"): HistoricalSeries {
  const count = rangePoints[range];
  const base = demoBasePrice(symbol.toUpperCase());
  const stepMs = range === "1d" ? 5 * 60_000 : 24 * 60 * 60_000;
  const end = Date.UTC(2026, 11, 9, 12);
  const points = Array.from({ length: count }, (_, index) => {
    const progress = index / Math.max(1, count - 1);
    const wave = Math.sin(index * 0.19 + symbol.length) * 0.018;
    const cycle = Math.cos(index * 0.047 + symbol.charCodeAt(0)) * 0.011;
    const trend = (progress - 0.5) * 0.12;
    return {
      time: end - (count - index - 1) * stepMs,
      price: Number((base * (1 + trend + wave + cycle)).toFixed(2)),
    };
  });
  const bars = points.map((point, index) => {
    const previous = points[Math.max(0, index - 1)]!.price;
    const open = previous;
    const close = point.price;
    return {
      time: point.time,
      open: Number(open.toFixed(2)),
      high: Number((Math.max(open, close) * 1.006).toFixed(2)),
      low: Number((Math.min(open, close) * 0.994).toFixed(2)),
      close,
      volume: 50_000 + (index * 7919) % 1_500_000,
    };
  });
  return {
    symbol: symbol.toUpperCase(),
    exchange: "PSX",
    range,
    interval: range === "1d" ? "5m" : range === "5y" || range === "max" ? "1wk" : "1d",
    points,
    bars,
    meta: { ...DEMO_META },
  };
}

function getDemoMarketUniverse(): {
  breadth: MarketBreadth;
  sectors: SectorPerformance[];
  quotes: Quote[];
  symbols: Array<{ symbol: string; name: string; sector?: string; isETF?: boolean; isDebt?: boolean }>;
} {
  const quotes = PSX_COMPANIES.map((company) => getDemoQuote(company.symbol));
  const advancing = quotes.filter((quote) => quote.changePercent > 0.05).length;
  const declining = quotes.filter((quote) => quote.changePercent < -0.05).length;
  const unchanged = quotes.length - advancing - declining;
  const sectors = [...new Set(quotes.map((quote) => quote.sector ?? "Unclassified"))].map((sector) => {
    const rows = quotes.filter((quote) => quote.sector === sector);
    return {
      sector,
      returnPercent: rows.reduce((sum, quote) => sum + quote.changePercent, 0) / Math.max(1, rows.length),
      advancing: rows.filter((quote) => quote.changePercent > 0.05).length,
      declining: rows.filter((quote) => quote.changePercent < -0.05).length,
      unchanged: rows.filter((quote) => Math.abs(quote.changePercent) <= 0.05).length,
      constituents: rows.length,
    };
  }).sort((a, b) => b.returnPercent - a.returnPercent);
  return {
    breadth: {
      advancing, declining, unchanged,
      advanceDeclineRatio: declining ? advancing / declining : advancing,
      participation: 1,
      asOf: DEMO_META.fetchedAt,
      meta: { ...DEMO_META },
    },
    sectors,
    quotes,
    symbols: PSX_COMPANIES.map((company) => ({
      symbol: company.symbol, name: company.name, sector: company.sector,
    })),
  };
}

export function useMarketStatus() {
  const { profile } = useAuth();
  const demo = profile?.org_id === DEMO_ORG_ID;
  return useQuery({
    queryKey: ["psx-market-status", demo],
    queryFn: () => demo ? Promise.resolve<MarketStatus>({
      exchange: "PSX", session: "CLOSED", localTimeZone: "Asia/Karachi",
      asOf: DEMO_META.fetchedAt,
      note: "Sample market session. All prices and indicators in this demo are fictitious.",
    }) : getMarketStatus(),
    staleTime: 60_000,
    refetchInterval: demo ? false : 60_000,
  });
}

export function usePsxIndices() {
  const { profile } = useAuth();
  const demo = profile?.org_id === DEMO_ORG_ID;
  return useQuery({
    queryKey: ["psx-indices", demo],
    queryFn: async () => demo
      ? PSX_INDICES.map((index) => ({
          ...getDemoQuote(index.symbol),
          indexId: index.id,
          label: index.label,
        } satisfies IndexSnapshot))
      : getIndices(),
    staleTime: 60_000,
    refetchInterval: demo ? false : 2 * 60_000,
  });
}

export function usePsxQuote(symbol: string | null | undefined, exchange = "PSX") {
  const { profile } = useAuth();
  const demo = profile?.org_id === DEMO_ORG_ID;
  return useQuery({
    queryKey: ["psx-quote", exchange, symbol, demo],
    enabled: !!symbol,
    queryFn: () => demo ? Promise.resolve(getDemoQuote(symbol!)) : getQuote(symbol!, exchange),
    staleTime: 30_000,
    refetchInterval: demo ? false : 60_000,
  });
}

export function usePsxQuotes(symbols: string[], exchange = "PSX") {
  const { profile } = useAuth();
  const demo = profile?.org_id === DEMO_ORG_ID;
  return useQuery({
    queryKey: ["psx-quotes", exchange, demo, ...symbols],
    enabled: symbols.length > 0,
    queryFn: () => demo
      ? Promise.resolve(symbols.map((symbol) => getDemoQuote(symbol)))
      : getQuotes(symbols.map((symbol) => ({ symbol, exchange }))),
    staleTime: 60_000,
    refetchInterval: demo ? false : 60_000,
  });
}

export function useTickerRibbonQuotes() {
  return usePsxQuotes([...PSX_TICKER_DEFAULTS]);
}

export function useHistoricalSeries(
  symbol: string | null | undefined,
  range: ChartRange = "1mo",
  exchange = "PSX",
) {
  const { profile } = useAuth();
  const demo = profile?.org_id === DEMO_ORG_ID;
  return useQuery({
    queryKey: ["psx-history", exchange, symbol, range, demo],
    enabled: !!symbol,
    queryFn: () => demo ? Promise.resolve(getDemoHistoricalSeries(symbol!, range)) : getHistoricalOHLCV(symbol!, range, exchange),
    staleTime: range === "1d" ? 15_000 : 5 * 60_000,
    refetchInterval: demo ? false : range === "1d" ? 30_000 : 5 * 60_000,
  });
}

export function useMarketUniverseAnalytics() {
  const { profile } = useAuth();
  const demo = profile?.org_id === DEMO_ORG_ID;
  return useQuery({
    queryKey: ["psx-universe-analytics", demo],
    queryFn: () => demo ? Promise.resolve(getDemoMarketUniverse()) : getMarketBreadthFromUniverse(),
    staleTime: 60_000,
    refetchInterval: demo ? false : 2 * 60_000,
    retry: 2,
  });
}
