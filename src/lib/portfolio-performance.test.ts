import { describe, expect, it } from "vitest";
import { calculateXirr } from "./portfolio-performance";

describe("calculateXirr", () => {
  it("calculates a one-year annualized return", () => {
    expect(calculateXirr([
      { date: "2024-01-01", amount: -100 },
      { date: "2025-01-01", amount: 110 },
    ])).toBeCloseTo(0.1, 3);
  });

  it("uses actual calendar-day spacing for multi-year cash flows", () => {
    expect(calculateXirr([
      { date: "2022-01-01", amount: -100 },
      { date: "2024-01-01", amount: 121 },
    ])).toBeCloseTo(0.1, 2);
  });

  it("returns null when no investment outflow exists", () => {
    expect(calculateXirr([
      { date: "2024-01-01", amount: 100 },
      { date: "2025-01-01", amount: 110 },
    ])).toBeNull();
  });

  it("returns null for cash flows without a bracketed return", () => {
    expect(calculateXirr([
      { date: "2024-01-01", amount: -100 },
      { date: "2025-01-01", amount: -110 },
    ])).toBeNull();
  });
});
