import { describe, expect, it } from "vitest";
import { isMarketForecastIntent } from "./market-intent";

describe("isMarketForecastIntent", () => {
  it("routes a broad 24-hour market outlook to the forecast tool", () => {
    expect(isMarketForecastIntent("tell me how could possibly market behave over next 24 hours?")).toBe(true);
  });

  it("routes a named-stock directional outlook", () => {
    expect(isMarketForecastIntent("What is the likely direction for AAPL tomorrow?")).toBe(false);
    expect(isMarketForecastIntent("What is the stock price outlook for AAPL next week?")).toBe(true);
  });

  it("does not route ledger or tax questions to market forecasting", () => {
    expect(isMarketForecastIntent("Show my latest ledger totals")).toBe(false);
    expect(isMarketForecastIntent("How much capital gains tax do I owe?")).toBe(false);
  });
});
