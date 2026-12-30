import type { Quote } from "./types";

/**
 * True only when a session move has a validated previous-close comparison.
 * A finite percentage alone is not evidence of a trustworthy return.
 */
export function isVerifiedSessionMove(
  quote: Pick<Quote, "qualityStatus" | "price" | "change" | "changePercent">,
): boolean {
  return quote.qualityStatus === "VALID" &&
    Number.isFinite(quote.price) && quote.price > 0 &&
    Number.isFinite(quote.change) &&
    Number.isFinite(quote.changePercent) &&
    Math.abs(quote.changePercent) <= 100;
}
