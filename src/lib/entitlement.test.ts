import { describe, expect, it } from "vitest";
import { resolveEntitlement } from "./entitlement";

describe("subscription-backed trial entitlement", () => {
  it("unlocks Investor while the server-issued trial is still active", () => {
    const result = resolveEntitlement({
      subPlan: "investor",
      subStatus: "trialing",
      trialEndAt: new Date(Date.now() + 3 * 86_400_000).toISOString(),
    });

    expect(result.featurePlan).toBe("investor");
    expect(result.paidPlan).toBe("investor");
    expect(result.daysLeft).toBeGreaterThan(0);
  });

  it("falls back to Starter after the server-issued trial expires", () => {
    const result = resolveEntitlement({
      subPlan: "investor",
      subStatus: "trialing",
      trialEndAt: new Date(Date.now() - 60_000).toISOString(),
    });

    expect(result.featurePlan).toBe("free");
    expect(result.paidPlan).toBeNull();
    expect(result.expired).toBe(true);
  });

  it("requires a future provider billing period for active paid access", () => {
    const result = resolveEntitlement({
      subPlan: "tax_pro",
      subStatus: "active",
      currentPeriodEnd: new Date(Date.now() + 30 * 86_400_000).toISOString(),
    });

    expect(result.featurePlan).toBe("tax_pro");
  });
});
