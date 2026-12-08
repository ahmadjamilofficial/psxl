import { createFileRoute, useRouterState } from "@tanstack/react-router";
import type { ComponentType } from "react";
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
import { Billing } from "./app.billing";
import { BrokerDesk } from "./app.broker-desk";
import { InsightsPage } from "./app.insights";
import { IntegrationsPage } from "./app.integrations";
import { Investigations } from "./app.investigations";
import { InvestorIntelligence } from "./app.investor-intelligence";
import { FinancialWorld } from "./app.financial-world";
import { OperationsRoute } from "./app.operations";
import { ReviewInbox } from "./app.review";
import { Settings } from "./app.settings";
import { DataSources } from "./app.sources";
import { MarketTerminalPage } from "./app.market";
import { MarketAnalysisPage } from "./app.market-analysis";
import { MarketDistributionPage } from "./app.market-distribution";
import { MarketGeographyPage } from "./app.market-geography";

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

function DemoContent() {
  const search = useRouterState().location.search;
  const view = new URLSearchParams(search).get("view") ?? "overview";
  const pages: Record<string, ComponentType> = {
    overview: MarketOverviewPage,
    market: MarketTerminalPage,
    "market-analysis": MarketAnalysisPage,
    "market-distribution": MarketDistributionPage,
    "market-geography": MarketGeographyPage,
    portfolio: MissionControl,
    ledger: Ledger,
    reconciliation: Reconciliation,
    tax: TaxCenter,
    timeline: FinancialTimelinePage,
    activity: ActivityFeed,
    agent: AgentPage,
    "audit-trail": AuditTrail,
    billing: Billing,
    "broker-desk": BrokerDesk,
    insights: InsightsPage,
    integrations: IntegrationsPage,
    investigations: Investigations,
    "investor-intelligence": InvestorIntelligence,
    "market-intelligence": FinancialWorld,
    operations: OperationsRoute,
    review: ReviewInbox,
    settings: Settings,
    sources: DataSources,
  };
  if (view === "parser") return <ParserDemo />;
  const Page = pages[view] ?? MissionControl;
  return <Page />;
}

function DemoWorkspace() {
  return (
    <AuthProvider demo>
      <AppShell>
        <DemoContent />
      </AppShell>
    </AuthProvider>
  );
}
