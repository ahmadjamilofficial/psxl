import { dailyReturns, maxDrawdown, rollingVolatility, sma } from "./indicators";
import type { PricePoint } from "./types";

export type MarketRegime =
  | "trending_up"
  | "trending_down"
  | "sideways"
  | "high_volatility"
  | "low_volatility"
  | "transitioning";

export interface RegimeResult {
  regime: MarketRegime;
  confidence: number;
  observations: string[];
  asOf: string;
  lookbackBars: number;
}

export function classifyRegime(points: PricePoint[]): RegimeResult | null {
  if (points.length < 30) return null;
  const closes = points.map((p) => p.price);
  const returns = dailyReturns(closes);
  const volSeries = rollingVolatility(returns, 20);
  const latestVol = [...volSeries].reverse().find((v) => v != null) ?? null;
  const sma20 = sma(closes, 20);
  const sma50 = sma(closes, Math.min(50, closes.length));
  const last = closes[closes.length - 1]!;
  const s20 = sma20[sma20.length - 1];
  const s50 = sma50[sma50.length - 1];
  const ret20 =
    closes.length > 20 ? (last - closes[closes.length - 21]!) / closes[closes.length - 21]! : 0;
  const { maxDd } = maxDrawdown(closes.slice(-60));

  const observations: string[] = [];
  let regime: MarketRegime = "sideways";
  let confidence = 0.45;

  if (latestVol != null) {
    observations.push(`20-day annualised volatility ≈ ${(latestVol * 100).toFixed(1)}%.`);
    if (latestVol > 0.35) {
      regime = "high_volatility";
      confidence = 0.62;
    } else if (latestVol < 0.14) {
      regime = "low_volatility";
      confidence = 0.58;
    }
  }

  if (s20 != null && s50 != null) {
    observations.push(
      `Price ${last >= s20 ? "above" : "below"} 20-day SMA and ${last >= s50 ? "above" : "below"} longer SMA.`,
    );
    if (ret20 > 0.04 && last > s20 && s20 > (s50 ?? s20)) {
      regime = latestVol != null && latestVol > 0.32 ? "high_volatility" : "trending_up";
      confidence = 0.66;
    } else if (ret20 < -0.04 && last < s20 && s20 < (s50 ?? s20)) {
      regime = latestVol != null && latestVol > 0.32 ? "high_volatility" : "trending_down";
      confidence = 0.66;
    } else if (Math.abs(ret20) < 0.015 && (latestVol == null || latestVol < 0.22)) {
      regime = "sideways";
      confidence = 0.55;
    } else if (Math.sign(ret20) !== Math.sign(last - (s50 ?? last))) {
      regime = "transitioning";
      confidence = 0.5;
    }
  }

  observations.push(`60-bar max drawdown ≈ ${(maxDd * 100).toFixed(1)}%.`);
  observations.push("Classification is heuristic from available EOD closes — not a certainty.");

  return {
    regime,
    confidence,
    observations,
    asOf: new Date(points[points.length - 1]!.time).toISOString(),
    lookbackBars: points.length,
  };
}

export function pearson(a: number[], b: number[]): number | null {
  const n = Math.min(a.length, b.length);
  if (n < 5) return null;
  const ax = a.slice(-n);
  const bx = b.slice(-n);
  const meanA = ax.reduce((s, v) => s + v, 0) / n;
  const meanB = bx.reduce((s, v) => s + v, 0) / n;
  let num = 0;
  let denA = 0;
  let denB = 0;
  for (let i = 0; i < n; i++) {
    const da = ax[i]! - meanA;
    const db = bx[i]! - meanB;
    num += da * db;
    denA += da * da;
    denB += db * db;
  }
  const den = Math.sqrt(denA * denB);
  return den === 0 ? null : num / den;
}

export function correlationMatrix(
  series: Record<string, number[]>,
): { labels: string[]; matrix: Array<Array<number | null>> } {
  const labels = Object.keys(series);
  const matrix = labels.map((a) =>
    labels.map((b) => pearson(series[a] ?? [], series[b] ?? [])),
  );
  return { labels, matrix };
}

export function simpleMomentumBacktest(
  closes: number[],
  lookback = 20,
  hold = 5,
): {
  trades: number;
  winRate: number;
  totalReturn: number;
  sharpe: number | null;
  note: string;
} {
  if (closes.length < lookback + hold + 5) {
    return {
      trades: 0,
      winRate: 0,
      totalReturn: 0,
      sharpe: null,
      note: "Insufficient history for out-of-sample momentum simulation.",
    };
  }
  const rets: number[] = [];
  let trades = 0;
  let wins = 0;
  for (let i = lookback; i + hold < closes.length; i += hold) {
    const mom = (closes[i]! - closes[i - lookback]!) / closes[i - lookback]!;
    if (mom <= 0) continue;
    const r = (closes[i + hold]! - closes[i]!) / closes[i]!;
    rets.push(r);
    trades++;
    if (r > 0) wins++;
  }
  const totalReturn = rets.reduce((a, b) => a + b, 0);
  const mean = rets.length ? totalReturn / rets.length : 0;
  const sd =
    rets.length > 1
      ? Math.sqrt(rets.reduce((a, b) => a + (b - mean) ** 2, 0) / (rets.length - 1))
      : 0;
  return {
    trades,
    winRate: trades ? wins / trades : 0,
    totalReturn,
    sharpe: sd === 0 ? null : (mean / sd) * Math.sqrt(252 / hold),
    note: "Long-only momentum toy study on EOD closes; ignores costs, borrow, and survivorship.",
  };
}

export function forecastNaive(
  closes: number[],
  horizon = 5,
): {
  central: number;
  low: number;
  high: number;
  method: string;
  historicalMae: number | null;
} | null {
  if (closes.length < 40) return null;
  const returns = closes.slice(1).map((close, index) => {
    const previous = closes[index]!;
    return previous > 0 && close > 0 ? Math.log(close / previous) : 0;
  });
  const window = returns.slice(-20);
  const mu = window.reduce((a, b) => a + b, 0) / window.length;
  const sd = Math.sqrt(window.reduce((a, b) => a + (b - mu) ** 2, 0) / window.length);
  const last = closes[closes.length - 1]!;
  const central = last * Math.exp(mu * horizon);
  const band = 1.96 * sd * Math.sqrt(horizon);
  const low = central * Math.exp(-band);
  const high = central * Math.exp(band);
  // Walk-forward MAE on last 30 one-step forecasts
  let absErr = 0;
  let n = 0;
  for (let i = closes.length - 30; i < closes.length - 1; i++) {
    if (i < 21) continue;
    const localMu =
      dailyReturns(closes.slice(0, i + 1))
        .slice(-20)
        .reduce((a, b) => a + b, 0) / 20;
    const pred = closes[i]! * (1 + localMu);
    absErr += Math.abs(pred - closes[i + 1]!);
    n++;
  }
  return {
    central,
    low,
    high,
    method: `Log-return drift + volatility scenarios (${horizon} sessions)`,
    historicalMae: n ? absErr / n : null,
  };
}

export function regimeLabel(regime: MarketRegime): string {
  switch (regime) {
    case "trending_up":
      return "Trending upward";
    case "trending_down":
      return "Trending downward";
    case "sideways":
      return "Sideways";
    case "high_volatility":
      return "High volatility";
    case "low_volatility":
      return "Low volatility";
    case "transitioning":
      return "Transitioning";
  }
}
