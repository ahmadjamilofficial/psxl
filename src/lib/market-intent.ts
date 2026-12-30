const MARKET_TERMS = /\\b(market|markets|stock|stocks|index|indices|equity|equities|crypto|ticker|share price)\\b/i;
const TICKER_PATTERN = /(?:\\$[A-Z][A-Z0-9.-]{0,9}\\b|\\b[A-Z]{2,6}(?:\\.[A-Z]{1,3})?\\b)/;
const OUTLOOK_TERMS = /\\b(next|future|forecast|outlook|behav(?:e|es|iour|ior)|direction|likely|probabilit(?:y|ies)|tomorrow|24\\s*hours?|sessions?|price)\\b/i;

/** True only when a message asks for a forward-looking market view. */
export function isMarketForecastIntent(message: string): boolean {
  return (MARKET_TERMS.test(message) || TICKER_PATTERN.test(message)) && OUTLOOK_TERMS.test(message);
}
