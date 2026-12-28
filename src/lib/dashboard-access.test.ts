import { describe, expect, it } from "vitest";
import { canAccessDashboardRoute } from "./dashboard-access";

const coreRoutes = [
  "parser",
  "overview",
  "market-intelligence",
  "market-distribution",
  "companies",
  "quantitative-lab",
  "predictions",
  "market-analysis",
  "portfolio",
  "ledger",
  "tax",
  "broker-desk",
  "reconciliation",
];

describe("dashboard plan access", () => {
  it.each(["free", "investor", "tax_pro", "pro_plus"])(
    "keeps all baseline dashboard tabs available on %s",
    (plan) => {
      for (const route of coreRoutes) {
        expect(canAccessDashboardRoute(plan, route)).toBe(true);
      }
    },
  );

  it("keeps specialist modules gated by the plan module allow-list", () => {
    expect(canAccessDashboardRoute("free", "agent")).toBe(false);
    expect(canAccessDashboardRoute("investor", "agent")).toBe(false);
    expect(canAccessDashboardRoute("tax_pro", "agent")).toBe(true);
    expect(canAccessDashboardRoute("pro_plus", "operations")).toBe(true);
  });

  it("does not grant unknown routes by default", () => {
    expect(canAccessDashboardRoute("free", "not-a-real-route")).toBe(false);
  });
});
