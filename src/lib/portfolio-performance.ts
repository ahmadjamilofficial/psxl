export type DatedCashflow = { date: string; amount: number };

/**
 * Annualized money-weighted return (XIRR) using actual calendar-day spacing.
 * Returns null when dates/cashflows are invalid or a unique bracketed root
 * cannot be established; it never substitutes a guessed return.
 */
export function calculateXirr(cashflows: DatedCashflow[]): number | null {
  const valid = cashflows
    .map(flow => ({ date: Date.parse(flow.date.length === 10 ? flow.date + "T00:00:00.000Z" : flow.date), amount: Number(flow.amount) }))
    .filter(flow => Number.isFinite(flow.date) && Number.isFinite(flow.amount) && flow.amount !== 0)
    .sort((a, b) => a.date - b.date);
  if (valid.length < 2 || !valid.some(x => x.amount < 0) || !valid.some(x => x.amount > 0)) return null;
  const origin = valid[0]!.date;
  const years = valid.map(x => (x.date - origin) / (365 * 24 * 60 * 60 * 1000));
  const npv = (rate: number) => valid.reduce((sum, flow, i) => sum + flow.amount / Math.pow(1 + rate, years[i]!), 0);
  let low = -0.9999;
  let high = 10;
  let lowValue = npv(low);
  let highValue = npv(high);
  if (!Number.isFinite(lowValue) || !Number.isFinite(highValue) || lowValue * highValue > 0) return null;
  for (let i = 0; i < 240; i++) {
    const mid = (low + high) / 2;
    const midValue = npv(mid);
    if (!Number.isFinite(midValue)) return null;
    if (Math.abs(midValue) < 1e-8) return mid;
    if (lowValue * midValue <= 0) {
      high = mid;
      highValue = midValue;
    } else {
      low = mid;
      lowValue = midValue;
    }
  }
  const result = (low + high) / 2;
  return Number.isFinite(result) ? result : null;
}
