import { fetchAllPsxMarketSnapshot, fetchMarketPrices } from "@/lib/market-data";
import { PSX_COMPANIES, PSX_INDICES, findPsxCompany } from "./psx-universe";
import { synthesizeBarsFromCloses } from "./indicators";
import type {
  ChartInterval,
  ChartRange,
  CompanyProfile,
  HistoricalSeries,
  IndexSnapshot,
  MarketBreadth,
  MarketMeta,
  MarketStatus,
  Quote,
  SectorPerformance,
} from "./types";

const HISTORY_CACHE = new Map<string, { expires: number; series: HistoricalSeries }>();
const HISTORY_TTL = 5 * 60 * 1000;

function classifyPsxFreshness(lastUpdated: string): MarketMeta {
  const fetchedAt = new Date().toISOString();
  const ageMs = Date.now() - new Date(lastUpdated).getTime();
  const ageHours = ageMs / (60 * 60 * 1000);
  // PSX market-watch is delayed; never label this feed as real-time.
  if (!Number.isFinite(ageMs) || ageHours > 24) {
    return {
      source: "Pakistan Stock Exchange market watch",
      fetchedAt,
      freshness: "STALE",
      currency: "PKR",
    };
  }
  return {
    source: "Pakistan Stock Exchange market watch",
    fetchedAt,
    freshness: "DELAYED",
    delayMinutes: 5,
    currency: "PKR",
  };
}

function psxMarketStatus(): MarketStatus {
  // Official regular-market timetable, interpreted strictly in Asia/Karachi.
  const now = new Date();
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Karachi",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(now).map((part) => [part.type, part.value]),
  );
  const weekday = parts.weekday ?? "";
  const hour = Number(parts.hour);
  const minute = Number(parts.minute);
  const mins = hour * 60 + minute;
  const weekend = weekday === "Sat" || weekday === "Sun";

  let session: MarketStatus["session"] = "CLOSED";
  if (!weekend && weekday === "Fri") {
    if ((mins >= 9 * 60 && mins < 9 * 60 + 17) ||
        (mins >= 14 * 60 + 15 && mins < 14 * 60 + 32)) {
      session = "PRE_OPEN";
    } else if ((mins >= 9 * 60 + 17 && mins < 12 * 60) ||
               (mins >= 14 * 60 + 32 && mins < 16 * 60 + 30)) {
      session = "OPEN";
    } else if ((mins >= 16 * 60 + 35 && mins < 16 * 60 + 50)) {
      session = "POST";
    }
  } else if (!weekend) {
    if (mins >= 9 * 60 + 15 && mins < 9 * 60 + 32) {
      session = "PRE_OPEN";
    } else if (mins >= 9 * 60 + 32 && mins < 15 * 60 + 30) {
      session = "OPEN";
    } else if (mins >= 15 * 60 + 35 && mins < 15 * 60 + 50) {
      session = "POST";
    }
  }

  const exchangeClock = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Karachi",
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(now);

  return {
    exchange: "PSX",
    session,
    localTimeZone: "Asia/Karachi",
    asOf: now.toISOString(),
    note: `Exchange clock: ${exchangeClock} PKT. Regular market: Mon–Thu 09:32–15:30; Friday 09:17–12:00 and 14:32–16:30. Holiday and special-session closures are not included in this estimate.`,
  };
}

export async function getMarketStatus(): Promise<MarketStatus> {
  return psxMarketStatus();
}

export async function getQuotes(
  symbols: Array<{ symbol: string; exchange?: string }>,
): Promise<Quote[]> {
  const tickers = symbols.map((s) => {
    const rawExchange = (s.exchange ?? "PSX").toUpperCase();
    const exchange = ["PSX", "KSE", "KARACHI", "KARACHI STOCK EXCHANGE", "PAKISTAN STOCK EXCHANGE"].includes(rawExchange)
      ? "PSX"
      : rawExchange;
    return { ticker: s.symbol.toUpperCase(), exchange };
  });
  const map = await fetchMarketPrices(tickers);
  return tickers
    .map(({ ticker, exchange }) => {
      const row = map.get(`${exchange}:${ticker}`);
      if (!row) return null;
      const company = exchange === "PSX" ? findPsxCompany(ticker) : undefined;
      const meta = row.cached
        ? { source: "PSX market watch (cached)", fetchedAt: new Date().toISOString(), freshness: "CACHED" as const, currency: "PKR" }
        : classifyPsxFreshness(row.lastUpdated);
      return {
        symbol: ticker,
        exchange,
        name: row.name ?? company?.name,
        sector: row.sector ?? company?.sector,
        price: row.price,
        change: row.change,
        changePercent: row.changePercent,
        qualityStatus: row.qualityStatus ?? (Number.isFinite(row.changePercent) ? "VALID" : "UNVERIFIED"),
        peRatio: row.peRatio,
        dividendYield: row.dividendYield,
        tradedToday: row.tradedToday,
        currency: row.currency,
        marketState: "UNKNOWN" as const,
        lastUpdated: row.lastUpdated,
        meta,
      } satisfies Quote;
    })
    .filter((q): q is Quote => q != null);
}

export async function getQuote(symbol: string, exchange = "PSX"): Promise<Quote | null> {
  const [quote] = await getQuotes([{ symbol, exchange }]);
  return quote ?? null;
}

export async function getIndices(): Promise<IndexSnapshot[]> {
  const quotes = await getQuotes(PSX_INDICES.map((i) => ({ symbol: i.symbol, exchange: i.exchange })));
  const bySymbol = new Map(quotes.map((q) => [q.symbol, q]));
  return PSX_INDICES.map((idx) => {
    const q = bySymbol.get(idx.symbol);
    if (!q) {
      return {
        indexId: idx.id,
        label: idx.label,
        symbol: idx.symbol,
        exchange: idx.exchange,
        price: Number.NaN,
        change: Number.NaN,
        changePercent: Number.NaN,
        currency: "PKR",
        marketState: "UNKNOWN" as const,
        lastUpdated: "",
        meta: {
          source: "Pakistan Stock Exchange (EOD)",
          fetchedAt: new Date().toISOString(),
          freshness: "UNAVAILABLE" as const,
          error: `No published EOD quote for ${idx.symbol}.`,
        },
      } satisfies IndexSnapshot;
    }
    return { ...q, indexId: idx.id, label: idx.label };
  });
}

export async function getHistoricalOHLCV(
  symbol: string,
  range: ChartRange = "1mo",
  exchange = "PSX",
  interval: ChartInterval = "1d",
): Promise<HistoricalSeries> {
  const key = `${exchange}:${symbol}:${range}:${interval}`;
  const cached = HISTORY_CACHE.get(key);
  if (range !== "1d" && cached && cached.expires > Date.now()) return cached.series;

  const url = new URL("/api/market-data", typeof window === "undefined" ? "http://localhost" : window.location.origin);
  url.searchParams.set("symbol", symbol.toUpperCase());
  url.searchParams.set("exchange", exchange.toUpperCase());
  url.searchParams.set("range", range);
  url.searchParams.set("interval", interval);

  try {
    const response = await fetch(`${url.pathname}${url.search}`, { cache: "no-store" });
    const payload = await response.json();
    const points = Array.isArray(payload.points)
      ? (payload.points as Array<{ time: number; price: number }>).filter(
          (p) => Number.isFinite(p.time) && Number.isFinite(p.price) && p.price > 0,
        )
      : [];
    const lastUpdated =
      points.length > 0
        ? new Date(points[points.length - 1]!.time).toISOString()
        : "";
    const meta: MarketMeta = {
      source: payload.meta?.source ?? (exchange === "PSX" ? "Pakistan Stock Exchange (EOD)" : "Market data"),
      fetchedAt: payload.meta?.fetchedAt ?? new Date().toISOString(),
      freshness: payload.meta?.freshness ?? (points.length ? "HISTORICAL" : "UNAVAILABLE"),
      currency: payload.meta?.currency ?? (exchange === "PSX" ? "PKR" : undefined),
      error: payload.error,
    };
    if (points.length && exchange === "PSX" && !["DELAYED", "CACHED"].includes(payload.meta?.freshness ?? "")) {
      Object.assign(meta, classifyPsxFreshness(lastUpdated));
      meta.freshness = "HISTORICAL";
    }
    const series: HistoricalSeries = {
      symbol: symbol.toUpperCase(),
      exchange: exchange.toUpperCase(),
      range,
      interval,
      points,
      bars: points.length ? synthesizeBarsFromCloses(points) : [],
      meta,
    };
    if (points.length && range !== "1d") HISTORY_CACHE.set(key, { expires: Date.now() + HISTORY_TTL, series });
    return series;
  } catch (error) {
    return {
      symbol: symbol.toUpperCase(),
      exchange: exchange.toUpperCase(),
      range,
      interval,
      points: [],
      bars: [],
      meta: {
        source: "Pakistan Stock Exchange (EOD)",
        fetchedAt: new Date().toISOString(),
        freshness: "UNAVAILABLE",
        error: error instanceof Error ? error.message : "Historical request failed.",
      },
    };
  }
}

export async function getCompanyInformation(symbol: string): Promise<CompanyProfile | null> {
  return findPsxCompany(symbol) ?? null;
}

/**
 * Breadth / sector metrics derived from the exchange-wide PSX market-watch feed.
 * Coverage is the set of instruments with a published quote in that snapshot.
 */
export async function getMarketBreadthFromUniverse(): Promise<{
  breadth: MarketBreadth;
  sectors: SectorPerformance[];
  quotes: Quote[];
  symbols: Array<{ symbol: string; name: string; sector?: string; isETF?: boolean; isDebt?: boolean }>;
}> {
  // Use the exchange-wide market-watch snapshot and full PSX instrument master.
  // The board feed is delayed; unavailable prices are not fabricated.
  const snapshot = await fetchAllPsxMarketSnapshot();
  const rows = snapshot.prices;
  const symbols = snapshot.symbols.length
    ? snapshot.symbols
    : PSX_COMPANIES.map((company) => ({
        symbol: company.symbol,
        name: company.name,
        sector: company.sector,
      }));
  const quotes: Quote[] = rows.map((row) => ({
    symbol: row.ticker,
    exchange: "PSX",
    name: row.name ?? findPsxCompany(row.ticker)?.name ?? row.ticker,
    sector: row.sector ?? findPsxCompany(row.ticker)?.sector ?? "Unclassified",
    price: row.price,
    change: row.change,
    changePercent: row.changePercent,
    qualityStatus: row.qualityStatus ?? (Number.isFinite(row.changePercent) ? "VALID" : "UNVERIFIED"),
    peRatio: row.peRatio,
    dividendYield: row.dividendYield,
    tradedToday: row.tradedToday,
    currency: row.currency || "PKR",
    marketState: "UNKNOWN",
    lastUpdated: row.lastUpdated,
    meta: {
      source: row.source ?? "PSX market watch",
      fetchedAt: new Date().toISOString(),
      freshness: !Number.isFinite(Date.parse(row.lastUpdated)) || Date.now() - Date.parse(row.lastUpdated) > 24 * 60 * 60 * 1000
        ? "STALE"
        : row.cached ? "CACHED" : "DELAYED",
      delayMinutes: 5,
      currency: "PKR",
    },
  }));
  const verifiedCurrentQuotes = quotes.filter((quote) =>
    quote.meta.freshness === "DELAYED" &&
    quote.qualityStatus === "VALID" &&
    Number.isFinite(quote.price) && quote.price > 0 &&
    Number.isFinite(quote.changePercent) &&
    Math.abs(quote.changePercent) <= 100
  );
  let advancing = 0;
  let declining = 0;
  let unchanged = 0;
  for (const q of verifiedCurrentQuotes) {
    if (q.changePercent > 0.05) advancing++;
    else if (q.changePercent < -0.05) declining++;
    else unchanged++;
  }
  const total = advancing + declining + unchanged;
  const quoteTimes = quotes.map((quote) => Date.parse(quote.lastUpdated)).filter((time) => Number.isFinite(time));
  const latestQuoteTime = quoteTimes.length ? Math.max(...quoteTimes) : null;
  const breadth: MarketBreadth = {
    advancing,
    declining,
    unchanged,
    advanceDeclineRatio: declining === 0 ? advancing : advancing / declining,
    participation: symbols.length
      ? Math.min(1, verifiedCurrentQuotes.length / symbols.length)
      : verifiedCurrentQuotes.length ? 1 : 0,
    asOf: latestQuoteTime == null ? "" : new Date(latestQuoteTime).toISOString(),
    meta: {
      source: rows[0]?.source ?? "PSX market watch",
      fetchedAt: new Date().toISOString(),
      freshness: !latestQuoteTime || Date.now() - latestQuoteTime > 24 * 60 * 60 * 1000
        ? "STALE"
        : rows.some((row) => row.cached) ? "CACHED" : "DELAYED",
      delayMinutes: 5,
      currency: "PKR",
      error: quotes.length ? snapshot.error : snapshot.error ?? "PSX market-watch data is currently unavailable.",
    },
  };

  // Sector statistics must use only validated percentage observations.
  const sectorEligibleQuotes = quotes.filter((q) =>
    q.qualityStatus === "VALID" && Number.isFinite(q.changePercent) && Math.abs(q.changePercent) <= 100 &&
    Number.isFinite(q.price) && q.price > 0
  );
  const bySector = new Map<string, Quote[]>();
  for (const q of sectorEligibleQuotes) {
    const sector = q.sector ?? "Unclassified";
    const list = bySector.get(sector) ?? [];
    list.push(q);
    bySector.set(sector, list);
  }
  const sectors: SectorPerformance[] = [...bySector.entries()]
    .map(([sector, list]) => ({
      sector,
      returnPercent: list.reduce((sum, q) => sum + q.changePercent, 0) / Math.max(list.length, 1),
      advancing: list.filter((q) => q.changePercent > 0.05).length,
      declining: list.filter((q) => q.changePercent < -0.05).length,
      unchanged: list.filter((q) => Math.abs(q.changePercent) <= 0.05).length,
      volume: undefined,
      constituents: list.length,
    }))
    .sort((a, b) => b.returnPercent - a.returnPercent);

  return { breadth, sectors, quotes, symbols };
}

export const MarketDataProvider = {
  getIndices,
  getQuote,
  getQuotes,
  getHistoricalOHLCV,
  getMarketBreadth: getMarketBreadthFromUniverse,
  getSectorPerformance: async () => (await getMarketBreadthFromUniverse()).sectors,
  getCompanyInformation,
  getMarketStatus,
};
