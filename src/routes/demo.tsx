import { ClientOnly, createFileRoute, Link, useRouterState } from "@tanstack/react-router";
import type { ComponentType } from "react";
import { useState } from "react";
import { AppShell } from "@/components/app/AppShell";
import { AuthProvider } from "@/lib/auth-context";
import { MissionControl } from "./app.portfolio";
import { MarketOverviewPage } from "./app.overview";
import { Ledger } from "./app.ledger";
import { Reconciliation } from "./app.reconciliation";
import { TaxCenter } from "./app.tax";
import { FinancialTimelinePage } from "./app.timeline";
import { ActivityFeed } from "./app.activity";
import { AgentPage } from "./app.agent";
import { AuditTrail } from "./app.audit-trail";
import { BrokerDesk } from "./app.broker-desk";
import { InsightsPage } from "./app.insights";
import { IntegrationsPage } from "./app.integrations";
import { Investigations } from "./app.investigations";
import { InvestorIntelligence } from "./app.investor-intelligence";
import { FinancialWorld } from "./app.financial-world";
import { OperationsRoute } from "./app.operations";
import { ReviewInbox } from "./app.review";
import { DataSources } from "./app.sources";
import { MarketTerminalPage } from "./app.market";
import { MarketAnalysisPage } from "./app.market-analysis";
import { MarketDistributionPage } from "./app.market-distribution";
import { MarketIntelligencePage } from "./app.market-intelligence";
import { PredictionsPage } from "./app.predictions";
import { QuantitativeLabPage } from "./app.quantitative-lab";
import { CompaniesDirectoryPage } from "./app.companies";
import { ChartWorkspace } from "@/components/market/ChartWorkspace";
import { getDemoHistoricalSeries, getDemoQuote } from "@/lib/market/hooks";
import { findPsxCompany } from "@/lib/market";
import type { ChartRange } from "@/lib/market/types";

export const Route = createFileRoute("/demo")({
  head: () => ({
    meta: [
      { title: "PSXL Demo Workspace — Fictitious Ledger Data" },
      { name: "description", content: "Explore the original PSXL workspace with safe, fictitious data." },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: DemoWorkspace,
});

function ParserDemo() {
  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6 lg:p-10">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Ask PSXL</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Your financial copilot</h1>
        <p className="mt-2 text-sm text-muted-foreground">This read-only demo shows the original workspace without sending prompts or changing any records.</p>
      </div>
      <div className="rounded-2xl border bg-surface p-6" style={{ borderColor: "var(--hairline)" }}>
        <p className="text-sm font-medium">Try asking about your ledger</p>
        <div className="mt-4 rounded-xl border px-4 py-3 text-sm text-muted-foreground" style={{ borderColor: "var(--hairline)" }}>
          Example: “Which PSX trades need my attention this week?”
        </div>
        <p className="mt-4 text-xs text-muted-foreground">Demo responses are disabled. Connect your own workspace to use Ask PSXL.</p>
      </div>
    </div>
  );
}

function DemoCompanyDetail() {
  const search = useRouterState().location.search;
  const params = new URLSearchParams(search);
  const symbol = (params.get("symbol") ?? "HBL").toUpperCase();
  const company = findPsxCompany(symbol);
  const quote = getDemoQuote(symbol);
  const [range, setRange] = useState<ChartRange>("1y");
  const history = getDemoHistoricalSeries(symbol, range);

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-5 p-4 sm:p-6">
      <div>
        <a href="/demo?view=companies" className="text-xs font-medium" style={{ color: "var(--color-accent)" }}>← Company directory</a>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em]" style={{ color: "var(--ink-3)" }}>PSX company profile · demo data</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight">{company?.name ?? symbol}</h1>
            <p className="mt-1 text-sm" style={{ color: "var(--ink-3)" }}>{symbol} · {company?.sector ?? "PSX listed company"} · Pakistan Stock Exchange</p>
          </div>
          <div className="text-right">
            <p className="text-2xl font-semibold tabular-nums">{quote.price.toLocaleString("en-PK", { maximumFractionDigits: 2 })} PKR</p>
            <p className="mt-1 text-sm tabular-nums" style={{ color: quote.changePercent >= 0 ? "var(--ok)" : "var(--bad)" }}>
              {quote.changePercent > 0 ? "+" : ""}{quote.changePercent.toFixed(2)}% · illustrative change
            </p>
          </div>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Previous close", quote.previousClose?.toLocaleString("en-PK", { maximumFractionDigits: 2 }) + " PKR"],
          ["Session high", quote.sessionHigh?.toLocaleString("en-PK", { maximumFractionDigits: 2 }) + " PKR"],
          ["Session low", quote.sessionLow?.toLocaleString("en-PK", { maximumFractionDigits: 2 }) + " PKR"],
          ["Volume", quote.volume?.toLocaleString("en-US") + " shares"],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border p-4" style={{ borderColor: "var(--hairline)", background: "var(--surface)" }}>
            <p className="text-xs" style={{ color: "var(--ink-3)" }}>{label}</p>
            <p className="mt-2 text-lg font-semibold tabular-nums">{value}</p>
          </div>
        ))}
      </div>
      <div className="rounded-xl border p-3 sm:p-5" style={{ borderColor: "var(--hairline)", background: "var(--surface)" }}>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold">Illustrative price history</h2>
          <span className="text-[10px] uppercase tracking-wider" style={{ color: "var(--ink-3)" }}>Fictitious data</span>
        </div>
        <ChartWorkspace points={history.points} bars={history.bars} range={range} onRange={setRange} height={360} loading={false} error={null} />
      </div>
      <p className="text-xs" style={{ color: "var(--ink-3)" }}>All prices, volumes and historical points on this guest profile are generated sample values, not published exchange quotes.</p>
    </div>
  );
}

function DemoContent() {
  const search = useRouterState().location.search;
  const view = new URLSearchParams(search).get("view") ?? "overview";
  const pages: Record<string, ComponentType> = {
    overview: MarketOverviewPage,
    market: MarketTerminalPage,
    "market-analysis": MarketAnalysisPage,
    "market-distribution": MarketDistributionPage,
    "market-intelligence": MarketIntelligencePage,
    predictions: PredictionsPage,
    "quantitative-lab": QuantitativeLabPage,
    companies: CompaniesDirectoryPage,
    portfolio: MissionControl,
    ledger: Ledger,
    reconciliation: Reconciliation,
    tax: TaxCenter,
    timeline: FinancialTimelinePage,
    activity: ActivityFeed,
    agent: AgentPage,
    "audit-trail": AuditTrail,
    "broker-desk": BrokerDesk,
    insights: InsightsPage,
    integrations: IntegrationsPage,
    investigations: Investigations,
    "financial-world": FinancialWorld,
    "investor-intelligence": InvestorIntelligence,
    operations: OperationsRoute,
    review: ReviewInbox,
    sources: DataSources,
  };
  if (view === "parser") return <ParserDemo />;
  if (view === "company") return <DemoCompanyDetail />;
  const Page = pages[view];
  if (!Page) {
    return (
      <div className="mx-auto max-w-3xl p-8">
        <h1 className="text-xl font-semibold">Demo page unavailable</h1>
        <p className="mt-2 text-sm text-muted-foreground">This workspace page is not part of the public demo.</p>
      </div>
    );
  }
  return <Page />;
}

function DemoWorkspace() {
  return (
    <AuthProvider demo>
      <ClientOnly fallback={<div className="flex min-h-screen items-center justify-center text-sm" style={{ color: "var(--ink-3)" }}>Loading demo workspace…</div>}>
      <AppShell>
        <div className="flex min-w-0 items-center justify-between gap-3 border-b px-4 py-2.5 sm:px-6" style={{ borderColor: "var(--hairline)", background: "var(--surface)" }}>
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="rounded-md px-2 py-1 text-[9px] font-bold tracking-[0.14em]" style={{ background: "var(--color-accent)", color: "var(--accent-fg)" }}>PRO PLUS DEMO</span>
            <p className="truncate text-xs" style={{ color: "var(--ink-2)" }}>Fictitious PSX sample data · Read-only workspace</p>
          </div>
          <Link to="/signup" className="shrink-0 text-xs font-semibold" style={{ color: "var(--color-accent)" }}>Create workspace</Link>
        </div>
        <DemoContent />
      </AppShell>
      </ClientOnly>
    </AuthProvider>
  );
}
