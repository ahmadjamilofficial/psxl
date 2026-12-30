import { describe, expect, it } from "vitest";
import { isVerifiedSessionMove } from "./quote-quality";

describe("isVerifiedSessionMove", () => {
  it("rejects a finite screener percentage when the source is unverified", () => {
    expect(isVerifiedSessionMove({
      qualityStatus: "UNVERIFIED",
      price: 2.01,
      change: 0.2,
      changePercent: 10,
    })).toBe(false);
  });

  it("rejects review-required and missing observations", () => {
    expect(isVerifiedSessionMove({
      qualityStatus: "REVIEW_REQUIRED",
      price: 100,
      change: 10,
      changePercent: 10,
    })).toBe(false);
    expect(isVerifiedSessionMove({
      qualityStatus: "VALID",
      price: 100,
      change: Number.NaN,
      changePercent: Number.NaN,
    })).toBe(false);
  });

  it("accepts a bounded move that passed validation", () => {
    expect(isVerifiedSessionMove({
      qualityStatus: "VALID",
      price: 110,
      change: 10,
      changePercent: 10,
    })).toBe(true);
  });

  it("rejects implausible percentages even if status is marked valid", () => {
    expect(isVerifiedSessionMove({
      qualityStatus: "VALID",
      price: 201,
      change: 101,
      changePercent: 101,
    })).toBe(false);
  });
});
