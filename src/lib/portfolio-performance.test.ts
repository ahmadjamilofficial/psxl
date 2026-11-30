import { describe, expect, it } from "vitest";
import { applyShareSplits, calculateTimeWeightedReturn, calculateXirr, normalizeBenchmarkSeries } from "./portfolio-performance";

describe("portfolio performance", () => {
  it("calculates a one-year XIRR", () => {
    expect(calculateXirr([{ date: "2024-01-01", amount: -100 }, { date: "2025-01-01", amount: 110 }])).toBeCloseTo(0.1, 3);
  });
  it("returns null for XIRR without both cash-flow signs", () => {
    expect(calculateXirr([{ date: "2024-01-01", amount: -100 }, { date: "2025-01-01", amount: -110 }])).toBeNull();
  });
  it("links daily TWR periods after external deposits", () => {
    // 100 -> 110 with 10 deposited: 0% first-period return; 110 -> 121: +10%.
    expect(calculateTimeWeightedReturn([
      { date: "2025-01-01", value: 100 },
      { date: "2025-01-02", value: 120, externalFlow: 10 },
      { date: "2025-01-03", value: 132 },
    ])).toBeCloseTo(0.2, 8);
  });
  it("rejects incomplete or invalid TWR snapshots", () => {
    expect(calculateTimeWeightedReturn([{ date: "2025-01-01", value: 0 }, { date: "2025-01-02", value: 10 }])).toBeNull();
  });
  it("normalizes benchmark series on shared dates only", () => {
    expect(normalizeBenchmarkSeries(
      [{ date: "2025-01-01", close: 100 }, { date: "2025-01-02", close: 110 }],
      [{ date: "2025-01-01", close: 200 }, { date: "2025-01-02", close: 210 }],
    )).toEqual([{ date: "2025-01-01", portfolio: 100, benchmark: 100 }, { date: "2025-01-02", portfolio: 110, benchmark: 105 }]);
  });
  it("applies only split events on or before the selected date", () => {
    expect(applyShareSplits(10, [{ exDate: "2025-01-01", ratio: 2 }, { exDate: "2026-01-01", ratio: 3 }], "2025-12-31")).toBe(20);
  });
});
