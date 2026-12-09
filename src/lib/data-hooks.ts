// ─── React Query hooks for real Supabase data ─────────────────────────────────

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { parseDocument, parseTextDocument } from "./ai-service";
import { supabase } from "./supabase";
import type { Transaction } from "./demo-data";
import { exchangeCurrency } from "./market-currency";
import { fetchAgentOperations } from "./ai-operations";
import { DEMO_ORG_ID } from "./auth-context";
import { DEMO_AUDIT_LOG, DEMO_RECONCILIATION_FLAGS, DEMO_TRANSACTIONS } from "./demo-data";

// ── Transactions ──────────────────────────────────────────────────────────────

export function useTransactions(orgId: string | undefined) {
  const query = useQuery({
    queryKey: ["transactions", orgId],
    enabled: !!orgId,
    queryFn: async () => {
      if (orgId === DEMO_ORG_ID) return DEMO_TRANSACTIONS.filter((row): row is Transaction => Boolean(row)).map((row) => ({ ...row, exchange: row.exchange || "PSX", currency: row.currency || "PKR" }));
      const { data, error } = await supabase
        .from("transactions")
        .select("*, broker_accounts(currency)")
        .eq("org_id", orgId!)
        .order("trade_date", { ascending: false });

      if (error) throw new Error(error.message);

      return (data ?? []).map((row) => ({
        id: row.id,
        ticker: row.ticker,
        action: row.action as Transaction["action"],
        quantity: Number(row.quantity),
        price: Number(row.price),
        fees: Number(row.fees),
        wht: Number(row.wht),
        trade_date: row.trade_date,
        ref_id: row.ref_id,
        confidence_score: Number(row.confidence_score),
        status: row.status as Transaction["status"],
        broker: row.broker,
        brokerAccountId: row.broker_account_id ?? undefined,
        exchange: (typeof row.exchange === "string" && row.exchange.trim() ? row.exchange : "NYSE") as Transaction["exchange"],
        currency:
          exchangeCurrency(row.exchange) ??
          row.currency ??
          (row as unknown as { broker_accounts?: { currency?: string } | null }).broker_accounts
            ?.currency ??
          "USD",
      })) as Transaction[];
    },
    refetchInterval: 30_000,
    staleTime: 0,
  });

  // A disabled or not-yet-fetched query (while auth/profile is resolving) is not
  // an empty ledger. Expose the fetch boundary so overview pages never turn a
  // transient [] into fake zeroes or a misleading empty state.
  return {
    ...query,
    isLoading: !orgId || query.isPending,
    isReady: Boolean(orgId && query.isFetched),
  };
}

export interface TransactionInput {
  ticker: string;
  action: "BUY" | "SELL" | "DIV";
  quantity: number;
  price: number;
  fees: number;
  wht: number;
  trade_date: string;
  ref_id: string;
  broker: string;
  exchange: string;
  currency?: string;
  broker_account_id?: string;
}

export function useCreateTransaction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ orgId, values }: { orgId: string; values: TransactionInput }) => {
      if (orgId === DEMO_ORG_ID) throw new Error("The guest demo is read-only. Create a workspace to add transactions.");
      // Never spread UI-only fields (e.g. notes, _raw) into a PostgREST row.
      // Supabase rejects unknown columns, which previously broke both manual
      // entry and file imports even when the visible form looked valid.
      const { data, error } = await supabase
        .from("transactions")
        .insert({
          org_id: orgId,
          broker_account_id: values.broker_account_id || null,
          ticker: values.ticker.trim().toUpperCase(),
          action: values.action,
          quantity: values.quantity,
          price: values.price,
          fees: values.fees ?? 0,
          wht: values.wht ?? 0,
          trade_date: values.trade_date,
          ref_id: values.ref_id ?? "",
          broker: values.broker ?? "",
          exchange: values.exchange || "NYSE",
          currency: values.currency ?? exchangeCurrency(values.exchange) ?? "USD",
          confidence_score: 1,
          status: "posted",
        } as never)
        .select()
        .single();
      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: (_d, { orgId }) => {
      void qc.invalidateQueries({ queryKey: ["transactions", orgId] });
      void qc.invalidateQueries({ queryKey: ["transactions_month", orgId] });
      void qc.invalidateQueries({ queryKey: ["reconciliation_flags", orgId] });
      void qc.invalidateQueries({ queryKey: ["portfolio_summary", orgId] });
      void qc.invalidateQueries({ queryKey: ["financial_events", orgId] });
      void qc.invalidateQueries({ queryKey: ["financial_insights", orgId] });
    },
  });
}

export function useUpdateTransaction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      orgId,
      values,
    }: {
      id: string;
      orgId: string;
      values: Partial<TransactionInput> & { status?: string };
    }) => {
      const allowed: Partial<TransactionInput> & { status?: string } = {};
      const fields: Array<keyof TransactionInput> = [
        "ticker",
        "action",
        "quantity",
        "price",
        "fees",
        "wht",
        "trade_date",
        "ref_id",
        "broker",
        "exchange",
        "currency",
        "broker_account_id",
      ];
      for (const field of fields) {
        if (values[field] !== undefined) {
          (allowed as Record<string, unknown>)[field] = values[field];
        }
      }
      if (values.status !== undefined) allowed.status = values.status;
      if (allowed.ticker) allowed.ticker = allowed.ticker.trim().toUpperCase();

      const { error } = await supabase
        .from("transactions")
        .update(allowed as never)
        .eq("id", id)
        .eq("org_id", orgId);
      if (error) throw new Error(error.message);
    },
    onSuccess: (_d, { orgId }) => {
      void qc.invalidateQueries({ queryKey: ["transactions", orgId] });
      void qc.invalidateQueries({ queryKey: ["transactions_month", orgId] });
      void qc.invalidateQueries({ queryKey: ["reconciliation_flags", orgId] });
      void qc.invalidateQueries({ queryKey: ["portfolio_summary", orgId] });
      void qc.invalidateQueries({ queryKey: ["financial_events", orgId] });
      void qc.invalidateQueries({ queryKey: ["financial_insights", orgId] });
    },
  });
}

export function useDeleteTransaction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, orgId }: { id: string; orgId: string }) => {
      if (orgId === DEMO_ORG_ID) throw new Error("The guest demo is read-only.");
      const { error } = await supabase
        .from("transactions")
        .delete()
        .eq("id", id)
        .eq("org_id", orgId);
      if (error) throw new Error(error.message);
    },
    onSuccess: (_d, { orgId }) => {
      void qc.invalidateQueries({ queryKey: ["transactions", orgId] });
      void qc.invalidateQueries({ queryKey: ["transactions_month", orgId] });
      void qc.invalidateQueries({ queryKey: ["reconciliation_flags", orgId] });
      void qc.invalidateQueries({ queryKey: ["portfolio_summary", orgId] });
      void qc.invalidateQueries({ queryKey: ["financial_events", orgId] });
      void qc.invalidateQueries({ queryKey: ["financial_insights", orgId] });
    },
  });
}

/** Number of transactions created in the current calendar month (plan metering). */
export function useMonthlyTransactionCount(orgId: string | undefined) {
  return useQuery({
    queryKey: ["transactions_month", orgId],
    enabled: !!orgId,
    queryFn: async () => {
      if (orgId === DEMO_ORG_ID) return DEMO_TRANSACTIONS.filter((row) => row.trade_date.startsWith("2026-12")).length;
      const start = new Date();
      start.setDate(1);
      start.setHours(0, 0, 0, 0);
      const { count, error } = await supabase
        .from("transactions")
        .select("id", { count: "exact", head: true })
        .eq("org_id", orgId!)
        .gte("created_at", start.toISOString());
      if (error) throw new Error(`Could not load monthly transaction usage: ${error.message}`);
      return count ?? 0;
    },
    refetchInterval: 15_000,
    staleTime: 10_000,
  });
}

// ── Shared market quotes ──────────────────────────────────────────────────────

export interface MarketQuoteInput {
  ticker: string;
  exchange: string;
}

export interface MarketQuote {
  ticker: string;
  exchange: string;
  price: number;
  change: number;
  changePercent: number;
  currency: string;
  lastUpdated: string;
}

export function useMarketQuotes(orgId: string | undefined, instruments: MarketQuoteInput[]) {
  const queryClient = useQueryClient();
  const unique = [
    ...new Map(
      instruments.map(
        (item) =>
          [
            `${item.exchange.toUpperCase()}:${item.ticker.toUpperCase()}`,
            {
              ticker: item.ticker.toUpperCase(),
              exchange: item.exchange.toUpperCase(),
            },
          ] as const,
      ),
    ).values(),
  ].sort((a, b) => `${a.exchange}:${a.ticker}`.localeCompare(`${b.exchange}:${b.ticker}`));

  const query = useQuery({
    queryKey: ["market_quotes", orgId, unique],
    enabled: !!orgId && unique.length > 0,
    queryFn: async () => {
      const cacheKey = (instrument: MarketQuoteInput) =>
        ["market_quote", orgId, instrument.exchange, instrument.ticker] as const;
      const now = Date.now();
      const stale = unique.filter((instrument) => {
        const cached = queryClient.getQueryData<MarketQuote | null>(cacheKey(instrument));
        return !cached || now - Date.parse(cached.lastUpdated) > 30_000;
      });

      if (stale.length > 0) {
        const prices: MarketQuote[] = [];
        for (let offset = 0; offset < stale.length; offset += 100) {
          const batch = stale.slice(offset, offset + 100);
          const response = await fetch("/api/market-data", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ tickers: batch }),
          });
          const body = await response.json().catch(() => null);
          if (!response.ok) throw new Error(body?.error ?? "Market quote request failed.");
          if (Array.isArray(body?.prices)) prices.push(...(body.prices as MarketQuote[]));
        }
        for (const instrument of stale) {
          const quote =
            prices.find(
              (item) =>
                item.ticker.toUpperCase() === instrument.ticker &&
                item.exchange.toUpperCase() === instrument.exchange,
            ) ?? null;
          queryClient.setQueryData(cacheKey(instrument), quote);
        }
      }

      return unique.flatMap((instrument) => {
        const quote = queryClient.getQueryData<MarketQuote | null>(cacheKey(instrument));
        return quote ? [quote] : [];
      });
    },
    staleTime: 30_000,
    refetchInterval: 60_000,
    retry: 1,
  });

  return {
    quotes: query.data ?? [],
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    error: query.error,
    refetch: query.refetch,
  };
}

// ── Reconciliation flags ──────────────────────────────────────────────────────

export function useReconciliationFlags(orgId: string | undefined) {
  return useQuery({
    queryKey: ["reconciliation_flags", orgId],
    enabled: !!orgId,
    queryFn: async () => {
      if (orgId === DEMO_ORG_ID) return DEMO_RECONCILIATION_FLAGS;
      const { data, error } = await supabase
        .from("reconciliation_flags")
        .select("*")
        .eq("org_id", orgId!)
        .eq("status", "open")
        .order("created_at", { ascending: false });

      if (error) throw new Error(error.message);

      return (data ?? []).map((row) => ({
        id: row.id,
        flag_type: row.flag_type,
        severity: row.severity as "ok" | "warn" | "bad",
        ticker: row.ticker,
        ref_id: row.ref_id,
        expected: typeof row.expected === "number" ? row.expected : 0,
        actual: typeof row.actual === "number" ? row.actual : 0,
        description: row.description,
        suggested_resolution: row.suggested_resolution,
      }));
    },
    refetchInterval: 30_000,
    staleTime: 10_000,
  });
}

export function useResolveFlag() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ flagId, orgId }: { flagId: string; orgId: string }) => {
      if (orgId === DEMO_ORG_ID) throw new Error("The guest demo is read-only.");
      const { data, error } = await supabase
        .from("reconciliation_flags")
        .update({ status: "resolved" })
        .eq("id", flagId)
        .eq("org_id", orgId)
        .eq("status", "open")
        .select("id, status")
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data || data.status !== "resolved") {
        throw new Error(
          "The flag was not updated. It may already be resolved or your account lacks permission.",
        );
      }
    },
    onSuccess: (_d, { orgId }) =>
      qc.invalidateQueries({ queryKey: ["reconciliation_flags", orgId] }),
  });
}

// ── Audit log ─────────────────────────────────────────────────────────────────

export function useAuditLog(orgId: string | undefined, limit = 50) {
  return useQuery({
    queryKey: ["audit_log", orgId, limit],
    enabled: !!orgId,
    queryFn: async () => {
      if (orgId === DEMO_ORG_ID) return DEMO_AUDIT_LOG.slice(0, limit);
      const { data, error } = await supabase
        .from("audit_log")
        .select("*")
        .eq("org_id", orgId!)
        .order("created_at", { ascending: false })
        .limit(limit);
      if (error) throw new Error(error.message);
      return data ?? [];
    },
    staleTime: 15_000,
  });
}

// ── Subscription / plan ───────────────────────────────────────────────────────

export function useSubscription(orgId: string | undefined) {
  return useQuery({
    queryKey: ["subscription", orgId],
    enabled: !!orgId,
    queryFn: async () => {
      if (orgId === DEMO_ORG_ID) return { plan: "pro_plus", status: "active", current_period_end: null };
      const { data, error } = await supabase
        .from("subscriptions")
        .select("*")
        .eq("org_id", orgId!)
        .maybeSingle();
      if (error || !data) return { plan: "free", status: "active", current_period_end: null };
      return data;
    },
    staleTime: 60_000,
  });
}

// ── Notifications ─────────────────────────────────────────────────────────────

export interface AppNotification {
  id: string;
  type: string;
  title: string;
  message: string;
  severity: string;
  read: boolean;
  link: string | null;
  created_at: string;
}

export function useNotifications(userId: string | undefined) {
  return useQuery({
    queryKey: ["notifications", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notifications")
        .select("id, type, title, message, severity, read, link, created_at")
        .eq("user_id", userId!)
        .order("created_at", { ascending: false })
        .limit(30);
      if (error) throw new Error(error.message);
      return (data ?? []) as AppNotification[];
    },
    refetchInterval: 30_000,
    staleTime: 15_000,
  });
}

export function useMarkNotificationsRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, id }: { userId: string; id?: string }) => {
      let query = supabase.from("notifications").update({ read: true }).eq("user_id", userId);
      if (id) query = query.eq("id", id);
      else query = query.eq("read", false);
      const { error } = await query;
      if (error) throw new Error(error.message);
    },
    onSuccess: (_d, { userId }) => qc.invalidateQueries({ queryKey: ["notifications", userId] }),
  });
}

export async function pushNotification(input: {
  orgId: string;
  userId: string;
  type: string;
  title: string;
  message: string;
  severity?: string;
  link?: string;
}) {
  await supabase
    .from("notifications")
    .insert({
      org_id: input.orgId,
      user_id: input.userId,
      type: input.type,
      title: input.title,
      message: input.message,
      severity: input.severity ?? "info",
      link: input.link ?? null,
    })
    .then(
      () => undefined,
      () => undefined,
    );
}

// ── Statement documents ───────────────────────────────────────────────────────

export interface StatementDocument {
  id: string;
  storage_path: string;
  doc_type: string;
  status: string;
  confidence_score: number | null;
  created_at: string;
}

export function useDocuments(orgId: string | undefined, limit = 30) {
  return useQuery({
    queryKey: ["documents", orgId, limit],
    enabled: !!orgId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("documents")
        .select("id,storage_path,doc_type,status,confidence_score,created_at")
        .eq("org_id", orgId!)
        .order("created_at", { ascending: false })
        .limit(limit);
      if (error) throw new Error(error.message);
      return (data ?? []) as StatementDocument[];
    },
    refetchInterval: 30_000,
    staleTime: 10_000,
  });
}

// ── Broker accounts ───────────────────────────────────────────────────────────

export interface BrokerInput {
  name: string;
  broker_name: string;
  currency: string;
  exchange: string;
  external_ref?: string | undefined;
}

export function useBrokerConnections(orgId: string | undefined) {
  return useQuery({
    queryKey: ["broker_connections", orgId],
    enabled: !!orgId,
    queryFn: async () => {
      if (orgId === DEMO_ORG_ID) return [
        { id: "demo-broker-1", name: "Meridian Growth Portfolio", broker_name: "Meridian Capital", currency: "PKR", exchange: "PSX", external_ref: "DEMO-PSX-001" },
        { id: "demo-broker-2", name: "SouthPort Core Account", broker_name: "SouthPort Securities", currency: "PKR", exchange: "PSX", external_ref: "DEMO-PSX-002" },
        { id: "demo-broker-3", name: "Crescent Dividend Account", broker_name: "Crescent Securities", currency: "PKR", exchange: "PSX", external_ref: "DEMO-PSX-003" },
      ];
      const { data, error } = await supabase
        .from("broker_accounts")
        .select("*")
        .eq("org_id", orgId!)
        .order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });
}

export function useConnectBroker() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ orgId, broker }: { orgId: string; broker: BrokerInput }) => {
      if (orgId === DEMO_ORG_ID) throw new Error("The guest demo is read-only. Create a workspace to connect a broker.");
      const { data, error } = await supabase
        .from("broker_accounts")
        .insert({
          org_id: orgId,
          name: broker.name,
          broker_name: broker.broker_name,
          currency: broker.currency,
          exchange: broker.exchange,
          external_ref: broker.external_ref ?? null,
        })
        .select()
        .single();
      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: (_d, { orgId }) => qc.invalidateQueries({ queryKey: ["broker_connections", orgId] }),
  });
}

export function useDeleteBroker() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, orgId }: { id: string; orgId: string }) => {
      if (orgId === DEMO_ORG_ID) throw new Error("The guest demo is read-only.");
      const { error } = await supabase
        .from("broker_accounts")
        .delete()
        .eq("id", id)
        .eq("org_id", orgId);
      if (error) throw new Error(error.message);
    },
    onSuccess: (_d, { orgId }) => qc.invalidateQueries({ queryKey: ["broker_connections", orgId] }),
  });
}

// ── Organisation ──────────────────────────────────────────────────────────────

export function useDeleteOrganization() {
  return useMutation({
    mutationFn: async ({ orgId }: { orgId: string }) => {
      const { error } = await supabase.rpc("delete_current_organization", { _org_id: orgId });
      if (error) throw new Error(error.message);
    },
  });
}

// ── Chat threads ──────────────────────────────────────────────────────────────

export function useChatThreads(userId: string | undefined) {
  return useQuery({
    queryKey: ["chat_threads", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("chat_threads")
        .select("id, title, created_at, updated_at")
        .eq("user_id", userId!)
        .order("updated_at", { ascending: false });
      if (error) throw new Error(error.message);
      return data ?? [];
    },
    staleTime: 10_000,
  });
}

export function useDeleteChatThread() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ threadId, userId }: { threadId: string; userId: string }) => {
      // Delete messages first (foreign key), then the thread
      const { error: msgErr } = await supabase
        .from("chat_messages")
        .delete()
        .eq("thread_id", threadId);
      if (msgErr) throw new Error(msgErr.message);

      const { error: threadErr } = await supabase
        .from("chat_threads")
        .delete()
        .eq("id", threadId)
        .eq("user_id", userId);
      if (threadErr) throw new Error(threadErr.message);
    },
    onSuccess: (_d, { userId }) => qc.invalidateQueries({ queryKey: ["chat_threads", userId] }),
  });
}

// ── AI usage (quota tracking) ─────────────────────────────────────────────────

export interface AiUsage30Days {
  credits_used_month: number;
  requests_month: number;
}

/** Code-defined monthly limits. The existing ai_usage table remains unchanged. */
export const AI_PLAN_MONTHLY_LIMITS: Record<string, number> = {
  free: 30,
  investor: 300,
  tax_pro: 1500,
  pro_plus: 3000,
  standard: 300,
  pro: 1500,
  enterprise: 3000,
};

export function useAiUsage30Days(userId: string | undefined, plan: string | undefined) {
  return useQuery({
    queryKey: ["ai_usage_30_days", userId, plan ?? "free"],
    enabled: !!userId,
    queryFn: async () => {
      const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
      const { data, error } = await supabase
        .from("ai_usage")
        .select("credits_used")
        .eq("user_id", userId!)
        // A plan transition starts a fresh allowance. Usage from a different
        // A prior plan trial must not consume the current plan.
        .eq("plan", plan ?? "free")
        .eq("status", "ok")
        .gte("created_at", since);
      if (error) return { credits_used_month: 0, requests_month: 0 } as AiUsage30Days;
      const credits_used_month = (data ?? []).reduce((s, r) => s + (r.credits_used ?? 0), 0);
      return { credits_used_month, requests_month: data?.length ?? 0 } as AiUsage30Days;
    },
    refetchInterval: 60_000,
    staleTime: 30_000,
  });
}

/** Number of statements uploaded in the last 30 days (plan metering). */
export function useMonthlyDocumentCount(orgId: string | undefined) {
  return useQuery({
    queryKey: ["documents_month", orgId],
    enabled: !!orgId,
    queryFn: async () => {
      const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
      const { count, error } = await supabase
        .from("documents")
        .select("id", { count: "exact", head: true })
        .eq("org_id", orgId!)
        .gte("created_at", since);
      if (error) throw new Error(`Could not load statement upload usage: ${error.message}`);
      return count ?? 0;
    },
    refetchInterval: 30_000,
    staleTime: 15_000,
  });
}

// ── Universal file import ─────────────────────────────────────────────────────

export function useUniversalImport() {
  return useMutation({
    mutationFn: async ({ file }: { file: File; orgId: string }) => {
      const isText =
        file.type.includes("text") || file.type.includes("csv") || file.name.endsWith(".csv");

      if (isText) return parseTextDocument(await file.text(), file.name);

      const reader = new FileReader();
      const base64 = await new Promise<string>((resolve) => {
        reader.onload = () => resolve((reader.result as string).split(",")[1] ?? "");
        reader.readAsDataURL(file);
      });
      return parseDocument(base64, file.type || "application/pdf", file.name);
    },
  });
}

// ── Agent Jobs ────────────────────────────────────────────────────────────────

import type { AgentJob, AgentApproval } from "./agent-queue";

export function useAgentJobs(orgId: string | undefined, limit = 50) {
  return useQuery({
    queryKey: ["agent_jobs", orgId],
    enabled: !!orgId,
    queryFn: async () => {
      if (orgId === DEMO_ORG_ID) return [] as AgentJob[];
      const { data, error } = await supabase
        .from("agent_jobs")
        .select("*")
        .eq("org_id", orgId!)
        .order("created_at", { ascending: false })
        .limit(limit);
      if (error) throw new Error(error.message);
      return (data ?? []) as AgentJob[];
    },
    refetchInterval: 10_000,
    staleTime: 5_000,
  });
}

export function usePendingApprovals(orgId: string | undefined) {
  return useQuery({
    queryKey: ["agent_approvals_pending", orgId],
    enabled: !!orgId,
    queryFn: async () => {
      if (orgId === DEMO_ORG_ID) return [] as AgentApproval[];
      const { data, error } = await supabase
        .from("agent_approvals")
        .select("*")
        .eq("org_id", orgId!)
        .eq("status", "pending")
        .order("created_at", { ascending: true });
      if (error) throw new Error(error.message);
      return (data ?? []) as AgentApproval[];
    },
    refetchInterval: 5_000,
    staleTime: 2_000,
  });
}

export function useDecideApproval() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      approvalId,
      decision,
      userId,
      orgId,
    }: {
      approvalId: string;
      decision: "approved" | "rejected" | "skipped";
      userId: string;
      orgId: string;
    }) => {
      const { data, error } = await supabase
        .from("agent_approvals")
        .update({
          status: decision,
          decided_by: userId,
          decided_at: new Date().toISOString(),
        } as never)
        .eq("id", approvalId)
        .eq("org_id", orgId)
        .eq("status", "pending")
        .select("id")
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) {
        throw new Error(
          "This approval has already been decided or is no longer available. Refresh the inbox.",
        );
      }
    },
    onSuccess: (_d, { orgId }) => {
      void qc.invalidateQueries({ queryKey: ["agent_approvals_pending", orgId] });
      void qc.invalidateQueries({ queryKey: ["audit_log", orgId] });
    },
  });
}

export function useRevertRun() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ runId, orgId }: { runId: string; orgId: string }) => {
      const { data, error } = await supabase.rpc("revert_run", { p_run_id: runId });
      if (error) throw new Error(error.message);
      return (data as number) ?? 0;
    },
    onSuccess: (_d, { orgId }) => {
      void qc.invalidateQueries({ queryKey: ["agent_jobs", orgId] });
      void qc.invalidateQueries({ queryKey: ["transactions", orgId] });
    },
  });
}

// ── Connected Sources ─────────────────────────────────────────────────────────

import type { ConnectedSource, SourceRules } from "./connected-sources";

export function useConnectedSources(orgId: string | undefined) {
  return useQuery({
    queryKey: ["connected_sources", orgId],
    enabled: !!orgId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("connected_sources")
        .select(
          "id,org_id,source_type,external_id,display_name,last_hash,watch_expiry,paused,rules,last_synced_at,created_at,updated_at",
        )
        .eq("org_id", orgId!)
        .order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []) as ConnectedSource[];
    },
    staleTime: 30_000,
  });
}

export function useUpdateSourceRules() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      sourceId,
      orgId,
      rules,
    }: {
      sourceId: string;
      orgId: string;
      rules: SourceRules;
    }) => {
      const { error } = await supabase
        .from("connected_sources")
        .update({ rules: rules as never, updated_at: new Date().toISOString() } as never)
        .eq("id", sourceId)
        .eq("org_id", orgId);
      if (error) throw new Error(error.message);
    },
    onSuccess: (_d, { orgId }) => qc.invalidateQueries({ queryKey: ["connected_sources", orgId] }),
  });
}

export function usePauseSource() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      sourceId,
      orgId,
      paused,
    }: {
      sourceId: string;
      orgId: string;
      paused: boolean;
    }) => {
      const { error } = await supabase
        .from("connected_sources")
        .update({ paused, updated_at: new Date().toISOString() } as never)
        .eq("id", sourceId)
        .eq("org_id", orgId);
      if (error) throw new Error(error.message);
    },
    onSuccess: (_d, { orgId }) => qc.invalidateQueries({ queryKey: ["connected_sources", orgId] }),
  });
}

export function useDeleteSource() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ sourceId, orgId }: { sourceId: string; orgId: string }) => {
      const { error } = await supabase
        .from("connected_sources")
        .delete()
        .eq("id", sourceId)
        .eq("org_id", orgId);
      if (error) throw new Error(error.message);
    },
    onSuccess: (_d, { orgId }) => qc.invalidateQueries({ queryKey: ["connected_sources", orgId] }),
  });
}

export function useOrgPolicyConfig(orgId: string | undefined) {
  return useQuery({
    queryKey: ["org_policy_config", orgId],
    enabled: !!orgId,
    queryFn: async () => {
      const { data } = await supabase
        .from("org_policy_config")
        .select("*")
        .eq("org_id", orgId!)
        .maybeSingle();
      return data;
    },
    staleTime: 60_000,
  });
}

export function useUpdateOrgPolicy() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ orgId, updates }: { orgId: string; updates: Record<string, unknown> }) => {
      const { error } = await supabase
        .from("org_policy_config")
        .update({ ...updates, updated_at: new Date().toISOString() } as never)
        .eq("org_id", orgId);
      if (error) throw new Error(error.message);
    },
    onSuccess: (_d, { orgId }) => qc.invalidateQueries({ queryKey: ["org_policy_config", orgId] }),
  });
}

export function useOrgFeatureFlags(orgId: string | undefined) {
  return useQuery({
    queryKey: ["org_feature_flags", orgId],
    enabled: !!orgId,
    queryFn: async () => {
      const { data } = await supabase
        .from("org_feature_flags")
        .select("*")
        .eq("org_id", orgId!)
        .maybeSingle();
      return data;
    },
    staleTime: 60_000,
  });
}


// ── AI Operations control plane ───────────────────────────────────────────────

export function useAiOperations(orgId: string | undefined) {
  return useQuery({
    queryKey: ["ai_operations", orgId],
    enabled: !!orgId,
    queryFn: () => fetchAgentOperations(orgId!),
    refetchInterval: 5_000,
    staleTime: 2_000,
  });
}
