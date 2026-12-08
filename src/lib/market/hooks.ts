import { useQuery } from "@tanstack/react-query";
import {
  getHistoricalOHLCV,
  getIndices,
  getMarketBreadthFromUniverse,
  getMarketStatus,
  getQuote,
  getQuotes,
} from "./provider";
import type { ChartRange } from "./types";
import { PSX_TICKER_DEFAULTS } from "./psx-universe";

export function useMarketStatus() {
  return useQuery({
    queryKey: ["psx-market-status"],
    queryFn: getMarketStatus,
    staleTime: 60_000,
    refetchInterval: 60_000,
  });
}

export function usePsxIndices() {
  return useQuery({
    queryKey: ["psx-indices"],
    queryFn: getIndices,
    staleTime: 60_000,
    refetchInterval: 2 * 60_000,
  });
}

export function usePsxQuote(symbol: string | null | undefined, exchange = "PSX") {
  return useQuery({
    queryKey: ["psx-quote", exchange, symbol],
    enabled: !!symbol,
    queryFn: () => getQuote(symbol!, exchange),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
}

export function usePsxQuotes(symbols: string[], exchange = "PSX") {
  return useQuery({
    queryKey: ["psx-quotes", exchange, ...symbols],
    enabled: symbols.length > 0,
    queryFn: () => getQuotes(symbols.map((symbol) => ({ symbol, exchange }))),
    staleTime: 60_000,
    refetchInterval: 60_000,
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
  return useQuery({
    queryKey: ["psx-history", exchange, symbol, range],
    enabled: !!symbol,
    queryFn: () => getHistoricalOHLCV(symbol!, range, exchange),
    staleTime: range === "1d" ? 15_000 : 5 * 60_000,
    refetchInterval: range === "1d" ? 30_000 : 5 * 60_000,
  });
}

export function useMarketUniverseAnalytics() {
  return useQuery({
    queryKey: ["psx-universe-analytics"],
    queryFn: getMarketBreadthFromUniverse,
    staleTime: 60_000,
    refetchInterval: 2 * 60_000,
    retry: 2,
  });
}
