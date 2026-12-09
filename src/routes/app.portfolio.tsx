import { brandText } from "@/lib/brand";
import { OperationsActionCenter } from "@/components/intelligence/OperationsActionCenter";
// ─── PSXL Mission Control Dashboard ────────────────────────────────────────
// "What is happening in my financial world right now?"
// Every number is deterministic. AI only explains.

import { ClientOnly, createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  ChevronRight,
  FileSearch,
  GitFork,
  Search,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { reveal, Panel } from "@/components/kit";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";
import { useTransactions, useReconciliationFlags } from "@/lib/data-hooks";
import { computeTax } from "@/lib/tax";
import {
  useHealthScore,
  usePortfolioSummary,
  usePriorities,
  useFinancialEvents,
  useFinancialInsights,
} from "@/lib/financial-intelligence-hooks";
import { PortfolioRiskSnapshot } from "@/components/portfolio/PortfolioRiskSnapshot";
import { PortfolioAnalyticsLab } from "@/components/portfolio/PortfolioAnalyticsLab";
import { PortfolioTaxReturns } from "@/components/portfolio/PortfolioTaxReturns";
import { useLedgerContext } from "@/lib/use-ledger-context";
import { currencyForExchange, exchangeInfo } from "@/lib/market-currency";
import { FinancialHealthScore } from "@/components/intelligence/FinancialHealthScore";
import { PriorityCard, PriorityCardSkeleton } from "@/components/intelligence/PriorityCard";
import {
  FinancialTimeline,
  generateTimelineFromTransactions,
} from "@/components/intelligence/FinancialTimeline";
import { InsightCard, InsightCardEmpty } from "@/components/intelligence/InsightCard";
import { useCommandBar } from "@/components/intelligence/AuditXCommandBar";
import type { InsightData } from "@/components/intelligence/InsightCard";
import type { EventSeverity } from "@/lib/financial-intelligence";
import { trackProductEvent } from "@/lib/product-analytics";

export const Route = createFileRoute("/app/portfolio")({
  component: MissionControl,
});

// ── Metric Card ───────────────────────────────────────────────────────────────

function MetricCard({
  label,
  value,
  sub,
  tone,
  i,
  askWhy,
  actionLabel,
  actionTo,
}: {
  label: string;
  value: string;
  sub: string;
  tone: "ok" | "bad" | "warn" | "info";
  i: number;
  askWhy?: string;
  actionLabel?: string;
  actionTo?: "/app/tax";
}) {
  const { setOpen } = useCommandBar();

  const toneColors = {
    ok: "var(--ok)",
    bad: "var(--bad)",
    warn: "var(--warn)",
    info: "var(--color-accent)",
  };

  return (
    <motion.div variants={reveal} custom={i} initial="hidden" animate="visible">
      <div
        className="group relative overflow-hidden rounded-xl bg-surface p-5 transition-shadow hover:shadow-md"
        style={{ border: "1px solid var(--hairline)" }}
      >
        <p className="text-xs font-medium" style={{ color: "var(--ink-2)" }}>
          {label}
        </p>
        <p className="tnum mt-2 text-2xl font-bold" style={{ color: "var(--color-text)" }}>
          {value}
        </p>
        <p className="mt-1 text-xs" style={{ color: "var(--ink-3)" }}>
          {sub}
        </p>
        {actionLabel && actionTo && (
          <Link to={actionTo} className="mt-3 inline-flex items-center gap-1 text-xs font-semibold" style={{ color: "var(--color-accent)" }}>
            {actionLabel} <ArrowRight size={12} />
          </Link>
        )}
      </div>
    </motion.div>
  );
}

// ── brandText("{{brand}} Found Something") ─────────────────────────────────────────────────

function FoundSomethingSection({
  insights,
  flags,
  currency,
}: {
  insights: ReturnType<typeof useFinancialInsights>["data"];
  flags: ReturnType<typeof useReconciliationFlags>["data"];
  currency: string;
}) {
  // Build insight data from real sources
  const insightData: InsightData[] = [];

  // Convert DB financial insights
  for (const ins of (insights ?? []).slice(0, 3)) {
    insightData.push({
      id: ins.id,
      type: ins.insight_type,
      severity: ins.severity as EventSeverity,
      title: ins.title,
      summary: ins.summary,
      confidence: ins.confidence,
      evidenceCount: (ins.evidence_ids ?? []).length,
      actionLabel: "Investigate",
      actionLink: "/app/investigations",
      secondaryActionLabel: "View Evidence",
      secondaryActionLink: "/app/reconciliation",
    });
  }

  // Synthesize from reconciliation flags when no DB insights yet
  if (insightData.length === 0 && (flags ?? []).length > 0) {
    const criticalFlags = (flags ?? []).filter((f) => f.severity === "bad");
    const warnFlags = (flags ?? []).filter((f) => f.severity === "warn");

    if (criticalFlags.length > 0) {
      const totalImpact = criticalFlags.reduce(
        (s, f) => s + Math.abs((f.actual ?? 0) - (f.expected ?? 0)),
        0,
      );
      insightData.push({
        id: "synth-critical",
        type: "FEE_DISCREPANCY",
        severity: "CRITICAL",
        title: `${criticalFlags.length} Critical Reconciliation Flag${criticalFlags.length > 1 ? "s" : ""}`,
        summary:
          criticalFlags[0]?.description ??
          "Critical data integrity issues detected requiring immediate review.",
        confidence: 0.95,
        financialImpact: totalImpact,
        currency,
        evidenceCount: criticalFlags.length,
        actionLabel: "Investigate",
        actionLink: "/app/investigations",
        secondaryActionLabel: "View Flags",
        secondaryActionLink: "/app/reconciliation",
      });
    }

    if (warnFlags.length > 0) {
      insightData.push({
        id: "synth-warn",
        type: "ANOMALY_DETECTED",
        severity: "HIGH",
        title: `${warnFlags.length} Potential Discrepanc${warnFlags.length > 1 ? "ies" : "y"} Detected`,
        summary: `${brandText("{{brand}} identified")} ${warnFlags.length} transactions with reconciliation warnings that may affect your financial records.`,
        confidence: 0.88,
        evidenceCount: warnFlags.length,
        actionLabel: "Review",
        actionLink: "/app/reconciliation",
      });
    }
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div
            className="flex size-8 items-center justify-center rounded-lg"
            style={{ background: "var(--accent-10)" }}
          >
            <Sparkles size={15} style={{ color: "var(--color-accent)" }} />
          </div>
          <div>
            <h2 className="text-sm font-bold">{brandText("{{brand}} Found Something")}</h2>
            <p className="text-xs" style={{ color: "var(--ink-3)" }}>
              Proactively surfaced findings from your financial data
            </p>
          </div>
        </div>
        <Link
          to="/app/insights"
          className="flex items-center gap-1 text-xs font-semibold"
          style={{ color: "var(--color-accent)" }}
        >
          All insights <ChevronRight size={13} />
        </Link>
      </div>
      {insightData.length === 0 ? (
        <InsightCardEmpty />
      ) : (
        <div className="space-y-3">
          {insightData.map((ins, i) => (
            <InsightCard key={ins.id} insight={ins} index={i} />
          ))}
        </div>
      )}
    </div>
  );
}

// ── Main Component ─────────────────────────────────────────────────────────────

export function MissionControl() {
  const { profile } = useAuth();
  const { jurisdiction: detectedJurisdiction, currency: ledgerCurrency } = useLedgerContext();
  const [savedCustomTaxRules, setSavedCustomTaxRules] = useState<{ short: number; long: number; days: number; country: string } | null>(null);

  useEffect(() => {
    if (!profile?.org_id) {
      setSavedCustomTaxRules(null);
      return;
    }
    let cancelled = false;
    void supabase
      .from("tax_profiles")
      .select("cgt_rules")
      .eq("org_id", profile.org_id)
      .eq("jurisdiction", "CUSTOM")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error || !data?.cgt_rules) {
          setSavedCustomTaxRules(null);
          return;
        }
        const rules = data.cgt_rules as Record<string, unknown>;
        const short = Number(rules.short_term_rate_percent);
        const long = Number(rules.long_term_rate_percent);
        const days = Number(rules.long_term_days);
        const country = typeof rules.tax_residence_country === "string" ? rules.tax_residence_country.trim() : "";
        setSavedCustomTaxRules(
          Number.isFinite(short) && Number.isFinite(long) && Number.isInteger(days) &&
          short >= 0 && short <= 100 && long >= 0 && long <= 100 && days >= 1 && country.length > 0
            ? { short, long, days, country }
            : null,
        );
      });
    return () => { cancelled = true; };
  }, [profile?.org_id]);

  const {
    data: transactions = [],
    isLoading: txLoading,
    isReady: transactionsReady,
  } = useTransactions(profile?.org_id);
  const { data: flags = [] } = useReconciliationFlags(profile?.org_id);

  const currentYear = String(new Date().getFullYear());
  const { score, isLoading: scoreLoading } = useHealthScore();
  const { summary, isLoading: summaryLoading } = usePortfolioSummary();
  const currency = summary?.currency ?? ledgerCurrency;
  const { priorities, isLoading: prioritiesLoading } = usePriorities();
  const { data: events = [], isLoading: eventsLoading } = useFinancialEvents(30);
  const { data: insights = [] } = useFinancialInsights(5);

  useEffect(() => {
    if (!profile?.org_id || !transactionsReady) return;
    const key = `psxl.analytics.overview.${profile.org_id}`;
    if (window.sessionStorage.getItem(key) === "1") return;
    window.sessionStorage.setItem(key, "1");
    void trackProductEvent("portfolio_viewed", { has_records: transactions.length > 0 }, profile.org_id);
    if (transactions.length > 0) {
      void trackProductEvent("pnl_report_viewed", { source: "portfolio" }, profile.org_id);
    }
  }, [profile?.org_id, transactions.length, transactionsReady]);

  const reportingTransactions = transactions.filter((tx) => (tx.currency ?? currencyForExchange(tx.exchange)) === currency);
  const reportingExchangeCounts = new Map<string, number>();
  for (const tx of reportingTransactions) reportingExchangeCounts.set(tx.exchange, (reportingExchangeCounts.get(tx.exchange) ?? 0) + 1);
  const reportingExchange = [...reportingExchangeCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const reportingVenue = exchangeInfo(reportingExchange);
  const reportingJurisdiction = reportingExchange === "PSX" || reportingVenue?.country === "Pakistan" ? "PSX" : reportingExchange === "NSE" || reportingVenue?.country === "India" ? "NSE" : "CUSTOM";
  const tax = computeTax(reportingTransactions, {
    jurisdiction: reportingJurisdiction,
    filerStatus: "Filer",
    taxYear: currentYear,
    customShortTermRate: (savedCustomTaxRules?.short ?? 0) / 100,
    customLongTermRate: (savedCustomTaxRules?.long ?? 0) / 100,
    customLongTermDays: savedCustomTaxRules?.days ?? 365,
  });
  const taxProfileNeeded = reportingJurisdiction === "CUSTOM" && !savedCustomTaxRules;
  const unreconciledCount = transactions.filter((t) => t.status === "needs_review").length;

  const totalPortfolioValue = summary?.totalValue ?? 0;

  // Preserve every FIFO match as its own observation. Grouping by sale date
  // hides multiple matched lots from the same disposal and can collapse a
  // portfolio with a small number of sales into a single plotted point.
  const pnlData = tax.lots
    .filter((lot) => lot.sellDate && Number.isFinite(Number(lot.gain)))
    .slice()
    .sort((a, b) =>
      a.sellDate.localeCompare(b.sellDate) ||
      a.ticker.localeCompare(b.ticker) ||
      a.buyDate.localeCompare(b.buyDate),
    )
    .reduce<{ date: string; value: number; ticker: string; quantity: number }[]>((acc, lot) => {
      const previous = acc[acc.length - 1]?.value ?? 0;
      acc.push({
        date: lot.sellDate.slice(0, 10),
        value: Math.round(previous + Number(lot.gain)),
        ticker: lot.ticker,
        quantity: lot.quantity,
      });
      return acc;
    }, []);
  if (pnlData.length > 0) pnlData.unshift({ date: "Start", value: 0, ticker: "Opening balance", quantity: 0 });

  // Timeline entries — use DB events if available, else synthesize
  const timelineEntries =
    events.length > 0
      ? events.map((e) => ({
          id: e.id,
          date: e.created_at,
          isToday: new Date(e.created_at).toDateString() === new Date().toDateString(),
          isYesterday:
            new Date(e.created_at).toDateString() ===
            new Date(Date.now() - 86400000).toDateString(),
          severity: e.severity as EventSeverity,
          title: e.title,
          description: e.description,
          confidence: e.confidence,
          eventType: e.event_type,
          actionLabel: "View details",
          actionLink: "/app/timeline",
        }))
      : generateTimelineFromTransactions(transactions, flags, currency);

  const fmt = (n: number) => n.toLocaleString("en-PK", { maximumFractionDigits: 0 });

  const actionChartData = ["BUY", "SELL", "DIV"].map((action) => ({
    action,
    count: transactions.filter((transaction) => transaction.action === action).length,
  }));
  const quantityBuckets = [
    { range: "1–10", min: 1, max: 10 },
    { range: "11–50", min: 11, max: 50 },
    { range: "51–100", min: 51, max: 100 },
    { range: "101–500", min: 101, max: 500 },
    { range: "500+", min: 501, max: Number.POSITIVE_INFINITY },
  ].map((bucket) => ({
    range: bucket.range,
    count: transactions.filter((transaction) => {
      const quantity = Number(transaction.quantity) || 0;
      return quantity >= bucket.min && quantity <= bucket.max;
    }).length,
  }));
  const tickerActivity = Object.entries(
    transactions.reduce<Record<string, number>>((counts, transaction) => {
      const ticker = transaction.ticker || "Other";
      counts[ticker] = (counts[ticker] ?? 0) + 1;
      return counts;
    }, {}),
  )
    .map(([ticker, count]) => ({ ticker, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  // Do not interpret auth/profile hydration as an empty ledger. The empty state
  // is valid only after the first organization-scoped fetch has completed.
  if (!transactionsReady) {
    return (
      <div className="mx-auto w-full max-w-[1440px] space-y-5 p-3 sm:p-6">
        <div className="h-10 w-64 animate-pulse rounded-lg bg-surface" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((item) => (
            <div key={item} className="h-32 animate-pulse rounded-xl bg-surface" />
          ))}
        </div>
        <div className="h-[420px] animate-pulse rounded-xl bg-surface" />
      </div>
    );
  }

  if (!txLoading && transactionsReady && transactions.length === 0) {
    return (
      <div className="mx-auto flex min-h-[80vh] w-full max-w-3xl items-center justify-center p-6">
        <div className="w-full rounded-3xl p-6 text-left sm:p-8" style={{ background: "var(--surface)", border: "1px solid var(--hairline)", boxShadow: "var(--shadow-card)" }}>
          <div className="flex size-14 items-center justify-center rounded-2xl" style={{ background: "var(--accent-8)" }}>
            <BarChart3 size={28} style={{ color: "var(--color-accent)" }} />
          </div>
          <p className="mt-6 text-xs font-semibold uppercase tracking-[0.16em]" style={{ color: "var(--color-accent)" }}>Your first value in minutes</p>
          <h1 className="mt-2 text-2xl font-bold" style={{ fontFamily: "var(--font-heading)" }}>Portfolio Intelligence without rebuilding a spreadsheet.</h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed" style={{ color: "var(--ink-2)" }}>
            Start with one recent trade. PSXL will immediately turn it into a clean ledger and show the foundations of holdings, costs, and performance. Add your full history later.
          </p>
          <div className="mt-7 grid gap-3 sm:grid-cols-3">
            <Link to="/app/ledger" className="rounded-2xl p-4 transition-transform hover:-translate-y-0.5" style={{ background: "var(--color-accent)", color: "var(--accent-fg)" }}>
              <p className="text-sm font-semibold">1. Add one trade</p><p className="mt-1 text-xs opacity-80">Quick entry, no setup maze.</p>
            </Link>
            <Link to="/app/ledger" className="rounded-2xl p-4" style={{ border: "1px solid var(--hairline)" }}>
              <p className="text-sm font-semibold">2. Import a file</p><p className="mt-1 text-xs" style={{ color: "var(--ink-3)" }}>Bring a CSV or Excel statement.</p>
            </Link>
            <Link to="/demo" className="rounded-2xl p-4" style={{ border: "1px solid var(--hairline)" }}>
              <p className="text-sm font-semibold">3. Explore sample data</p><p className="mt-1 text-xs" style={{ color: "var(--ink-3)" }}>See the finished workflow first.</p>
            </Link>
          </div>
          <p className="mt-6 text-xs" style={{ color: "var(--ink-3)" }}>PSXL is a record-keeping and analytics product, not investment advice.</p>
        </div>
      </div>
    );
  }

  return (
    <ClientOnly fallback={<div className="mx-auto w-full max-w-[1440px] p-6"><div className="h-[70vh] animate-pulse rounded-xl bg-surface" /></div>}>
    <div className="mx-auto w-full max-w-[1440px] space-y-5 p-3 sm:space-y-6 sm:p-6">
      {/* Header Section */}
      <div className="overview-hero flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1
            style={{
              fontFamily: "var(--font-heading)",
              fontSize: "1.75rem",
              color: "var(--color-text)",
            }}
          >
            Portfolio Intelligence
          </h1>
          <p
            className="mt-1 text-sm"
            style={{ color: "var(--ink-2)" }}
          >
            Your holdings, trading activity and financial records
          </p>
        </div>

      </div>

      <ClientOnly fallback={<div className="h-28 animate-pulse rounded-xl bg-surface" />}>
          <OperationsActionCenter />
        </ClientOnly>

      {/* Key Metrics Grid */}
      <div
        className="rounded-xl bg-surface p-4 sm:p-6"
        style={{ border: "1px solid var(--hairline)" }}
      >
        <div className="mb-4">
          <h2 className="text-sm font-bold">Key Metrics</h2>
          <p className="text-xs" style={{ color: "var(--ink-3)" }}>
            Live portfolio valuation and performance
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard
            label="Recorded Cost Basis"
            value={summaryLoading ? "—" : `${currency} ${fmt(totalPortfolioValue)}`}
            sub="Remaining position cost basis"
            tone="info"
            i={0}
            askWhy="Why did my portfolio value change?"
          />
          <MetricCard
            label="Realized Gains YTD"
            value={summaryLoading ? "—" : `${currency} ${fmt(summary?.realizedGains ?? 0)}`}
            sub="FIFO lot matching"
            tone={(summary?.realizedGains ?? 0) >= 0 ? "ok" : "bad"}
            i={1}
            askWhy="Why did my realized gains change?"
          />
          <MetricCard
            label="Unrealized P&L"
            value={summaryLoading ? "—" : "Not priced"}
            sub="Requires a verified quote source"
            tone="info"
            i={2}
            askWhy="Why did my unrealized gains change?"
          />
          <MetricCard
            label="Estimated Tax Liability"
            value={taxProfileNeeded ? "Tax profile needed" : `${currency} ${fmt(tax.estimatedTaxDue)}`}
            sub={taxProfileNeeded ? "Select your tax residence in Tax Center" : reportingJurisdiction === "CUSTOM" ? `Using your saved ${savedCustomTaxRules?.country} custom rates · indicative only` : `Indicative FIFO estimate · ${reportingJurisdiction}; confirm tax residence`}
            tone="warn"
            i={3}
            askWhy="Why did my estimated tax change?"
            actionLabel={taxProfileNeeded ? "Set up tax profile" : undefined}
            actionTo={taxProfileNeeded ? "/app/tax" : undefined}
          />
        </div>
      </div>


      {/* AVMIRS-inspired, ledger-derived analytics suite */}
      <ClientOnly fallback={<div className="h-96 rounded-xl bg-surface animate-pulse" style={{ border: "1px solid var(--hairline)" }} />}>
        <PortfolioAnalyticsLab transactions={transactions} currency={currency} />
      </ClientOnly>

      <PortfolioTaxReturns transactions={transactions} isLoading={txLoading} />

      <section className="grid gap-4 lg:grid-cols-2" aria-label="Ledger analytics">
        <div className="rounded-2xl p-5 sm:p-6" style={{ background: "var(--surface)", border: "1px solid var(--hairline)", boxShadow: "0 10px 30px rgba(0,0,0,.045)" }}>
          <div className="mb-4">
            <p className="text-sm font-bold">Trade activity</p>
            <p className="text-xs" style={{ color: "var(--ink-3)" }}>Ledger transactions by action type</p>
          </div>
          {transactions.length > 0 ? (
            <ResponsiveContainer width="100%" height={260} debounce={80}>
              <BarChart data={actionChartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid stroke="var(--hairline)" vertical={false} strokeDasharray="3 5" />
                <XAxis dataKey="action" tick={{ fontSize: 11, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} />
                <Tooltip cursor={{ stroke: "var(--ink-3)", strokeOpacity: 0.55, strokeDasharray: "4 4" }} contentStyle={{ backgroundColor: "var(--color-sheet)", color: "var(--color-text)", border: "1px solid var(--hairline)", borderRadius: 12, fontSize: 12, padding: "10px 14px", boxShadow: "0 8px 28px rgba(0,0,0,.16)", opacity: 1 }} labelStyle={{ color: "var(--color-text)", fontWeight: 700, marginBottom: 6 }} itemStyle={{ color: "var(--ink-2)", fontWeight: 500 }} />
                <Bar dataKey="count" name="Transactions" fill="var(--chart-1)" radius={[6, 6, 0, 0]} minPointSize={2} isAnimationActive animationBegin={80} animationDuration={850} animationEasing="ease-out" activeBar={{ fill: "var(--color-accent)", stroke: "var(--color-text)", strokeWidth: 1 }} />
              </BarChart>
            </ResponsiveContainer>
          ) : <p className="flex h-[220px] items-center justify-center text-xs" style={{ color: "var(--ink-3)" }}>No transactions to chart yet.</p>}
        </div>
        <div className="rounded-2xl p-5 sm:p-6" style={{ background: "var(--surface)", border: "1px solid var(--hairline)", boxShadow: "0 10px 30px rgba(0,0,0,.045)" }}>
          <div className="mb-4">
            <p className="text-sm font-bold">Trade-size histogram</p>
            <p className="text-xs" style={{ color: "var(--ink-3)" }}>Distribution by recorded share quantity</p>
          </div>
          {transactions.length > 0 ? (
            <ResponsiveContainer width="100%" height={260} debounce={80}>
              <BarChart data={quantityBuckets} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid stroke="var(--hairline)" vertical={false} />
                <XAxis dataKey="range" tick={{ fontSize: 10, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} />
                <Tooltip cursor={{ stroke: "var(--ink-3)", strokeOpacity: 0.55, strokeDasharray: "4 4" }} contentStyle={{ backgroundColor: "var(--color-sheet)", color: "var(--color-text)", border: "1px solid var(--hairline)", borderRadius: 12, fontSize: 12, padding: "10px 14px", boxShadow: "0 8px 28px rgba(0,0,0,.16)", opacity: 1 }} labelStyle={{ color: "var(--color-text)", fontWeight: 700, marginBottom: 6 }} itemStyle={{ color: "var(--ink-2)", fontWeight: 500 }} />
                <Bar dataKey="count" name="Transactions" fill="var(--chart-2)" radius={[6, 6, 0, 0]} minPointSize={2} isAnimationActive animationBegin={80} animationDuration={850} animationEasing="ease-out" activeBar={{ fill: "var(--color-accent)", stroke: "var(--color-text)", strokeWidth: 1 }} />
              </BarChart>
            </ResponsiveContainer>
          ) : <p className="flex h-[220px] items-center justify-center text-xs" style={{ color: "var(--ink-3)" }}>No transaction sizes available yet.</p>}
        </div>
        <div className="rounded-2xl p-5 lg:col-span-2" style={{ background: "var(--surface)", border: "1px solid var(--hairline)" }}>
          <div className="mb-4">
            <p className="text-sm font-bold">Ticker activity blocks</p>
            <p className="text-xs" style={{ color: "var(--ink-3)" }}>Your most active ledger symbols</p>
          </div>
          {tickerActivity.length > 0 ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {tickerActivity.map((item, index) => (
                <div key={item.ticker} className="flex min-h-20 flex-col justify-between rounded-xl p-3"
                  style={{ background: index % 2 === 0 ? "var(--accent-10)" : "var(--color-login-bg)", border: "1px solid var(--hairline)" }}>
                  <span className="truncate text-xs font-semibold">{item.ticker}</span>
                  <span className="tnum text-xl font-bold">{item.count.toLocaleString()}</span>
                  <span className="text-[10px]" style={{ color: "var(--ink-3)" }}>transactions</span>
                </div>
              ))}
            </div>
          ) : <p className="flex h-20 items-center justify-center text-xs" style={{ color: "var(--ink-3)" }}>Ticker blocks appear when transactions are recorded.</p>}
        </div>
      </section>

      {/* Two-column layout */}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px] xl:gap-6">
        {/* Left column - Main charts and insights */}
        <div className="min-w-0 space-y-5">
          {/* P&L Chart */}
          {pnlData.length > 0 && (
            <div
              className="rounded-2xl bg-surface p-5 sm:p-6"
              style={{ border: "1px solid var(--hairline)" }}
            >
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-sm font-bold">Cumulative Realized P&L</p>
                  <p className="text-xs" style={{ color: "var(--ink-3)" }}>
                    {currency} · YTD {currentYear} · FIFO lot matching · by realization date
                  </p>
                </div>
                <TrendingUp size={16} style={{ color: "var(--color-accent)" }} />
              </div>
              <ResponsiveContainer width="100%" height={250} debounce={80}>
                <AreaChart data={pnlData} margin={{ top: 5, right: 5, bottom: 0, left: 0 }}>
                  <defs>
                    <linearGradient id="pnlGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--chart-1)" stopOpacity={0.15} />
                      <stop offset="95%" stopColor="var(--chart-1)" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <XAxis
                    dataKey="date"
                    tickFormatter={(value, index) => value === "Start" ? "Start" : index > 0 && pnlData[index - 1]?.date === value ? "" : String(value).slice(5)}
                    interval="preserveStartEnd"
                    minTickGap={28}
                    tick={{ fontSize: 11, fill: "var(--ink-3)" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "var(--ink-3)" }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
                  />
                  <Tooltip
                    formatter={(v: number) => [`${currency} ${fmt(v)}`, "Realized P&L"]}
                    cursor={{ stroke: "var(--ink-3)", strokeOpacity: 0.55, strokeDasharray: "4 4" }}
                    contentStyle={{
                      backgroundColor: "var(--color-sheet)",
                      color: "var(--color-text)",
                      fontSize: 12,
                      borderRadius: 12,
                      border: "1px solid var(--hairline)",
                      padding: "10px 14px",
                      boxShadow: "0 8px 28px rgba(0,0,0,.2)",
                      opacity: 1,
                    }}
                    labelStyle={{ color: "var(--color-text)", fontWeight: 700, marginBottom: 6 }}
                    itemStyle={{ color: "var(--ink-2)", fontWeight: 500 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke="var(--chart-1)"
                    strokeWidth={2}
                    fill="url(#pnlGrad)"
                    dot={{ r: 3, fill: "var(--chart-1)", strokeWidth: 0 }}
                    activeDot={{ r: 6, stroke: "var(--color-sheet)", strokeWidth: 2 }}
                    isAnimationActive
                    animationBegin={80}
                    animationDuration={1100}
                    animationEasing="ease-out"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* PSXL Found Something */}
          <FoundSomethingSection insights={insights} flags={flags} currency={currency} />

          {/* Financial Timeline */}
          <div
            className="rounded-2xl bg-surface p-5 sm:p-6"
            style={{ border: "1px solid var(--hairline)" }}
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold">Financial Timeline</h2>
                <p className="text-xs" style={{ color: "var(--ink-3)" }}>
                  Meaningful financial events — automatically recorded
                </p>
              </div>
              <Link
                to="/app/timeline"
                className="flex items-center gap-1 text-xs font-semibold"
                style={{ color: "var(--color-accent)" }}
              >
                Full timeline <ChevronRight size={13} />
              </Link>
            </div>
            <FinancialTimeline
              entries={timelineEntries.slice(0, 8)}
              isLoading={eventsLoading && transactions.length === 0}
            />
          </div>
        </div>

        {/* Right column - Sidebar widgets */}
        <div className="min-w-0 space-y-5">
          {/* Health Score */}
          <div
            className="rounded-xl bg-surface p-6"
            style={{ border: "1px solid var(--hairline)" }}
          >
            <FinancialHealthScore score={score} isLoading={scoreLoading} />
          </div>

          {/* Portfolio concentration snapshot */}
          <PortfolioRiskSnapshot positions={summary?.tickerBreakdown ?? []} currency={currency} />

          {/* Secondary Metrics */}
          <div
            className="rounded-xl bg-surface p-6"
            style={{ border: "1px solid var(--hairline)" }}
          >
            <div className="mb-4">
              <p className="text-sm font-bold">Data Quality</p>
              <p className="text-xs" style={{ color: "var(--ink-3)" }}>
                Ledger health and reconciliation status
              </p>
            </div>
            <div className="space-y-3">
              <MetricCard
                label="Unreconciled Items"
                value={String(unreconciledCount)}
                sub={unreconciledCount > 0 ? "Requires review" : "All matched"}
                tone={unreconciledCount > 0 ? "warn" : "ok"}
                i={0}
                askWhy="Why are these transactions unreconciled?"
              />
              <MetricCard
                label="Total Transactions"
                value={String(transactions.length)}
                sub="In your ledger"
                tone="info"
                i={1}
              />
              <MetricCard
                label="Open Flags"
                value={String(flags.length)}
                sub={flags.length > 0 ? "Need attention" : "Clean book"}
                tone={flags.length > 0 ? "warn" : "ok"}
                i={2}
              />
            </div>
          </div>

          {/* Priorities */}
          {(priorities.length > 0 || prioritiesLoading) && (
            <div
              className="rounded-xl bg-surface p-6"
              style={{ border: "1px solid var(--hairline)" }}
            >
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold">Requires Attention</p>
                  <p className="text-xs" style={{ color: "var(--ink-3)" }}>
                    Priority issues
                  </p>
                </div>
                <Link
                  to="/app/reconciliation"
                  className="flex items-center gap-1 text-xs font-semibold"
                  style={{ color: "var(--color-accent)" }}
                >
                  All <ChevronRight size={13} />
                </Link>
              </div>
              <div className="space-y-3">
                {prioritiesLoading
                  ? [0, 1].map((i) => <PriorityCardSkeleton key={i} />)
                  : priorities.slice(0, 2).map((p) => <PriorityCard key={p.id} priority={p} />)}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
    </ClientOnly>
  );
}
