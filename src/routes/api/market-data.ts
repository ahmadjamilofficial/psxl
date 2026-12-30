import { createFileRoute } from "@tanstack/react-router";
import { normalizeMarketTicker } from "@/lib/market-currency";
import { redisGetJson, redisSetJson } from "@/lib/redis.server";
import { resolve4 } from "node:dns/promises";
import type { LookupFunction } from "node:dns";
import { request as fetchHttpsRequest } from "node:https";

const marketJson = (body: unknown, init: ResponseInit = {}) =>
  Response.json(body, {
    ...init,
    headers: {
      "Cache-Control": "no-store",
      "Cross-Origin-Resource-Policy": "same-origin",
      "X-Content-Type-Options": "nosniff",
      ...Object.fromEntries(new Headers(init.headers).entries()),
    },
  });

// PSX's data portal is served by multiple nodes. Some DNS answers point to
// nodes that serve the website but return 403/404 for its JSON data routes.
// Keep a short-lived pin to a node that has returned a valid EOD payload and
// fail over across the current DNS answers plus previously verified PSX nodes.
const PSX_HOST = "dps.psx.com.pk";
const PSX_SEED_NODES = ["52.128.23.16", "52.128.23.6"];
const PSX_NODE_CACHE_TTL = 5 * 60 * 1000;
let psxDataNode: { address: string; expiresAt: number } | null = null;

// Small per-instance cache: PSX EOD history is slow to scrape upstream and
// does not change during most of the trading session.
const historyCache = new Map<string, { expiresAt: number; points: Array<{ time: number; price: number }> }>();
const HISTORY_CACHE_TTL = 10 * 60 * 1000;
const historySourceCache = new Map<string, string>();

function hasExpiredCachedHistory(symbol: string, range: string) {
  const cached = historyCache.get(`PSX:${symbol}:${range}`);
  return Boolean(cached?.points.length && cached.expiresAt <= Date.now());
}

type PsxHistoryPayload = { status?: number; message?: string; data?: unknown[] };

async function requestPsxPathFromNode(
  address: string,
  path: string,
  accept = "application/json",
): Promise<{ statusCode: number; body: string }> {
  const response = await new Promise<{ statusCode: number; body: string }>((resolve, reject) => {
    // Pin the socket to this IP while preserving the hostname for TLS SNI,
    // certificate validation, and the HTTP Host header.
    const lookup: LookupFunction = (_hostname, options, callback) => {
      if (options.all) callback(null, [{ address, family: 4 }]);
      else callback(null, address, 4);
    };
    const req = fetchHttpsRequest({
      hostname: PSX_HOST,
      port: 443,
      path,
      method: "GET",
      headers: {
        Accept: accept,
        "User-Agent": "PSXL/1.0",
        "X-Requested-With": "XMLHttpRequest",
      },
      lookup,
      timeout: 12_000,
    }, res => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", chunk => { body += chunk; });
      res.on("end", () => resolve({ statusCode: res.statusCode ?? 0, body }));
    });
    req.on("timeout", () => req.destroy(new Error("PSX history request timed out.")));
    req.on("error", reject);
    req.end();
  });

  return response;
}

async function requestPsxHistoryFromNode(address: string, symbol: string) {
  return requestPsxPathFromNode(address, `/timeseries/eod/${encodeURIComponent(symbol)}`);
}

let psxSymbolsCache: { expiresAt: number; symbols: Array<{ symbol: string; name: string; sector?: string; isETF?: boolean; isDebt?: boolean }> } | null = null;

async function fetchPsxSymbols() {
  if (psxSymbolsCache && psxSymbolsCache.expiresAt > Date.now()) return psxSymbolsCache.symbols;
  const shared = await redisGetJson<{ symbols: Array<{ symbol: string; name: string; sector?: string; isETF?: boolean; isDebt?: boolean }> }>(
    "psxl:cache:v1:market:psx:symbols",
  );
  if (shared?.symbols?.length) {
    psxSymbolsCache = { expiresAt: Date.now() + 6 * 60 * 60 * 1000, symbols: shared.symbols };
    return shared.symbols;
  }
  const dnsNodes = await resolve4(PSX_HOST).catch(() => [] as string[]);
  const candidates = [...new Set([...dnsNodes, ...PSX_SEED_NODES])];
  for (const address of candidates) {
    try {
      const response = await requestPsxPathFromNode(address, "/symbols");
      if (response.statusCode < 200 || response.statusCode >= 300) continue;
      const payload = JSON.parse(response.body);
      if (!Array.isArray(payload)) continue;
      const symbols = payload.map((item: any) => ({
        symbol: String(item?.symbol ?? item?.SYMBOL ?? "").trim().toUpperCase(),
        name: String(item?.name ?? item?.companyName ?? item?.symbol ?? "").trim(),
        sector: item?.sectorName ?? item?.sector_name ?? item?.sector,
        isETF: Boolean(item?.isETF ?? item?.is_etf),
        isDebt: Boolean(item?.isDebt ?? item?.is_debt),
      })).filter((item: { symbol: string; name: string }) => item.symbol && item.name);
      if (symbols.length) {
        psxSymbolsCache = { expiresAt: Date.now() + 24 * 60 * 60 * 1000, symbols };
        await redisSetJson("psxl:cache:v1:market:psx:symbols", { symbols }, 24 * 60 * 60, 512 * 1024);
        return symbols;
      }
    } catch {
      // Try the next PSX node; a healthy website node may not serve data routes.
    }
  }

  // Secondary public directory source. The PSX /symbols endpoint is the
  // authority; this supplements it when a DPS node is temporarily unhealthy.
  try {
    const response = await fetch("https://psxdata-api.fastapicloud.dev/stocks", {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(10000),
    });
    if (response.ok) {
      const payload = await response.json();
      const rows = Array.isArray(payload) ? payload
        : Array.isArray(payload?.stocks) ? payload.stocks
          : Array.isArray(payload?.data) ? payload.data : [];
      const secondary = rows.map((item: any) => ({
        symbol: String(item?.symbol ?? item?.ticker ?? item?.code ?? "").trim().toUpperCase(),
        name: String(item?.name ?? item?.company_name ?? item?.companyName ?? item?.symbol ?? item?.ticker ?? "").trim(),
        sector: item?.sector ?? item?.sector_name ?? item?.sectorName,
        isETF: Boolean(item?.isETF ?? item?.is_etf),
        isDebt: Boolean(item?.isDebt ?? item?.is_debt),
      })).filter((item: { symbol: string; name: string }) => item.symbol && item.name);
      if (secondary.length) {
        const merged = new Map((psxSymbolsCache?.symbols ?? []).map((item) => [item.symbol, item]));
        for (const item of secondary) if (!merged.has(item.symbol)) merged.set(item.symbol, item);
        const symbols = [...merged.values()].sort((a, b) => a.symbol.localeCompare(b.symbol));
        psxSymbolsCache = { expiresAt: Date.now() + 6 * 60 * 60 * 1000, symbols };
        await redisSetJson("psxl:cache:v1:market:psx:symbols", { symbols }, 6 * 60 * 60, 512 * 1024);
        return symbols;
      }
    }
  } catch {
    // Keep the last verified PSX directory when the secondary provider is down.
  }
  return psxSymbolsCache?.symbols ?? [];
}

async function fetchPsxIntradayHistory(symbol: string) {
  const dnsNodes = await resolve4(PSX_HOST).catch(() => [] as string[]);
  const candidates = [...new Set([
    ...(psxDataNode && psxDataNode.expiresAt > Date.now() ? [psxDataNode.address] : []),
    ...dnsNodes,
    ...PSX_SEED_NODES,
  ])];
  for (const address of candidates) {
    try {
      const response = await requestPsxPathFromNode(address, `/timeseries/int/${encodeURIComponent(symbol)}`);
      if (response.statusCode < 200 || response.statusCode >= 300) continue;
      const payload = JSON.parse(response.body);
      if (!Array.isArray(payload?.data)) continue;
      const points = payload.data
        .filter((row: unknown) => Array.isArray(row) && Number.isFinite(Number(row[0])) && Number.isFinite(Number(row[1])) && Number(row[1]) > 0)
        .map((row: number[]) => ({ time: Number(row[0]) * 1000, price: Number(row[1]) }))
        .sort((a: {time:number}, b: {time:number}) => a.time - b.time);
      if (points.length) {
        psxDataNode = { address, expiresAt: Date.now() + PSX_NODE_CACHE_TTL };
        return points;
      }
    } catch {
      // Try another published PSX node.
    }
  }
  return [];
}

function parsePsxIndicesHtml(html: string): MarketPrice[] {
  const rows: MarketPrice[] = [];
  const decode = (value: string) => value
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();
  const number = (value?: string) => {
    if (!value || !value.trim()) return NaN;
    const parsed = Number(value.replace(/,/g, "").replace(/%/g, "").trim());
    return Number.isFinite(parsed) ? parsed : NaN;
  };
  for (const match of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const fields: Record<string, string> = {};
    for (const cell of match[1]!.matchAll(/<t[dh]\b([^>]*)>([\s\S]*?)<\/t[dh]>/gi)) {
      const name = cell[1]!.match(/data-name=["']([^"']+)["']/i)?.[1]?.toLowerCase();
      if (!name) continue;
      const ordered = cell[1]!.match(/data-order=["']([^"']+)["']/i)?.[1];
      fields[name] = decode(ordered ?? cell[2]!);
    }
    const rawTicker = (fields.index ?? fields.symbol ?? fields.code ?? fields.name ?? "").toUpperCase();
    const ticker = /KSE\s*-?\s*100/.test(rawTicker) ? "KSE100"
      : /KSE\s*-?\s*30/.test(rawTicker) ? "KSE30"
        : /KMI\s*-?\s*30/.test(rawTicker) ? "KMI30"
          : rawTicker.replace(/[^A-Z0-9]/g, "");
    if (!["KSE100", "KSE30", "KMI30"].includes(ticker)) continue;
    const price = [fields.current, fields.value, fields.close, fields.last].map(number).find((v) => Number.isFinite(v) && v > 0);
    if (price == null) continue;
    const ldcp = number(fields.ldcp ?? fields.previousclose ?? fields.previous_close ?? "");
    const computedChange = Number.isFinite(ldcp) && ldcp > 0 ? price - ldcp : NaN;
    const computedPercent = Number.isFinite(computedChange) ? (computedChange / ldcp) * 100 : NaN;
    const reportedChange = number(fields.change);
    const reportedPercent = number(fields.percentchange ?? fields["% change"] ?? fields.percent_change ?? fields.changepercent);
    const mismatch = (Number.isFinite(reportedChange) && Number.isFinite(computedChange)
      && Math.abs(reportedChange - computedChange) > Math.max(0.05, price * 0.01))
      || (Number.isFinite(reportedPercent) && Number.isFinite(computedPercent)
      && Math.abs(reportedPercent - computedPercent) > Math.max(0.5, Math.abs(computedPercent) * 0.15));
    const validMove = Number.isFinite(computedPercent) && Math.abs(computedPercent) <= 100 && !mismatch;
    rows.push({
      ticker, exchange: "PSX", price,
      change: validMove ? computedChange : NaN,
      changePercent: validMove ? computedPercent : NaN,
      qualityStatus: validMove ? "VALID" : Number.isFinite(ldcp) && ldcp > 0 ? "REVIEW_REQUIRED" : "UNVERIFIED",
      currency: "PKR", lastUpdated: new Date().toISOString(),
    });
  }
  return [...new Map(rows.map((row) => [row.ticker, row])).values()];
}
async function fetchPsxIndices(): Promise<MarketPrice[]> {
  const dnsNodes = await resolve4(PSX_HOST).catch(() => [] as string[]);
  const candidates = [...new Set([
    ...(psxDataNode && psxDataNode.expiresAt > Date.now() ? [psxDataNode.address] : []),
    ...dnsNodes,
    ...PSX_SEED_NODES,
  ])];
  for (const address of candidates) {
    try {
      const response = await requestPsxPathFromNode(address, "/indices", "text/html,application/xhtml+xml");
      if (response.statusCode < 200 || response.statusCode >= 300) continue;
      const prices = parsePsxIndicesHtml(response.body);
      if (prices.length) {
        psxDataNode = { address, expiresAt: Date.now() + PSX_NODE_CACHE_TTL };
        return prices;
      }
    } catch {
      // Try another DPS node.
    }
  }
  return [];
}

function parseMarketWatchHtml(html: string): MarketPrice[] {
  // Prefer DPS's JSON snapshot; retain HTML parsing for compatibility with
  // intermediary nodes that return the rendered market-watch table.
  try {
    const payload = JSON.parse(html);
    const sourceRows = Array.isArray(payload) ? payload
      : Array.isArray(payload?.data) ? payload.data
        : Array.isArray(payload?.marketWatch) ? payload.marketWatch
          : Array.isArray(payload?.market_watch) ? payload.market_watch
            : Array.isArray(payload?.stocks) ? payload.stocks
              : Array.isArray(payload?.results) ? payload.results : [];
    const parsed = sourceRows.map((item: any) => {
      const ticker = String(item?.symbol ?? item?.ticker ?? item?.code ?? "").trim().toUpperCase();
      const numeric = (...values: unknown[]) => {
        for (const value of values) {
          if (value == null || String(value).trim() === "") continue;
          const n = Number(String(value).replace(/,/g, "").replace(/%/g, "").trim());
          if (Number.isFinite(n)) return n;
        }
        return NaN;
      };
      const price = numeric(item?.current, item?.price, item?.close, item?.last, item?.ldcp);
      if (!ticker || !/^[A-Z0-9.&_-]{1,20}$/.test(ticker) || !Number.isFinite(price) || price <= 0) return null;
      const change = numeric(item?.change, item?.net_change, item?.netChange);
      const changePercent = numeric(item?.change_percent, item?.changePercent, item?.percent_change, item?.percentChange);
      const volume = numeric(item?.volume, item?.traded_volume, item?.tradedVolume);
      const row: MarketPrice & { volume?: number } = {
        ticker, exchange: "PSX",
        name: String(item?.name ?? item?.company_name ?? item?.companyName ?? "").trim() || undefined,
        sector: String(item?.sector ?? item?.sector_name ?? item?.sectorName ?? "").trim() || undefined,
        price,
        change: Number.isFinite(change) ? change : 0,
        changePercent: Number.isFinite(changePercent) ? changePercent : 0,
        currency: "PKR", lastUpdated: new Date().toISOString(),
      };
      if (Number.isFinite(volume)) row.volume = volume;
      return row;
    }).filter((row: MarketPrice | null): row is MarketPrice => row !== null);
    if (parsed.length) return [...new Map(parsed.map((row: MarketPrice) => [row.ticker, row])).values()];
  } catch {
    // Non-JSON response: continue with the HTML table parser.
  }
  const rows: MarketPrice[] = [];
  const decode = (value: string) => value
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
  const number = (value: string) => {
    const parsed = Number(value.replace(/,/g, "").replace(/%/g, "").trim());
    return Number.isFinite(parsed) ? parsed : NaN;
  };
  for (const rowMatch of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const fields: Record<string, string> = {};
    for (const cell of rowMatch[1]!.matchAll(/<t[dh]\b([^>]*)>([\s\S]*?)<\/t[dh]>/gi)) {
      const name = cell[1]!.match(/data-name=["']([^"']+)["']/i)?.[1]?.toLowerCase();
      if (!name) continue;
      const ordered = cell[1]!.match(/data-order=["']([^"']+)["']/i)?.[1];
      const raw = ordered ?? decode(cell[2]!);
      fields[name] = decode(raw);
    }
    const ticker = (fields.symbol ?? fields.ticker ?? "").toUpperCase().trim();
    if (!ticker || !/^[A-Z0-9.&_-]{1,20}$/.test(ticker)) continue;
    // Empty CURRENT/CLOSE cells are common outside the session. Do not
    // let an empty string parse as zero and block the LDCP fallback.
    const price = [fields.current, fields.close, fields.price, fields.ldcp]
      .map((value) => value == null || value.trim() === "" ? NaN : number(value))
      .find((value) => Number.isFinite(value) && value > 0);
    if (price == null) continue;
    const ldcp = number(fields.ldcp ?? "");
    const rawChange = number(fields.change ?? "");
    const computedChange = Number.isFinite(ldcp) && ldcp > 0 ? price - ldcp : NaN;
    const rawChangePercent = number(fields.percentchange ?? fields.changepercent ?? fields.percent_change ?? "");
    const computedPercent = Number.isFinite(computedChange) ? (computedChange / ldcp) * 100 : NaN;
    const percentMismatch = Number.isFinite(rawChangePercent) && Number.isFinite(computedPercent)
      && Math.abs(rawChangePercent - computedPercent) > Math.max(0.5, Math.abs(computedPercent) * 0.15);
    const rawChangeMismatch = Number.isFinite(rawChange) && Number.isFinite(computedChange)
      && Math.abs(rawChange - computedChange) > Math.max(0.05, price * 0.01);
    const changePercent = Number.isFinite(computedPercent) && Math.abs(computedPercent) <= 100 && !percentMismatch && !rawChangeMismatch
      ? computedPercent : NaN;
    const volume = number(fields.volume ?? "0");
    rows.push({
      ticker, exchange: "PSX", price,
      change: Number.isFinite(changePercent) ? computedChange : NaN,
      changePercent,
      currency: "PKR",
      lastUpdated: new Date().toISOString(),
      qualityStatus: Number.isFinite(changePercent) ? "VALID" : "REVIEW_REQUIRED",
    });
    const item = rows[rows.length - 1] as MarketPrice & { volume?: number };
    if (Number.isFinite(volume)) item.volume = volume;
  }
  return [...new Map(rows.map((row) => [row.ticker, row])).values()];
}

let marketWatchCache: { expiresAt: number; prices: MarketPrice[]; symbols: Array<{ symbol: string; name: string; sector?: string; isETF?: boolean; isDebt?: boolean }> } | null = null;
let psxScreenerCache: { expiresAt: number; prices: MarketPrice[] } | null = null;
function parseMarketWatchJson(payload: any): MarketPrice[] {
  let rows: any[] = [];
  if (Array.isArray(payload)) rows = payload;
  else if (Array.isArray(payload?.data)) rows = payload.data;
  else if (Array.isArray(payload?.market_watch)) rows = payload.market_watch;
  else if (Array.isArray(payload?.marketWatch)) rows = payload.marketWatch;
  else if (Array.isArray(payload?.results)) rows = payload.results;
  else if (Array.isArray(payload?.companies)) rows = payload.companies;
  else if (payload && typeof payload === "object") {
    rows = Object.values(payload).filter((value) => value && typeof value === "object") as any[];
  }

  const number = (...values: unknown[]) => {
    for (const value of values) {
      if (value == null || String(value).trim() === "") continue;
      const parsed = Number(String(value).replace(/,/g, "").replace(/%/g, "").trim());
      if (Number.isFinite(parsed)) return parsed;
    }
    return NaN;
  };
  const rawBatchTimestamp = payload?.meta?.timestamp ?? payload?.timestamp ?? payload?.asOf ?? payload?.as_of;
  const sourceTimestamp = number(rawBatchTimestamp);
  const parsedBatchTime = typeof rawBatchTimestamp === "string" && !Number.isFinite(sourceTimestamp)
    ? new Date(rawBatchTimestamp)
    : Number.isFinite(sourceTimestamp)
      ? new Date(sourceTimestamp < 1e12 ? sourceTimestamp * 1000 : sourceTimestamp)
      : new Date();
  const batchTime = Number.isFinite(parsedBatchTime.getTime()) ? parsedBatchTime.toISOString() : new Date().toISOString();

  const byTicker = new Map<string, MarketPrice>();
  for (const item of rows) {
    const ticker = String(item?.symbol ?? item?.ticker ?? item?.code ?? item?.SYMBOL ?? "").trim().toUpperCase();
    const rawPrice = number(item?.current, item?.price, item?.last, item?.close, item?.current_price);
    const ldcp = number(item?.ldcp, item?.previous_close, item?.previousClose, item?.prev_close);
    const price = Number.isFinite(rawPrice) && rawPrice > 0 ? rawPrice : ldcp;
    if (!ticker || !/^[A-Z0-9.&_-]{1,20}$/.test(ticker) || !Number.isFinite(price) || price <= 0) continue;

    const computedChange = Number.isFinite(ldcp) && ldcp > 0 && Number.isFinite(rawPrice)
      ? rawPrice - ldcp : NaN;
    const rawChange = number(item?.change, item?.net_change, item?.netChange);
    const rawPercent = number(item?.percent_change, item?.change_percent, item?.changePercent, item?.change_per, item?.percentage);
    const computedPercent = Number.isFinite(computedChange) ? (computedChange / ldcp) * 100 : NaN;
    const changeMismatch = Number.isFinite(rawChange) && Number.isFinite(computedChange)
      && Math.abs(rawChange - computedChange) > Math.max(0.05, price * 0.01);
    const percentMismatch = Number.isFinite(rawPercent) && Number.isFinite(computedPercent)
      && Math.abs(rawPercent - computedPercent) > Math.max(0.5, Math.abs(computedPercent) * 0.15);
    // A percentage is usable only when its previous-close denominator is valid
    // and the provider's fields agree. Suspicious observations remain visible
    // as prices but cannot enter scanners, breadth, sector averages or models.
    const validMove = Number.isFinite(computedPercent) && Math.abs(computedPercent) <= 100
      && !changeMismatch && !percentMismatch;
    const change = validMove ? computedChange : NaN;
    const changePercent = validMove ? computedPercent : NaN;
    const volume = number(item?.volume, item?.traded_volume, item?.tradedVolume);
    const rawTime = item?.timestamp ?? item?.updated_at ?? item?.last_updated ?? item?.time;
    const parsedTime = typeof rawTime === "number"
      ? new Date(rawTime < 1e12 ? rawTime * 1000 : rawTime)
      : typeof rawTime === "string" ? new Date(rawTime) : new Date(batchTime);
    const lastUpdated = Number.isFinite(parsedTime.getTime()) ? parsedTime.toISOString() : batchTime;
    const quote: MarketPrice & { volume?: number } = {
      ticker,
      exchange: "PSX",
      name: String(item?.name ?? item?.company ?? item?.company_name ?? "").trim() || undefined,
      sector: String(item?.sector ?? item?.sector_name ?? item?.sectorName ?? "").trim() || undefined,
      price,
      change,
      changePercent,
      currency: "PKR",
      lastUpdated,
      source: "PSX market-watch snapshot; move validated against previous close",
      qualityStatus: validMove ? "VALID" : Number.isFinite(ldcp) && ldcp > 0 ? "REVIEW_REQUIRED" : "UNVERIFIED",
      ...(Number.isFinite(volume) ? { volume } : {}),
    };
    byTicker.set(ticker, quote);
  }
  return [...byTicker.values()];
}

async function fetchPsxDataScreener(): Promise<MarketPrice[]> {
  if (psxScreenerCache && psxScreenerCache.expiresAt > Date.now()) return psxScreenerCache.prices;
  const response = await fetch("https://psxdata-api.fastapicloud.dev/screener", {
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error(`psxdata screener returned HTTP ${response.status}.`);
  const payload = await response.json();
  const rows = Array.isArray(payload?.data) ? payload.data : [];
  const timestamp = typeof payload?.meta?.timestamp === "string"
    ? payload.meta.timestamp
    : new Date().toISOString();
  const prices: MarketPrice[] = [];
  for (const item of rows) {
    const ticker = String(item?.symbol ?? "").trim().toUpperCase();
    const price = Number(item?.price);
    const percent = Number(item?.change_pct);
    if (!ticker || !/^[A-Z0-9.&_-]{1,20}$/.test(ticker) || !Number.isFinite(price) || price <= 0) continue;
    // The screener includes inactive/delisted symbols with their last old move.
    // Prefer only names explicitly marked as having traded this session.
    if (item?.traded_today === false) continue;
    // The screener's change_pct is not independently corroborated by a
    // previous-close field. Keep the price for reference, but never derive a
    // synthetic previous close from the same percentage or expose it as a
    // verified session return.
    prices.push({
      ticker,
      exchange: "PSX",
      price,
      change: NaN,
      changePercent: NaN,
      currency: "PKR",
      lastUpdated: timestamp,
      source: "psxdata screener · delayed · price only; session move unverified",
      qualityStatus: "UNVERIFIED",
      peRatio: Number.isFinite(Number(item?.pe_ratio)) && Number(item.pe_ratio) > 0 ? Number(item.pe_ratio) : undefined,
      dividendYield: Number.isFinite(Number(item?.dividend_yield)) ? Number(item.dividend_yield) : undefined,
      tradedToday: typeof item?.traded_today === "boolean" ? item.traded_today : undefined,
    });
  }
  if (!prices.length) throw new Error("psxdata screener returned no valid traded quotes.");
  psxScreenerCache = { expiresAt: Date.now() + 15 * 60 * 1000, prices };
  return prices;
}

async function fetchPsxMarketWatch(): Promise<MarketPrice[]> {
  if (marketWatchCache && marketWatchCache.expiresAt > Date.now()) return marketWatchCache.prices;

  let lastFailure = "PSX market-watch is unavailable.";
  // Primary source: PSX's unauthenticated JSON market-watch endpoint.
  try {
    const response = await fetch("https://dps.psx.com.pk/market-watch", {
      method: "GET",
      headers: {
        Accept: "application/json, text/plain, */*",
        "X-Requested-With": "XMLHttpRequest",
        "User-Agent": "PSXL/1.0",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    });
    if (!response.ok) {
      lastFailure = `PSX market-watch returned HTTP ${response.status}.`;
    } else {
      const payload = await response.json();
      const prices = parseMarketWatchJson(payload);
      if (prices.length) {
        // Enrich the live board snapshot with positive-P/E and dividend metrics
        // from the independent normalized screener, when available.
        const screenerRows = await fetchPsxDataScreener().catch(() => []);
        const screenerBySymbol = new Map(screenerRows.map((row) => [row.ticker, row]));
        for (const price of prices) {
          const metrics = screenerBySymbol.get(price.ticker);
          if (metrics) {
            price.peRatio = metrics.peRatio;
            price.dividendYield = metrics.dividendYield;
            price.tradedToday = metrics.tradedToday;
          }
        }
        let symbols = await fetchPsxSymbols().catch(() => []);
        const master = new Map(symbols.map((item) => [item.symbol, item]));
        for (const price of prices) {
          const info = master.get(price.ticker);
          if (info) {
            price.name = info.name || price.name;
            price.sector = info.sector || price.sector;
          } else if (price.name) {
            master.set(price.ticker, { symbol: price.ticker, name: price.name, sector: price.sector });
          }
        }
        symbols = [...master.values()].sort((a, b) => a.symbol.localeCompare(b.symbol));
        marketWatchCache = { expiresAt: Date.now() + 20_000, prices, symbols };
        return prices;
      }
      lastFailure = "PSX market-watch returned JSON, but no valid quote rows could be parsed.";
    }
  } catch (error) {
    lastFailure = error instanceof Error ? error.message : "PSX JSON market-watch request failed.";
  }

  // Fallback for temporary JSON endpoint or edge-node failures.
  const dnsNodes = await resolve4(PSX_HOST).catch(() => [] as string[]);
  const candidates = [...new Set([...dnsNodes, ...PSX_SEED_NODES])];
  for (const address of candidates) {
    try {
      const { statusCode, body } = await requestPsxPathFromNode(address, "/market-watch", "application/json");
      if (statusCode < 200 || statusCode >= 300) {
        lastFailure = `PSX fallback market-watch returned HTTP ${statusCode}.`;
        continue;
      }
      const prices = parseMarketWatchHtml(body);
      if (!prices.length) {
        lastFailure = "PSX fallback market-watch contained no parseable quote rows.";
        continue;
      }
      const symbols = await fetchPsxSymbols().catch(() => []);
      const master = new Map(symbols.map((item) => [item.symbol, item]));
      for (const price of prices) {
        const info = master.get(price.ticker);
        if (info) {
          price.name = info.name;
          price.sector = info.sector;
        }
      }
      marketWatchCache = { expiresAt: Date.now() + 20_000, prices, symbols };
      return prices;
    } catch (error) {
      lastFailure = error instanceof Error ? error.message : "PSX fallback market-watch failed.";
    }
  }

  // Independent fallback: psxdata publishes a normalized market screener
  // with prices and session percentage changes in one request. It is delayed,
  // not tick-by-tick; preserve that source label in every returned quote.
  try {
    const prices = await fetchPsxDataScreener();
    const symbols = await fetchPsxSymbols().catch(() => []);
    const master = new Map(symbols.map((item) => [item.symbol, item]));
    for (const price of prices) {
      const info = master.get(price.ticker);
      if (info) {
        price.name = info.name;
        price.sector = info.sector;
      }
    }
    marketWatchCache = { expiresAt: Date.now() + 15 * 60 * 1000, prices, symbols };
    return prices;
  } catch (error) {
    lastFailure = error instanceof Error ? error.message : lastFailure;
  }

  if (marketWatchCache?.prices.length) {
    return marketWatchCache.prices.map((price) => ({ ...price, cached: true }));
  }
  throw new Error(lastFailure);
}

async function fetchPsxPayload(symbol: string): Promise<PsxHistoryPayload> {
  const dnsNodes = await resolve4(PSX_HOST).catch(() => [] as string[]);
  const candidates = [...new Set([
    ...(psxDataNode && psxDataNode.expiresAt > Date.now() ? [psxDataNode.address] : []),
    ...dnsNodes,
    ...PSX_SEED_NODES,
  ])];

  let lastFailure = "No PSX data nodes could be discovered.";
  for (const address of candidates) {
    try {
      const { statusCode, body } = await requestPsxHistoryFromNode(address, symbol);
      if (statusCode === 429) {
        throw new Error("PSX historical data is rate-limiting requests. Retry after a short pause.");
      }
      if (statusCode === 404) {
        // A 404 can mean either a broken DPS node or an unknown ticker. Probe
        // a known, actively listed PSX symbol on the same IP before deciding.
        // If HBL succeeds, this node is healthy and the requested symbol simply
        // has no published history; return an empty series so the route emits
        // a proper 404 instead of misreporting an upstream outage as 503.
        const probe = await requestPsxHistoryFromNode(address, "HBL").catch(() => null);
        let probeIsHealthy = false;
        if (probe && probe.statusCode >= 200 && probe.statusCode < 300) {
          try {
            const probePayload = JSON.parse(probe.body) as PsxHistoryPayload;
            probeIsHealthy = Array.isArray(probePayload.data);
          } catch {
            probeIsHealthy = false;
          }
        }
        if (probeIsHealthy) {
          psxDataNode = { address, expiresAt: Date.now() + PSX_NODE_CACHE_TTL };
          return { data: [] };
        }
        lastFailure = `PSX data node ${address} returned HTTP 404 for the requested symbol and failed the HBL health probe; trying another published node.`;
        if (psxDataNode?.address === address) psxDataNode = null;
        continue;
      }
      if ([403, 502, 503, 504].includes(statusCode)) {
        lastFailure = `PSX data node ${address} returned HTTP ${statusCode}; trying another published node.`;
        if (psxDataNode?.address === address) psxDataNode = null;
        continue;
      }
      if (statusCode < 200 || statusCode >= 300) {
        throw new Error(`PSX history provider returned HTTP ${statusCode}.`);
      }
      let payload: PsxHistoryPayload;
      try {
        payload = JSON.parse(body) as PsxHistoryPayload;
      } catch {
        lastFailure = `PSX data node ${address} returned a non-JSON historical-data response.`;
        continue;
      }
      if (!Array.isArray(payload.data)) {
        lastFailure = `PSX data node ${address} returned an unexpected historical-data payload.`;
        continue;
      }
      psxDataNode = { address, expiresAt: Date.now() + PSX_NODE_CACHE_TTL };
      return payload;
    } catch (error) {
      if (error instanceof Error && error.message.includes("rate-limiting")) throw error;
      lastFailure = error instanceof Error ? error.message : "PSX historical data request failed.";
      if (psxDataNode?.address === address) psxDataNode = null;
    }
  }
  throw new Error(`PSX historical data is temporarily unavailable. ${lastFailure}`);
}

async function fetchPsxHistory(symbol: string, range: string) {
  const key = `PSX:${symbol}:${range}`;
  const cached = historyCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.points;

  let payload: PsxHistoryPayload;
  try {
    payload = await fetchPsxPayload(symbol);
    historySourceCache.set(key, "PSX EOD");
  } catch (primaryError) {
    // Independent daily-history fallback. psxdata normalizes the PSX daily
    // OHLCV feed and caches full symbol history upstream.
    try {
      const days: Record<string, number> = {
        "1d": 7, "5d": 14, "1mo": 31, "3mo": 93,
        "6mo": 186, "1y": 366, "5y": 1830, max: 9130,
      };
      const startDate = range === "max"
        ? "1990-01-01"
        : new Date(Date.now() - (days[range] ?? 31) * 86400000).toISOString().slice(0, 10);
      const endpoint = new URL(`https://psxdata-api.fastapicloud.dev/stocks/${encodeURIComponent(symbol)}/historical`);
      endpoint.searchParams.set("start", startDate);
      endpoint.searchParams.set("end", new Date().toISOString().slice(0, 10));
      const response = await fetch(endpoint, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(12_000),
      });
      if (!response.ok) throw new Error(`psxdata historical endpoint returned HTTP ${response.status}.`);
      const result = await response.json();
      const rows = Array.isArray(result?.data) ? result.data : [];
      const points = rows.map((row: any) => ({
        time: typeof row?.date === "string" ? Date.parse(`${row.date}T12:00:00+05:00`) : NaN,
        price: Number(row?.close),
      })).filter((point: { time: number; price: number }) =>
        Number.isFinite(point.time) && Number.isFinite(point.price) && point.price > 0,
      ).sort((a: { time: number }, b: { time: number }) => a.time - b.time);
      if (!points.length) throw new Error("psxdata returned no valid daily history.");
      historySourceCache.set(key, "psxdata daily history · delayed");
      historyCache.set(key, { expiresAt: Date.now() + HISTORY_CACHE_TTL, points });
      return points;
    } catch {
      // A previously verified series is more useful than an empty chart during
      // a temporary upstream outage. The route marks it explicitly as cached.
      if (cached?.points.length) return cached.points;
      throw primaryError;
    }
  }

  // The PSX feed is end-of-day, so widen short windows across weekends/holidays.
  const days: Record<string, number> = {
    "1d": 7,
    "5d": 14,
    "1mo": 31,
    "3mo": 93,
    "6mo": 186,
    "1y": 366,
    "5y": 366 * 5,
    max: 366 * 25,
  };
  const cutoff = range === "max" ? 0 : Date.now() - (days[range] ?? 31) * 24 * 60 * 60 * 1000;
  const points = payload.data!
    .filter((row): row is [number, number, number, number] =>
      Array.isArray(row) && typeof row[0] === "number" && typeof row[1] === "number" && Number.isFinite(row[1]))
    .map(row => ({ time: row[0] * 1000, price: row[1] }))
    .filter(point => point.time >= cutoff && point.price > 0)
    .sort((a, b) => a.time - b.time);
  // Always provide enough daily observations for the chart to draw, including
  // weekends and market holidays when the latest session is several days old.
  if (points.length < 2) {
    const recent = payload.data!
      .filter((row): row is [number, number, number, number] =>
        Array.isArray(row) && typeof row[0] === "number" && typeof row[1] === "number" && Number.isFinite(row[1]) && row[1] > 0)
      .slice(0, 2)
      .map(row => ({ time: row[0] * 1000, price: row[1] }))
      .sort((a, b) => a.time - b.time);
    if (recent.length > points.length) points.splice(0, points.length, ...recent);
  }

  // Cache only non-empty history; provider failures and unknown symbols remain
  // retryable after the node-selection logic runs again.
  if (points.length) {
    historyCache.set(key, { expiresAt: Date.now() + HISTORY_CACHE_TTL, points });
    if (historyCache.size > 500) {
      const oldest = historyCache.keys().next().value;
      if (oldest) historyCache.delete(oldest);
    }
  }
  if (!points.length && cached?.points.length) return cached.points;
  return points;
}

async function fetchYahooHistory(ticker: string, range: string, interval: string) {
  for (const host of ["query1.finance.yahoo.com", "query2.finance.yahoo.com"]) {
    try {
      const response = await fetch(
        `https://${host}/v8/finance/chart/${encodeURIComponent(ticker)}?interval=${interval}&range=${range}`,
        {
          headers: { "User-Agent": "Mozilla/5.0 (compatible; PSXL/1.0)" },
          signal: AbortSignal.timeout(8000),
        },
      );
      if (!response.ok) continue;
      const data = await response.json();
      const result = data?.chart?.result?.[0];
      if (!result) continue;
      const timestamps = result.timestamp ?? [];
      const closes = result.indicators?.quote?.[0]?.close ?? [];
      const points = timestamps
        .map((time: number, index: number) => ({ time: time * 1000, price: closes[index] }))
        .filter((point: { time: number; price: number | null }) =>
          typeof point.price === "number" && Number.isFinite(point.price),
        );
      if (points.length) {
        return {
          points,
          currency: result.meta?.currency ?? "PKR",
          symbol: result.meta?.symbol ?? ticker,
        };
      }
    } catch {
      // Try the secondary Yahoo edge.
    }
  }
  return null;
}

async function fetchPsxIndexHistory(symbol: string, range: string) {
  // Independent PSX index-history mirror. Its index endpoint returns dated
  // closing values rather than Yahoo's unsupported/incorrect ^KSE mapping.
  const response = await fetch(
    `https://psx-data.boltflare.com/psx/v1/index/${encodeURIComponent(symbol)}?page=1&limit=10000`,
    {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(10000),
    },
  );
  if (!response.ok) return null;

  const payload = await response.json();
  const entries = Array.isArray(payload) ? payload
    : Array.isArray(payload?.entry) ? payload.entry
      : Array.isArray(payload?.data) ? payload.data
        : Array.isArray(payload?.results) ? payload.results
          : Array.isArray(payload?.items) ? payload.items : [];
  const days: Record<string, number> = {
    "1d": 7,
    "5d": 14,
    "1mo": 31,
    "3mo": 93,
    "6mo": 186,
    "1y": 366,
    "5y": 366 * 5,
    max: 366 * 25,
  };
  const cutoff = range === "max" ? 0 : Date.now() - (days[range] ?? 31) * 86400000;
  const points = entries
    .map((entry: any) => {
      const rawDate = entry?.date ?? entry?.timestamp ?? entry?.time ?? entry?.trading_date;
      const rawPrice = entry?.close_value ?? entry?.close ?? entry?.value ?? entry?.index_value ?? entry?.closeValue ?? entry?.index;
      const time = typeof rawDate === "number"
        ? (rawDate < 1e12 ? rawDate * 1000 : rawDate)
        : typeof rawDate === "string"
          ? (/^\d{9,13}$/.test(rawDate) ? (Number(rawDate) < 1e12 ? Number(rawDate) * 1000 : Number(rawDate)) : Date.parse(rawDate.length === 10 ? `${rawDate}T12:00:00Z` : rawDate))
          : NaN;
      const price = typeof rawPrice === "number" ? rawPrice : Number(rawPrice);
      return { time, price };
    })
    .filter((point: { time: number; price: number }) =>
      Number.isFinite(point.time) && Number.isFinite(point.price) &&
      point.time >= cutoff && point.price > 0,
    )
    .sort((a: { time: number }, b: { time: number }) => a.time - b.time);

  const byTime = new Map<number, { time: number; price: number }>();
  for (const point of points) byTime.set(point.time, point);
  const unique = [...byTime.values()].sort((a, b) => a.time - b.time);
  return unique.length ? unique : null;
}

async function fetchPsxStockHistory(symbol: string, range: string) {
  const response = await fetch(
    `https://psx-data.boltflare.com/psx/v2/stock_history/${encodeURIComponent(symbol)}?page=1&limit=10000`,
    {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(10000),
    },
  );
  if (!response.ok) return null;
  const payload = await response.json();
  const entries = Array.isArray(payload?.entry)
    ? payload.entry
    : Array.isArray(payload?.data)
      ? payload.data
      : [];
  const days: Record<string, number> = {
    "1d": 7, "5d": 14, "1mo": 31, "3mo": 93,
    "6mo": 186, "1y": 366, "5y": 1830, max: 9130,
  };
  const cutoff = range === "max" ? 0 : Date.now() - (days[range] ?? 31) * 86400000;
  const points = entries.map((entry: any) => {
    const rawDate = entry?.date ?? entry?.timestamp;
    const rawPrice = entry?.close ?? entry?.close_value ?? entry?.price;
    const time = typeof rawDate === "number"
      ? (rawDate < 1e12 ? rawDate * 1000 : rawDate)
      : typeof rawDate === "string"
        ? Date.parse(rawDate.length === 10 ? `${rawDate}T12:00:00Z` : rawDate)
        : NaN;
    const price = typeof rawPrice === "number" ? rawPrice : Number(rawPrice);
    return { time, price };
  }).filter((point: { time: number; price: number }) =>
    Number.isFinite(point.time) && Number.isFinite(point.price) &&
    point.time >= cutoff && point.price > 0,
  ).sort((a: { time: number }, b: { time: number }) => a.time - b.time);
  return points.length ? points : null;
}

export const Route = createFileRoute("/api/market-data")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const url = new URL(request.url);
          const symbol = (url.searchParams.get("symbol") || "").trim().toUpperCase();
          const exchange = (url.searchParams.get("exchange") || "NYSE").trim().toUpperCase();
          const range = url.searchParams.get("range") || "1mo";
          const interval = url.searchParams.get("interval") || "1d";
          if (!/^(?:\^)?[A-Z0-9][A-Z0-9.&_-]{0,19}$/.test(symbol) || !/^[A-Z0-9 _.-]{2,40}$/.test(exchange) || !["1d", "5d", "1mo", "3mo", "6mo", "1y", "5y", "max"].includes(range) || !["5m", "30m", "1d", "1wk", "1mo"].includes(interval)) return marketJson({ points: [], error: "Invalid ticker, exchange, range, or interval. Ticker must be a symbol, not a company name." }, { status: 400 });
          const validateOnly = url.searchParams.get("validateOnly") === "true";
          if (validateOnly && ["PSX", "KSE", "KARACHI", "KARACHI STOCK EXCHANGE", "PAKISTAN STOCK EXCHANGE"].includes(exchange)) {
            const indices = ["KSE100", "KSE30", "KMI30"];
            const directory = await fetchPsxSymbols().catch(() => []);
            if (directory.length && !indices.includes(symbol) && !directory.some((item) => item.symbol === symbol)) {
              return marketJson({ valid: false, code: "INSTRUMENT_NOT_FOUND", error: `No stock with ticker "${symbol}" exists on the Pakistan Stock Exchange (PSX). Check the ticker and selected market.` }, { status: 404 });
            }
            if (!directory.length && !indices.includes(symbol)) {
              const history = await fetchPsxHistory(symbol, "1mo").catch(() => []);
              if (!history.length) return marketJson({ valid: false, code: "INSTRUMENT_VALIDATION_UNAVAILABLE", error: `PSX could not verify "${symbol}" because its instrument directory is temporarily unavailable. Please retry; the ticker has not been marked invalid.` }, { status: 503 });
            }
            return marketJson({ valid: true, symbol, exchange: "PSX", verifiedBy: directory.length ? "PSX instrument directory" : "verified price history" });
          }
          // PSX has its own EOD time-series feed. Do not route Pakistani
          // symbols through Yahoo's unsupported .KA mapping.
          if (["PSX", "KSE", "KARACHI", "KARACHI STOCK EXCHANGE", "PAKISTAN STOCK EXCHANGE"].includes(exchange)) {
            const directory = await fetchPsxSymbols().catch(() => []);
            const indices = ["KSE100", "KSE30", "KMI30"];
            if (directory.length && !indices.includes(symbol) && !directory.some((item) => item.symbol === symbol)) {
              return marketJson({ points: [], valid: false, code: "INSTRUMENT_NOT_FOUND", error: `No stock with ticker "${symbol}" exists on the Pakistan Stock Exchange (PSX). Check the ticker and selected market.`, provider: "PSX instrument directory", requestedSymbol: symbol }, { status: 404 });
            }
            // Long index windows use the dedicated index-history feed first.
            // The general DPS EOD endpoint can return a shorter series even
            // when five years are requested, leaving the 5Y view incomplete.
            if (["KSE100", "KSE30", "KMI30"].includes(symbol) && ["5y", "max"].includes(range)) {
              try {
                const longHistory = await fetchPsxIndexHistory(symbol, range);
                if (longHistory && longHistory.length > 1) {
                  return marketJson({
                    points: longHistory,
                    meta: {
                      symbol, currency: "PKR",
                      source: "PSX index-history mirror",
                      freshness: "END_OF_DAY",
                      fetchedAt: new Date().toISOString(),
                    },
                  });
                }
              } catch {
                // Continue to the primary PSX history feed if the mirror is unavailable.
              }
            }
            // The 1D chart uses today's actual PSX tick series and refreshes
            // frequently; shorter ranges use the primary daily EOD series.
            if (range === "1d") {
              const intraday = await fetchPsxIntradayHistory(symbol);
              if (intraday.length > 1) {
                return marketJson({ points: intraday, meta: { symbol, currency: "PKR", source: "PSX intraday ticks", fetchedAt: new Date().toISOString(), freshness: "DELAYED" } });
              }
            }
            try {
              const points = await fetchPsxHistory(symbol, range);
              if (points.length) {
                // Overlay the latest published intraday tick onto longer EOD
                // ranges so every market chart reflects the current session.
                const intraday = range === "1d" ? [] : await fetchPsxIntradayHistory(symbol);
                let chartPoints = points;
                if (intraday.length) {
                  const latestTick = intraday[intraday.length - 1]!;
                  const pktDate = (time: number) => new Intl.DateTimeFormat("en-CA", {
                    timeZone: "Asia/Karachi", year: "numeric", month: "2-digit", day: "2-digit",
                  }).format(new Date(time));
                  chartPoints = [...points];
                  const last = chartPoints[chartPoints.length - 1];
                  if (last && pktDate(last.time) === pktDate(latestTick.time)) {
                    chartPoints[chartPoints.length - 1] = latestTick;
                  } else {
                    chartPoints.push(latestTick);
                  }
                }
                const cached = hasExpiredCachedHistory(symbol, range);
                return marketJson({
                  points: chartPoints,
                  meta: {
                    symbol,
                    currency: "PKR",
                    source: cached ? "PSX history (cached)" : intraday.length ? "PSX EOD + intraday ticks" : historySourceCache.get(`PSX:${symbol}:${range}`) ?? "PSX EOD",
                    freshness: cached ? "CACHED" : intraday.length ? "DELAYED" : "END_OF_DAY",
                    fetchedAt: new Date().toISOString(),
                  },
                });
              }
            } catch {
              // Continue to the independent history provider below. Returning
              // here used to make the stock-history fallback unreachable for
              // every non-index symbol whenever the primary PSX node failed.
            }

            if (["KSE100", "KSE30", "KMI30"].includes(symbol)) {
              try {
                const mirrorPoints = await fetchPsxIndexHistory(symbol, range);
                if (mirrorPoints?.length) {
                  return marketJson({
                    points: mirrorPoints,
                    meta: {
                      symbol,
                      currency: "PKR",
                      source: "PSX index-history mirror",
                      fetchedAt: new Date().toISOString(),
                    },
                  });
                }
              } catch {
                // Continue to the optional KSE-100 Yahoo fallback only.
              }
              if (symbol === "KSE100") {
                const fallback = await fetchYahooHistory("^KSE", range, interval);
                if (fallback?.points.length) {
                  return marketJson({
                    points: fallback.points,
                    meta: {
                      symbol,
                      currency: fallback.currency || "PKR",
                      source: "Yahoo Finance fallback",
                      fetchedAt: new Date().toISOString(),
                    },
                  });
                }
              }
            } else {
              // Dedicated secondary PSX stock-history feed; unlike the index
              // endpoint it returns close values for individual listed shares.
              try {
                const mirrorPoints = await fetchPsxStockHistory(symbol, range);
                if (mirrorPoints?.length) {
                  return marketJson({
                    points: mirrorPoints,
                    meta: {
                      symbol,
                      currency: "PKR",
                      source: "PSX stock-history mirror",
                      fetchedAt: new Date().toISOString(),
                    },
                  });
                }
              } catch {
                // Keep the failure explicit rather than drawing fabricated data.
              }
            }

            return marketJson({
              points: [],
              code: "HISTORICAL_DATA_UNAVAILABLE",
              error: `The instrument "${symbol}" is listed on PSX, but verified historical prices are temporarily unavailable. Please retry later.`,
              provider: "Pakistan Stock Exchange",
              requestedSymbol: symbol,
            }, { status: 503 });
          }
          const ticker = exchange === "CRYPTO" ? symbol : normalizeMarketTicker(symbol, exchange);
          if (!ticker) return marketJson({ points: [], error: "This exchange is recognized for ledger and currency tracking, but its quote-provider symbol mapping is not available yet. Choose the exact local exchange or enter a provider-ready symbol such as ABC.L." }, { status: 422 });
          // Yahoo's primary edge intermittently returns 5xx/blocked responses.
          // Retry the secondary edge and degrade to an empty chart instead of
          // failing the whole dashboard with a 502.
          let data: any = null;
          let providerStatus = 0;
          for (const host of ["query1.finance.yahoo.com", "query2.finance.yahoo.com"]) {
            try {
              const response = await fetch(
                `https://${host}/v8/finance/chart/${encodeURIComponent(ticker)}?interval=${interval}&range=${range}`,
                {
                  headers: { "User-Agent": "Mozilla/5.0 (compatible; PSXL/1.0)" },
                  signal: AbortSignal.timeout(8000),
                },
              );
              providerStatus = response.status;
              if (!response.ok) continue;
              data = await response.json();
              if (data.chart?.result?.[0]) break;
            } catch {
              // Try the secondary Yahoo edge.
            }
          }
          const result = data?.chart?.result?.[0];
          const providerError = data?.chart?.error;
          if (validateOnly && result) return marketJson({ valid: true, symbol, exchange, providerSymbol: ticker });
          if (!result) {
            const providerMessage = String(providerError?.description ?? "");
            const notFound = providerStatus === 404 || /not found|no data|delisted|invalid symbol/i.test(providerMessage);
            const message = notFound
              ? `No listed stock or instrument with ticker "${symbol}" was found on ${exchange}. Check the ticker and selected market.`
              : `Market data for "${symbol}" on ${exchange} could not be verified because the quote provider is temporarily unavailable. The ticker has not been marked invalid.`;
            return marketJson({ points: [], valid: false, code: notFound ? "INSTRUMENT_NOT_FOUND" : "MARKET_PROVIDER_UNAVAILABLE", error: message, provider: "Yahoo Finance", providerStatus: providerStatus || undefined, requestedSymbol: symbol, providerSymbol: ticker }, { status: notFound ? 404 : 503 });
          }
          const timestamps = result?.timestamp || [];
          const closes = result?.indicators?.quote?.[0]?.close || [];
          const points = timestamps.map((time: number, i: number) => ({ time: time * 1000, price: closes[i] })).filter((p: { time: number; price: number | null }) => typeof p.price === "number" && Number.isFinite(p.price));
          return marketJson({ points, meta: { symbol: result?.meta?.symbol, currency: result?.meta?.currency, source: "Yahoo Finance", freshness: "HISTORICAL", fetchedAt: new Date().toISOString() } });
        } catch {
          return marketJson({ points: [], error: "Market data is temporarily unavailable. Please retry shortly." });
        }
      },
      POST: async ({ request }) => {
        try {
          const body = (await request.json().catch(() => null)) as {
            tickers?: Array<{ ticker?: string; exchange?: string }>;
            all?: boolean;
          } | null;
          if (!body || (!Array.isArray(body.tickers) && body.all !== true)) {
            return marketJson({ prices: [], error: "Provide a tickers array or set all=true." }, { status: 400 });
          }
          if ((body.tickers?.length ?? 0) > 100) {
            return marketJson({ prices: [], error: "Request up to 100 symbols at a time." }, { status: 400 });
          }
          const tickers = (body.tickers ?? [])
            .filter((item): item is { ticker: string; exchange: string } =>
              typeof item?.ticker === "string" &&
              typeof item?.exchange === "string" &&
              /^(?:\^)?[A-Z0-9][A-Z0-9.&_=-]{0,19}$/i.test(item.ticker.trim()) &&
              /^[A-Z0-9 _.-]{2,40}$/i.test(item.exchange.trim()),
            )
            .map((item) => {
              const rawExchange = item.exchange.trim().toUpperCase();
              const exchange = ["PSX", "KSE", "KARACHI", "KARACHI STOCK EXCHANGE", "PAKISTAN STOCK EXCHANGE"].includes(rawExchange)
                ? "PSX"
                : rawExchange;
              return { ticker: item.ticker.trim().toUpperCase(), exchange };
            });
          if (body.all !== true && tickers.length !== (body.tickers?.length ?? 0)) {
            return marketJson({ prices: [], error: "One or more symbols or exchange codes are invalid." }, { status: 400 });
          }
          const hasPsx = body.all === true || tickers.some(({ exchange }) => ["PSX", "KSE", "KARACHI", "KARACHI STOCK EXCHANGE"].includes(exchange));
          if (body.all === true) {
            // The symbol master is independent of the trading-session quote
            // table, so still return every listed instrument when the board is
            // unavailable (weekends, holidays, or upstream outages).
            const symbols = await fetchPsxSymbols();
            let prices: MarketPrice[] = [];
            let quoteError: string | undefined;
            try {
              prices = await fetchPsxMarketWatch();
            } catch (error) {
              quoteError = error instanceof Error ? error.message : "PSX market-watch is unavailable.";
            }
            const master = new Map(symbols.map((item) => [item.symbol, item]));
            for (const price of prices) {
              const info = master.get(price.ticker);
              if (info) {
                price.name = info.name;
                price.sector = info.sector;
              }
            }
            const verifiedPrices = prices.map((row) => ({
              ...row,
              freshness: row.freshness ?? (Date.now() - Date.parse(row.lastUpdated) > 4 * 24 * 60 * 60 * 1000 ? "STALE" as const : "END_OF_DAY" as const),
            }));
            return marketJson({
              prices: verifiedPrices,
              symbols,
              requested: symbols.length,
              returned: prices.length,
              quoteError,
              source: "PSX market watch + instrument master",
              fetchedAt: new Date().toISOString(),
            });
          }
          let prices: MarketPrice[] = [];
          let quoteError: string | undefined;
          if (hasPsx) {
            try {
              prices = await fetchPsxMarketWatch();
            } catch (error) {
              quoteError = error instanceof Error ? error.message : "PSX market-watch is unavailable.";
            }
          } else {
            prices = await fetchYahooPrices(tickers);
          }
          const filtered = body.all === true || !hasPsx
            ? [...prices]
            : prices.filter((price) => tickers.some((item) =>
                ["PSX", "KSE", "KARACHI", "KARACHI STOCK EXCHANGE", "PAKISTAN STOCK EXCHANGE"].includes(item.exchange) &&
                item.ticker === price.ticker,
              ));
          // PSX market-watch lists equities, not index levels. Resolve requested
          // index cards separately from their dated index-history series.
          if (hasPsx && body.all !== true) {
            // When an instrument is absent from today's market-watch table
            // (suspended, inactive, or a non-session day), recover its last
            // published EOD close instead of returning a misleading empty quote.
            if (tickers.length <= 10) {
              for (const item of tickers.filter((entry) =>
                !filtered.some((row) => row.ticker === entry.ticker) &&
                !["KSE100", "KSE30", "KMI30"].includes(entry.ticker),
              )) {
                try {
                  const points = await fetchPsxHistory(item.ticker, "1mo");
                  if (points.length) {
                    const latest = points[points.length - 1]!;
                    const previous = points.length > 1 ? points[points.length - 2]!.price : latest.price;
                    const change = latest.price - previous;
                    filtered.push({
                      ticker: item.ticker,
                      exchange: item.exchange,
                      price: latest.price,
                      change,
                      changePercent: previous > 0 ? (change / previous) * 100 : 0,
                      currency: "PKR",
                      lastUpdated: new Date(latest.time).toISOString(),
                    });
                  }
                } catch {
                  // A symbol with no published EOD history remains unavailable.
                }
              }
            }
            const indexTickers = tickers.filter((entry) => ["KSE100", "KSE30", "KMI30"].includes(entry.ticker));
            if (indexTickers.length) {
              const indexRows = await fetchPsxIndices();
              for (const item of indexTickers) {
                const current = indexRows.find((row) => row.ticker === item.ticker);
                if (current) {
                  filtered.push({ ...current, exchange: item.exchange });
                  continue;
                }
                try {
                  const officialPoints = await fetchPsxHistory(item.ticker, "1mo").catch(() => []);
                  const points = officialPoints.length ? officialPoints : (await fetchPsxIndexHistory(item.ticker, "1mo")) ?? [];
                  if (!points.length) continue;
                  const latest = points[points.length - 1]!;
                  const previous = points.length > 1 ? points[points.length - 2]!.price : latest.price;
                  const change = latest.price - previous;
                  filtered.push({
                    ticker: item.ticker,
                    exchange: item.exchange,
                    price: latest.price,
                    change,
                    changePercent: previous ? (change / previous) * 100 : 0,
                    currency: "PKR",
                    lastUpdated: new Date(latest.time).toISOString(),
                  });
                } catch {
                  // Preserve valid equity quotes even if the index mirror is down.
                }
              }
            }
          }
          const verifiedPrices = filtered.map((row) => ({
            ...row,
            freshness: row.freshness ?? (Date.now() - Date.parse(row.lastUpdated) > 4 * 24 * 60 * 60 * 1000 ? "STALE" as const : hasPsx ? "END_OF_DAY" as const : "DELAYED" as const),
          }));
          return marketJson({
            prices: verifiedPrices,
            symbols: body.all === true && hasPsx ? (marketWatchCache?.symbols ?? []) : undefined,
            requested: body.all === true ? filtered.length : tickers.length,
            returned: filtered.length,
            source: hasPsx ? "PSX market watch (delayed)" : "Yahoo Finance",
            quoteError,
          });
        } catch (error) {
          return marketJson({
            prices: [],
            error: error instanceof Error ? error.message : "Market quote request failed.",
          }, { status: 503 });
        }
      },
    },
  },
});

interface TickerQuote {
  symbol: string;
  regularMarketPrice: number;
  regularMarketChange: number;
  regularMarketChangePercent: number;
  currency: string;
  marketState: "REGULAR" | "CLOSED" | "PRE" | "POST";
  lastUpdated: string;
  freshness: "DELAYED" | "END_OF_DAY" | "STALE";
}

interface MarketPrice {
  ticker: string;
  exchange: string;
  name?: string;
  sector?: string;
  price: number;
  change: number;
  changePercent: number;
  currency: string;
  lastUpdated: string;
  cached?: boolean;
  volume?: number;
  freshness?: "DELAYED" | "END_OF_DAY" | "STALE";
  qualityStatus?: "VALID" | "REVIEW_REQUIRED" | "UNVERIFIED";
}

// ─── Fetch single ticker price from Yahoo Finance (server-side) ─────────────

async function fetchYahooPrice(ticker: string): Promise<TickerQuote | null> {
  try {
    let data: any = null;
    for (const host of ["query1.finance.yahoo.com", "query2.finance.yahoo.com"]) {
      try {
        const response = await fetch(`https://${host}/v8/finance/chart/${encodeURIComponent(ticker)}?interval=1d&range=1d`, {
          headers: { "User-Agent": "Mozilla/5.0 (compatible; PSXL/1.0)" },
          signal: AbortSignal.timeout(8000),
        });
        if (!response.ok) continue;
        data = await response.json();
        if (data.chart?.result?.[0]) break;
      } catch {
        // Continue to the secondary Yahoo edge.
      }
    }
    if (!data) return null;
    const result = data.chart?.result?.[0];
    const meta = result?.meta;
    const quote = result?.indicators?.quote?.[0];

    if (!meta || !quote) return null;

    // Yahoo's chart close can be the previous completed candle while the
    // metadata contains the current session quote. Prefer the actual quote.
    const latestClose = [...(quote.close ?? [])].reverse().find((value: unknown) => typeof value === "number" && Number.isFinite(value));
    const latestPrice = typeof meta.regularMarketPrice === "number" && Number.isFinite(meta.regularMarketPrice)
      ? meta.regularMarketPrice
      : latestClose;
    const prevClose = meta.chartPreviousClose ?? meta.previousClose ?? quote.open?.[0];

    if (typeof latestPrice !== "number" || !Number.isFinite(latestPrice) || latestPrice <= 0 || prevClose === undefined) return null;

    const change = latestPrice - prevClose;
    const changePercent = prevClose !== 0 ? (change / prevClose) * 100 : 0;

    const timestampSeconds = typeof meta.regularMarketTime === "number"
      ? meta.regularMarketTime
      : [...(result.timestamp ?? [])].reverse().find((value: unknown) => typeof value === "number" && Number.isFinite(value));
    if (typeof timestampSeconds !== "number") return null;
    const lastUpdated = new Date(timestampSeconds * 1000).toISOString();
    const ageMs = Math.max(0, Date.now() - timestampSeconds * 1000);
    const freshness = ageMs > 4 * 24 * 60 * 60 * 1000 ? "STALE" : ageMs <= 30 * 60 * 1000 ? "DELAYED" : "END_OF_DAY";

    return {
      symbol: meta.symbol,
      regularMarketPrice: latestPrice,
      regularMarketChange: change,
      regularMarketChangePercent: changePercent,
      currency: meta.currency || "USD",
      marketState: meta.marketState || "CLOSED",
      lastUpdated,
      freshness,
    };
  } catch (error) {
    return null;
  }
}

// ─── Fetch multiple ticker prices (batched) ─────────────────────────────────

async function fetchYahooPrices(
  tickers: Array<{ ticker: string; exchange: string }>,
): Promise<MarketPrice[]> {
  const prices: MarketPrice[] = [];

  // Bound concurrency: parallelize across symbols without flooding the quote provider.
  const unique = [...new Map(tickers.map((item) => [`${item.exchange}:${item.ticker}`, item])).values()];
  const batchSize = 6;
  for (let i = 0; i < unique.length; i += batchSize) {
    const batch = unique.slice(i, i + batchSize);
    const results = await Promise.all(batch.map(async ({ ticker, exchange }) => {
      // PSX publishes end-of-day candles through its own data service. Do not
      // route Pakistani listings through Yahoo's unsupported .KA mapping.
      if (["PSX", "KSE", "KARACHI", "KARACHI STOCK EXCHANGE"].includes(exchange)) {
        // PSX index symbols are not ordinary equity tickers. Their official
        // EOD endpoint may omit them, so use the dedicated index-history feed
        // for both index cards and the ticker ribbon.
        const isIndex = ["KSE100", "KSE30", "KMI30"].includes(ticker);
        let points: Array<{ time: number; price: number }> = [];
        try {
          points = await fetchPsxHistory(ticker, "1mo");
        } catch {
          // Index mirror fallback is handled below; equities remain unavailable.
        }
        if (!points.length && isIndex) {
          try {
            points = (await fetchPsxIndexHistory(ticker, "1mo")) ?? [];
          } catch {
            points = [];
          }
        }
        if (!points.length) return null;
        const latest = points[points.length - 1]!;
        const previous = points.length > 1 ? points[points.length - 2]!.price : latest.price;
        const change = latest.price - previous;
        return {
          ticker, exchange, price: latest.price, change,
          changePercent: previous ? (change / previous) * 100 : 0,
          currency: "PKR", lastUpdated: new Date(latest.time).toISOString(), freshness: Date.now() - latest.time > 4 * 24 * 60 * 60 * 1000 ? "STALE" : "END_OF_DAY",
        } satisfies MarketPrice;
      }
      const providerSymbol = normalizeMarketTicker(ticker, exchange);
      if (!providerSymbol) return null;
      const quote = await fetchYahooPrice(providerSymbol);
      if (!quote) return null;
      return {
        ticker,
        exchange,
        price: quote.regularMarketPrice,
        change: quote.regularMarketChange,
        changePercent: quote.regularMarketChangePercent,
        currency: quote.currency || "USD",
        lastUpdated: quote.lastUpdated,
        freshness: quote.freshness,
      } satisfies MarketPrice;
    }));
    prices.push(...results.filter((item): item is MarketPrice => item !== null));
  }
  return prices;
}
