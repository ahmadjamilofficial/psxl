// ─── useLedgerContext ─────────────────────────────────────────────────────────
// Single source of truth for jurisdiction, currency, and current tax year.
// Detects exchange from real transaction data rather than relying on the org
// profile default (which may be "PSX" even for NSE holdings).

import { useMemo } from "react";
import { useAuth } from "./auth-context";
import { useTransactions } from "./data-hooks";
import { currencyForExchange, exchangeInfo } from "./market-currency";

export type Jurisdiction = "PSX" | "NSE" | "CUSTOM";

export interface LedgerContext {
  jurisdiction: Jurisdiction;
  currency: string;
  taxYear: string; // current calendar year as string
  isLoading: boolean;
}

export function useLedgerContext(): LedgerContext {
  const { profile } = useAuth();
  const { data: transactions = [], isLoading } = useTransactions(profile?.org_id);

  const { jurisdiction, currency } = useMemo(() => {
    if (!transactions.length) {
      // No data yet — use the workspace currency preference, not an exchange guess.
      const orgJ = (profile?.jurisdiction as Jurisdiction | undefined) ?? "CUSTOM";
      return { jurisdiction: orgJ, currency: profile?.default_currency ?? (orgJ === "PSX" ? "PKR" : orgJ === "NSE" ? "INR" : "USD") };
    }
    const currencies = [...new Set(transactions.map(tx => tx.currency ?? currencyForExchange(tx.exchange)))];
    const preferredCurrency = profile?.default_currency;
    const currency = preferredCurrency && currencies.includes(preferredCurrency)
      ? preferredCurrency
      : currencies.length === 1 ? currencies[0]! : "MIXED";
    // Tax jurisdiction must follow the same currency-scoped ledger as the
    // selected reporting currency, not whichever exchange has the most rows.
    const scopedTransactions = currency === "MIXED"
      ? transactions
      : transactions.filter(tx => (tx.currency ?? currencyForExchange(tx.exchange)) === currency);
    const counts = scopedTransactions.reduce<Record<string, number>>((acc, tx) => { acc[tx.exchange] = (acc[tx.exchange] ?? 0) + 1; return acc; }, {});
    const exchange = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "CUSTOM";
    const venue = exchangeInfo(exchange);
    const j: Jurisdiction = exchange === "PSX" || venue?.country === "Pakistan" ? "PSX" : exchange === "NSE" || venue?.country === "India" ? "NSE" : "CUSTOM";
    return { jurisdiction: j, currency };
  }, [transactions, profile?.jurisdiction, profile?.default_currency]);

  const taxYear = String(new Date().getFullYear());

  return { jurisdiction, currency, taxYear, isLoading };
}
