import type { OhlcvBar, PricePoint } from "./types";

export function closesFromPoints(points: PricePoint[]): number[] {
  return points.map((p) => p.price);
}

export function sma(values: number[], period: number): Array<number | null> {
  const out: Array<number | null> = [];
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i]!;
    if (i >= period) sum -= values[i - period]!;
    out.push(i >= period - 1 ? sum / period : null);
  }
  return out;
}

export function ema(values: number[], period: number): Array<number | null> {
  const out: Array<number | null> = [];
  const k = 2 / (period + 1);
  let prev: number | null = null;
  for (let i = 0; i < values.length; i++) {
    const v = values[i]!;
    if (i < period - 1) {
      out.push(null);
      continue;
    }
    if (prev == null) {
      const seed = values.slice(0, period).reduce((a, b) => a + b, 0) / period;
      prev = seed;
      out.push(seed);
      continue;
    }
    prev = v * k + prev * (1 - k);
    out.push(prev);
  }
  return out;
}

export function rsi(values: number[], period = 14): Array<number | null> {
  const out: Array<number | null> = Array(values.length).fill(null);
  if (values.length <= period) return out;
  let avgGain = 0;
  let avgLoss = 0;
  for (let i = 1; i <= period; i++) {
    const diff = values[i]! - values[i - 1]!;
    if (diff >= 0) avgGain += diff;
    else avgLoss -= diff;
  }
  avgGain /= period;
  avgLoss /= period;
  out[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  for (let i = period + 1; i < values.length; i++) {
    const diff = values[i]! - values[i - 1]!;
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }
  return out;
}

export function macd(
  values: number[],
  fast = 12,
  slow = 26,
  signal = 9,
): { macd: Array<number | null>; signal: Array<number | null>; histogram: Array<number | null> } {
  const fastE = ema(values, fast);
  const slowE = ema(values, slow);
  const macdLine = values.map((_, i) =>
    fastE[i] != null && slowE[i] != null ? fastE[i]! - slowE[i]! : null,
  );
  const macdValues = macdLine.map((v) => v ?? 0);
  const signalRaw = ema(
    macdLine.map((v, i) => (v == null ? NaN : v)).filter((v) => Number.isFinite(v)) as number[],
    signal,
  );
  // Align signal onto full series length by recomputing on sparse series.
  const signalLine: Array<number | null> = Array(values.length).fill(null);
  let signalIdx = 0;
  for (let i = 0; i < macdLine.length; i++) {
    if (macdLine[i] == null) continue;
    // Rebuild properly below.
    signalIdx++;
  }
  void signalIdx;
  void macdValues;
  void signalRaw;

  const alignedSignal = ema(
    macdLine.map((v) => (v == null ? 0 : v)),
    signal,
  );
  for (let i = 0; i < values.length; i++) {
    signalLine[i] = macdLine[i] == null ? null : alignedSignal[i];
  }
  const histogram = values.map((_, i) =>
    macdLine[i] != null && signalLine[i] != null ? macdLine[i]! - signalLine[i]! : null,
  );
  return { macd: macdLine, signal: signalLine, histogram };
}

export function bollinger(
  values: number[],
  period = 20,
  mult = 2,
): { mid: Array<number | null>; upper: Array<number | null>; lower: Array<number | null> } {
  const mid = sma(values, period);
  const upper: Array<number | null> = [];
  const lower: Array<number | null> = [];
  for (let i = 0; i < values.length; i++) {
    if (mid[i] == null || i < period - 1) {
      upper.push(null);
      lower.push(null);
      continue;
    }
    const window = values.slice(i - period + 1, i + 1);
    const mean = mid[i]!;
    const variance = window.reduce((acc, v) => acc + (v - mean) ** 2, 0) / period;
    const sd = Math.sqrt(variance);
    upper.push(mean + mult * sd);
    lower.push(mean - mult * sd);
  }
  return { mid, upper, lower };
}

export function atr(bars: OhlcvBar[], period = 14): Array<number | null> {
  const out: Array<number | null> = Array(bars.length).fill(null);
  if (bars.length === 0) return out;
  const trs: number[] = [];
  for (let i = 0; i < bars.length; i++) {
    const b = bars[i]!;
    if (i === 0) {
      trs.push(b.high - b.low);
      continue;
    }
    const prevClose = bars[i - 1]!.close;
    trs.push(Math.max(b.high - b.low, Math.abs(b.high - prevClose), Math.abs(b.low - prevClose)));
  }
  let sum = 0;
  for (let i = 0; i < trs.length; i++) {
    sum += trs[i]!;
    if (i >= period) sum -= trs[i - period]!;
    if (i >= period - 1) out[i] = sum / period;
  }
  return out;
}

export function rollingVolatility(returns: number[], window = 20): Array<number | null> {
  const out: Array<number | null> = Array(returns.length).fill(null);
  for (let i = window - 1; i < returns.length; i++) {
    const slice = returns.slice(i - window + 1, i + 1);
    const mean = slice.reduce((a, b) => a + b, 0) / slice.length;
    const variance = slice.reduce((a, b) => a + (b - mean) ** 2, 0) / slice.length;
    out[i] = Math.sqrt(variance) * Math.sqrt(252);
  }
  return out;
}

export function dailyReturns(closes: number[]): number[] {
  const out: number[] = [0];
  for (let i = 1; i < closes.length; i++) {
    const prev = closes[i - 1]!;
    out.push(prev === 0 ? 0 : (closes[i]! - prev) / prev);
  }
  return out;
}

export function maxDrawdown(closes: number[]): { drawdowns: number[]; maxDd: number } {
  const drawdowns: number[] = [];
  let peak = closes[0] ?? 0;
  let maxDd = 0;
  for (const c of closes) {
    if (c > peak) peak = c;
    const dd = peak === 0 ? 0 : (c - peak) / peak;
    drawdowns.push(dd);
    if (dd < maxDd) maxDd = dd;
  }
  return { drawdowns, maxDd };
}

/** Approximate OHLC from close-only EOD series when open/high/low are unavailable. */
export function synthesizeBarsFromCloses(points: PricePoint[]): OhlcvBar[] {
  return points.map((p, i) => {
    const prev = i > 0 ? points[i - 1]!.price : p.price;
    const open = prev;
    const close = p.price;
    const high = Math.max(open, close);
    const low = Math.min(open, close);
    return { time: p.time, open, high, low, close };
  });
}
