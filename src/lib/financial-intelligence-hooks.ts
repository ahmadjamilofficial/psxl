// ─── Financial Intelligence Hooks ─────────────────────────────────────────────
// React Query hooks for the Financial Intelligence Layer.
// All data from Supabase + deterministic engines.

import { useQuery } from "@tanstack/react-query";
import { useAuth } from "./auth-context";
import { DEMO_ORG_ID } from "./auth-context";
import { useTransactions, useReconciliationFlags } from "./data-hooks";
import {
  computePortfolioSummary,
  computeHealthScore,
  computePriorities,
  buildAIContext,
  fetchFinancialEvents,
  fetchFinancialInsights,
  type FinancialContext,
  type HealthScoreBreakdown,
  type PortfolioSummary,
  type Priority,
  type FinancialEvent,
  type FinancialInsight,
} from "./financial-intelligence";

// ── Portfolio Summary ─────────────────────────────────────────────────────────

export function usePortfolioSummary() {
  const { profile } = useAuth();
  const { data: transactions = [], isLoading: txLoading } = useTransactions(profile?.org_id);
  const { data: flags = [] } = useReconciliationFlags(profile?.org_id);

  // Detect jurisdiction from actual transaction exchanges
  const exchangeCounts = new Map<string, number>();
  for (const tx of transactions) exchangeCounts.set(tx.exchange, (exchangeCounts.get(tx.exchange) ?? 0) + 1);
  const dominantExchange = [...exchangeCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const jurisdiction: "PSX" | "NSE" | "CUSTOM" =
    dominantExchange === "PSX" ? "PSX" :
    dominantExchange === "NSE" ? "NSE" :
    (profile?.jurisdiction as "PSX" | "NSE" | "CUSTOM" | undefined) ?? "CUSTOM";

  const taxYear = String(new Date().getFullYear());

  // Every input that can change the computed portfolio must participate in the
  // cache key. Previously edits to price, quantity, fees, action or currency
  // could leave the dashboard showing an old allocation until the cache expired.
  const transactionInputs = transactions.map((tx) => [
    tx.id,
    tx.status,
    tx.action,
    tx.trade_date,
    tx.exchange,
    tx.ticker,
    tx.currency,
    tx.quantity,
    tx.price,
    tx.fees,
    tx.wht,
    tx.ref_id,
  ]);
  const flagInputs = flags.map((flag) => [
    flag.id,
    flag.severity,
    flag.flag_type,
    flag.actual,
    flag.expected,
  ]);

  const { data: summary, isLoading: summaryLoading } = useQuery({
    queryKey: [
      "portfolio_summary",
      profile?.org_id,
      profile?.default_currency,
      jurisdiction,
      taxYear,
      transactionInputs,
      flagInputs,
    ],
    enabled: !txLoading && !!profile?.org_id,
    queryFn: async () => {
      const computed = await computePortfolioSummary(transactions, jurisdiction, taxYear, profile?.default_currency);
      return {
        ...computed,
        openFlags: flags.length,
      };
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    refetchInterval: 5 * 60 * 1000, // Refresh every 5 minutes
  });

  return { summary: summary ?? null, isLoading: txLoading || summaryLoading };
}

// ── Financial Health Score ────────────────────────────────────────────────────

export function useHealthScore(): { score: HealthScoreBreakdown; isLoading: boolean } {
  const { profile } = useAuth();
  const { data: transactions = [], isLoading } = useTransactions(profile?.org_id);
  const { data: flags = [] } = useReconciliationFlags(profile?.org_id);

  const criticalFlags = flags.filter((f) => f.severity === "bad").length;
  const score = computeHealthScore(transactions, flags.length, criticalFlags);

  return { score, isLoading };
}

// ── Financial Events ──────────────────────────────────────────────────────────

export function useFinancialEvents(limit = 20) {
  const { profile } = useAuth();
  return useQuery<FinancialEvent[]>({
    queryKey: ["financial_events", profile?.org_id, limit],
    enabled: !!profile?.org_id,
    queryFn: () => profile!.org_id === DEMO_ORG_ID ? Promise.resolve([]) : fetchFinancialEvents(profile!.org_id, limit),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
}

// ── Financial Insights ────────────────────────────────────────────────────────

export function useFinancialInsights(limit = 10) {
  const { profile } = useAuth();
  return useQuery<FinancialInsight[]>({
    queryKey: ["financial_insights", profile?.org_id, limit],
    enabled: !!profile?.org_id,
    queryFn: () => profile!.org_id === DEMO_ORG_ID ? Promise.resolve([]) : fetchFinancialInsights(profile!.org_id, limit),
    staleTime: 30_000,
    refetchInterval: 120_000,
  });
}

// ── Priorities ────────────────────────────────────────────────────────────────

export function usePriorities(): { priorities: Priority[]; isLoading: boolean } {
  const { profile } = useAuth();
  const { data: transactions = [], isLoading: txLoading } = useTransactions(profile?.org_id);
  const { data: flags = [], isLoading: flagsLoading } = useReconciliationFlags(profile?.org_id);
  const { data: insights = [] } = useFinancialInsights();

  const priorities = computePriorities(transactions, flags, insights);

  return { priorities, isLoading: txLoading || flagsLoading };
}

// ── AI Context ────────────────────────────────────────────────────────────────

export function useAIContext(pageMeta?: { page: string; entityId?: string; taxYear?: string }): {
  context: FinancialContext | null;
  isLoading: boolean;
} {
  const { profile } = useAuth();
  const { summary, isLoading: summaryLoading } = usePortfolioSummary();
  const { score } = useHealthScore();
  const { data: events = [] } = useFinancialEvents(5);
  const { data: insights = [] } = useFinancialInsights(5);

  if (!profile?.org_id || summaryLoading) {
    return { context: null, isLoading: true };
  }

  const context = buildAIContext(profile.org_id, summary, score.total, events, insights, pageMeta);

  return { context, isLoading: false };
}

// ── Daily Briefing Data ───────────────────────────────────────────────────────

export interface DailyBriefingData {
  userName: string;
  portfolioChange: number;
  portfolioChangePct: number;
  reconciledToday: number;
  newDiscrepancies: number;
  taxChange: number;
  criticalIssues: number;
  topPriority: Priority | null;
  healthScore: number;
  jurisdiction: string;
}

export function useDailyBriefing(): { briefing: DailyBriefingData | null; isLoading: boolean } {
  const { profile } = useAuth();
  const { summary, isLoading } = usePortfolioSummary();
  const { score } = useHealthScore();
  const { priorities } = usePriorities();
  const { data: transactions = [] } = useTransactions(profile?.org_id);

  if (!profile || isLoading) return { briefing: null, isLoading: true };

  // Count today's reconciled transactions
  const today = new Date().toISOString().slice(0, 10);
  const reconciledToday = transactions.filter(
    (t) => t.trade_date === today && t.status === "posted",
  ).length;

  const briefing: DailyBriefingData = {
    userName: profile.full_name || "there",
    portfolioChange: 0, // requires snapshot comparison
    portfolioChangePct: 0,
    reconciledToday,
    newDiscrepancies: summary.openFlags,
    taxChange: 0, // requires snapshot comparison
    criticalIssues: priorities.filter((p) => p.severity === "CRITICAL").length,
    topPriority: priorities[0] ?? null,
    healthScore: score.total,
    jurisdiction: profile.jurisdiction ?? "PSX",
  };

  return { briefing, isLoading: false };
}
