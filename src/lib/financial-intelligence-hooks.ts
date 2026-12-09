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

const DEMO_FINANCIAL_EVENTS: FinancialEvent[] = Array.from({ length: 18 }, (_, index) => ({
  id: "demo-event-" + String(index + 1).padStart(3, "0"),
  org_id: DEMO_ORG_ID,
  event_type: (["TRANSACTION_RECONCILED", "ANOMALY_DETECTED", "FEE_DISCREPANCY", "DOCUMENT_PROCESSED", "PORTFOLIO_CHANGE", "TAX_OPPORTUNITY"] as const)[index % 6]!,
  severity: (["INFO", "MEDIUM", "HIGH", "SUCCESS"] as const)[index % 4]!,
  title: [
    "Statement batch reconciled", "Fee variance requires review", "Dividend record imported",
    "Portfolio exposure updated", "Potential duplicate reference found", "Tax-lot calculation refreshed",
  ][index % 6]!,
  description: "Fictitious event generated for the PSXL read-only guest workspace.",
  entity_type: "transaction",
  entity_id: "t" + String(index + 1).padStart(3, "0"),
  confidence: 0.82 + (index % 15) / 100,
  status: index % 5 === 0 ? "ACKNOWLEDGED" : "OPEN",
  created_at: new Date(Date.UTC(2026, 11, 8, 10, index)).toISOString(),
})).sort((a, b) => b.created_at.localeCompare(a.created_at));

const DEMO_FINANCIAL_INSIGHTS: FinancialInsight[] = Array.from({ length: 8 }, (_, index) => ({
  id: "demo-insight-" + String(index + 1).padStart(2, "0"),
  org_id: DEMO_ORG_ID,
  insight_type: ["concentration", "reconciliation", "dividend", "tax", "data_quality", "liquidity", "exposure", "activity"][index]!,
  severity: (index % 3 === 0 ? "HIGH" : index % 3 === 1 ? "MEDIUM" : "INFO") as FinancialInsight["severity"],
  title: [
    "Banking exposure is concentrated", "Several statement fees need review",
    "Dividend income is present in the ledger", "Tax lots need a final review",
    "Source coverage is improving", "Liquidity is concentrated in leading holdings",
    "Sector weights are uneven", "Trading activity has increased",
  ][index]!,
  summary: "Illustrative insight based on fictitious PSX transactions. Review source records before making decisions.",
  confidence: 0.84 + (index % 12) / 100,
  evidence_ids: ["t" + String(index + 1).padStart(3, "0")],
  entity_ids: ["t" + String(index + 1).padStart(3, "0")],
  status: "ACTIVE",
  created_at: new Date(Date.UTC(2026, 11, 8, 9, index)).toISOString(),
})).sort((a, b) => b.created_at.localeCompare(a.created_at));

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
    queryFn: () => profile!.org_id === DEMO_ORG_ID ? Promise.resolve(DEMO_FINANCIAL_EVENTS.slice(0, limit)) : fetchFinancialEvents(profile!.org_id, limit),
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
    queryFn: () => profile!.org_id === DEMO_ORG_ID ? Promise.resolve(DEMO_FINANCIAL_INSIGHTS.slice(0, limit)) : fetchFinancialInsights(profile!.org_id, limit),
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
