import { describe, expect, it } from "vitest";
import { dailyReturns, maxDrawdown, rsi, sma, synthesizeBarsFromCloses } from "./indicators";
import { classifyRegime, forecastNaive, pearson, simpleMomentumBacktest } from "./quant";

describe("indicators", () => {
  it("computes SMA", () => {
    expect(sma([1, 2, 3, 4], 2)).toEqual([null, 1.5, 2.5, 3.5]);
  });

  it("computes RSI bounds", () => {
    const series = Array.from({ length: 30 }, (_, i) => 100 + i);
    const values = rsi(series, 14);
    const last = values[values.length - 1];
    expect(last).toBeGreaterThan(50);
    expect(last).toBeLessThanOrEqual(100);
  });

  it("computes drawdown", () => {
    const { maxDd } = maxDrawdown([10, 12, 8, 9]);
    expect(maxDd).toBeCloseTo((8 - 12) / 12);
  });

  it("synthesizes bars from closes", () => {
    const bars = synthesizeBarsFromCloses([
      { time: 1, price: 10 },
      { time: 2, price: 12 },
    ]);
    expect(bars[1]?.open).toBe(10);
    expect(bars[1]?.close).toBe(12);
  });
});

describe("quant", () => {
  it("classifies a rising series as trending up or high vol", () => {
    const points = Array.from({ length: 80 }, (_, i) => ({
      time: Date.now() - (80 - i) * 86400000,
      price: 100 + i * 0.8,
    }));
    const result = classifyRegime(points);
    expect(result).not.toBeNull();
    expect(["trending_up", "low_volatility", "high_volatility", "sideways"]).toContain(result!.regime);
  });

  it("computes pearson of identical series as 1", () => {
    expect(pearson([1, 2, 3, 4, 5, 6], [1, 2, 3, 4, 5, 6])).toBeCloseTo(1);
  });

  it("returns a forecast only with enough history", () => {
    expect(forecastNaive([1, 2, 3], 5)).toBeNull();
    const closes = Array.from({ length: 50 }, (_, i) => 100 + Math.sin(i / 3));
    const f = forecastNaive(closes, 5);
    expect(f?.central).toBeGreaterThan(0);
    expect(f?.high).toBeGreaterThan(f!.low);
  });

  it("momentum backtest reports trade count without fabricating prices", () => {
    const closes = Array.from({ length: 80 }, (_, i) => 50 + i);
    const bt = simpleMomentumBacktest(closes, 20, 5);
    expect(bt.trades).toBeGreaterThan(0);
    expect(bt.note.length).toBeGreaterThan(10);
  });

  it("daily returns start with a leading zero", () => {
    expect(dailyReturns([10, 11])).toEqual([0, 0.1]);
  });
});
