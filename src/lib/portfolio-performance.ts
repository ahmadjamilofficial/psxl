export type DatedCashflow = { date: string; amount: number };
export type ValuationSnapshot = { date: string; value: number; externalFlow?: number };
export type PricePoint = { date: string; close: number };

/** Money-weighted annualized return. Returns null when a reliable root cannot be bracketed. */
export function calculateXirr(cashflows: DatedCashflow[]): number | null {
  const valid = cashflows
    .map(flow => ({ date: Date.parse(flow.date.length === 10 ? flow.date + "T00:00:00.000Z" : flow.date), amount: Number(flow.amount) }))
    .filter(flow => Number.isFinite(flow.date) && Number.isFinite(flow.amount) && flow.amount !== 0)
    .sort((a, b) => a.date - b.date);
  if (valid.length < 2 || !valid.some(x => x.amount < 0) || !valid.some(x => x.amount > 0)) return null;
  const origin = valid[0]!.date;
  const years = valid.map(x => (x.date - origin) / (365 * 24 * 60 * 60 * 1000));
  const npv = (rate: number) => valid.reduce((sum, flow, i) => sum + flow.amount / Math.pow(1 + rate, years[i]!), 0);
  let low = -0.9999, high = 10, lowValue = npv(low), highValue = npv(high);
  if (!Number.isFinite(lowValue) || !Number.isFinite(highValue) || lowValue * highValue > 0) return null;
  for (let i = 0; i < 240; i++) {
    const mid = (low + high) / 2, midValue = npv(mid);
    if (!Number.isFinite(midValue)) return null;
    if (Math.abs(midValue) < 1e-8) return mid;
    if (lowValue * midValue <= 0) { high = mid; highValue = midValue; }
    else { low = mid; lowValue = midValue; }
  }
  const result = (low + high) / 2;
  return Number.isFinite(result) ? result : null;
}

/**
 * Cumulative time-weighted return from consecutive, complete valuations.
 * externalFlow is signed from outside the portfolio: deposits positive,
 * withdrawals negative. Each period return is (ending - externalFlow)/beginning - 1.
 * At least two dated observations are required; missing/invalid values fail closed.
 */
export function calculateTimeWeightedReturn(snapshots: ValuationSnapshot[]): number | null {
  const rows = snapshots
    .map(row => ({ date: row.date, value: Number(row.value), flow: Number(row.externalFlow ?? 0) }))
    .filter(row => /^\\d{4}-\\d{2}-\\d{2}$/.test(row.date) && Number.isFinite(Date.parse(row.date + "T00:00:00Z")) && Number.isFinite(row.value) && row.value > 0 && Number.isFinite(row.flow))
    .sort((a, b) => a.date.localeCompare(b.date));
  if (rows.length < 2) return null;
  let linked = 1;
  for (let i = 1; i < rows.length; i++) {
    const previous = rows[i - 1]!, current = rows[i]!;
    if (current.date === previous.date || current.value - current.flow <= 0) return null;
    const period = (current.value - current.flow) / previous.value;
    if (!Number.isFinite(period) || period <= 0) return null;
    linked *= period;
  }
  return Number.isFinite(linked) ? linked - 1 : null;
}

/** Aligns two price series by date and returns a normalized 100-based comparison. */
export function normalizeBenchmarkSeries(portfolio: PricePoint[], benchmark: PricePoint[]) {
  const valid = (rows: PricePoint[]) => rows
    .filter(row => /^\\d{4}-\\d{2}-\\d{2}$/.test(row.date) && Number.isFinite(row.close) && row.close > 0)
    .sort((a, b) => a.date.localeCompare(b.date));
  const p = new Map(valid(portfolio).map(row => [row.date, row.close]));
  const b = new Map(valid(benchmark).map(row => [row.date, row.close]));
  const dates = [...p.keys()].filter(date => b.has(date)).sort();
  if (dates.length < 2) return [];
  const p0 = p.get(dates[0]!)!, b0 = b.get(dates[0]!)!;
  return dates.map(date => ({ date, portfolio: (p.get(date)! / p0) * 100, benchmark: (b.get(date)! / b0) * 100 }));
}

/** Applies verified split events in chronological order to a share quantity. */
export function applyShareSplits(quantity: number, events: Array<{ exDate: string; ratio: number }>, throughDate: string): number | null {
  if (!Number.isFinite(quantity) || quantity < 0) return null;
  let adjusted = quantity;
  for (const event of events.filter(e => e.exDate <= throughDate).sort((a, b) => a.exDate.localeCompare(b.exDate))) {
    if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(event.exDate) || !Number.isFinite(event.ratio) || event.ratio <= 0) return null;
    adjusted *= event.ratio;
  }
  return Number.isFinite(adjusted) ? adjusted : null;
}
