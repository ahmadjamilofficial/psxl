/** Normalized market-data schemas for PSXL quantitative environments. */

export type DataFreshness =
  | "LIVE"
  | "DELAYED"
  | "END_OF_DAY"
  | "HISTORICAL"
  | "CACHED"
  | "MODEL_GENERATED"
  | "STALE"
  | "UNAVAILABLE";

export type ChartRange = "1d" | "5d" | "1mo" | "3mo" | "6mo" | "1y" | "5y" | "max";
export type ChartInterval = "5m" | "30m" | "1d" | "1wk" | "1mo";

export interface MarketMeta {
  source: string;
  fetchedAt: string;
  freshness: DataFreshness;
  delayMinutes?: number;
  providerSymbol?: string;
  currency?: string;
  error?: string;
}

export interface Quote {
  symbol: string;
  exchange: string;
  name?: string;
  sector?: string;
  price: number;
  change: number;
  changePercent: number;
  previousClose?: number;
  peRatio?: number;
  dividendYield?: number;
  tradedToday?: boolean;
  sessionHigh?: number;
  sessionLow?: number;
  volume?: number;
  currency: string;
  marketState: "REGULAR" | "CLOSED" | "PRE" | "POST" | "UNKNOWN";
  lastUpdated: string;
  meta: MarketMeta;
  qualityStatus?: "VALID" | "REVIEW_REQUIRED" | "UNVERIFIED";
}

export interface OhlcvBar {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

export interface PricePoint {
  time: number;
  price: number;
}

export interface HistoricalSeries {
  symbol: string;
  exchange: string;
  range: ChartRange;
  interval: ChartInterval;
  points: PricePoint[];
  bars?: OhlcvBar[];
  meta: MarketMeta;
}

export interface IndexSnapshot extends Quote {
  indexId: string;
  label: string;
}

export interface SectorPerformance {
  sector: string;
  returnPercent: number;
  advancing: number;
  declining: number;
  unchanged: number;
  volume?: number;
  constituents: number;
}

export interface MarketBreadth {
  advancing: number;
  declining: number;
  unchanged: number;
  advanceDeclineRatio: number;
  participation: number;
  asOf: string;
  meta: MarketMeta;
}

export interface MarketStatus {
  exchange: string;
  session: "OPEN" | "CLOSED" | "PRE_OPEN" | "POST" | "UNKNOWN";
  localTimeZone: string;
  asOf: string;
  note: string;
}

export interface CompanyProfile {
  symbol: string;
  name: string;
  sector: string;
  industry?: string;
  exchange: "PSX";
  currency: "PKR";
  /** Only include when publicly documented; never invent coordinates. */
  headquartersCity?: string;
  headquartersRegion?: string;
  latitude?: number;
  longitude?: number;
  locationVerified: boolean;
  locationNote?: string;
  marketCapHint?: "mega" | "large" | "mid" | "small";
}
