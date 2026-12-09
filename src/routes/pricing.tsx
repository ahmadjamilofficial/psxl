import { brandText } from "@/lib/brand";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { BadgeCheck, Minus, Sparkles } from "lucide-react";
import { Btn, Panel } from "@/components/kit";
import { PeriodToggle, PlanCards } from "@/components/site/PlanCards";
import { PageShell } from "@/components/site/PageShell";
import { useAuth } from "@/lib/auth-context";
import { useState } from "react";
import { type PlanId, PLANS, TRIAL_DAYS, kelviqCheckoutUrl } from "@/lib/plans";

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: [
      { title: brandText("{{brand}} Pricing — Starter, Investor, Tax Pro and Pro Plus") },
      {
        name: "description",
        content:
          brandText("Compare PSXL Starter, Investor, Tax Pro and Pro Plus subscriptions, including ledger, AI, import, export and workspace limits."),
      },
      { property: "og:title", content: brandText("{{brand}} Pricing") },
      {
        property: "og:description",
        content:
          "Starter is free. Investor, Tax Pro and Pro Plus provide progressively higher PSX ledger, AI, import, export and reporting limits. Investor includes a 7-day free trial.",
      },
    ],
  }),
  component: Pricing,
});

const limitValue = (value: number | null) => value === null ? "Unlimited" : value.toLocaleString("en-US");
const mbValue = (value: number) => (value / (1024 * 1024)).toLocaleString("en-US", { maximumFractionDigits: 0 }) + " MB";
const planIds = ["free", "investor", "tax_pro", "pro_plus"] as const;
const rows: [string, string | boolean, string | boolean, string | boolean, string | boolean][] = [
  ["Ledger entries / 30 days", ...planIds.map((id) => limitValue(PLANS[id].transactionsPerMonth))] as [string, string, string, string, string],
  ["AI credits / 30 days", ...planIds.map((id) => limitValue(PLANS[id].monthlyAiCredits))] as [string, string, string, string, string],
  ["Statement uploads / 30 days", ...planIds.map((id) => limitValue(PLANS[id].uploadsPerMonth))] as [string, string, string, string, string],
  ["Attachments / message", ...planIds.map((id) => limitValue(PLANS[id].maxFilesPerMessage))] as [string, string, string, string, string],
  ["Maximum file size", ...planIds.map((id) => mbValue(PLANS[id].maxFileSizeBytes))] as [string, string, string, string, string],
  ["Combined upload / message", ...planIds.map((id) => mbValue(PLANS[id].maxUploadBytes))] as [string, string, string, string, string],
  ["AI context / request", ...planIds.map((id) => limitValue(PLANS[id].maxInputCharacters) + " chars")] as [string, string, string, string, string],
  ["AI output / request", ...planIds.map((id) => limitValue(PLANS[id].maxOutputTokens) + " tokens")] as [string, string, string, string, string],
  ["Broker accounts", ...planIds.map((id) => limitValue(PLANS[id].brokerAccounts))] as [string, string, string, string, string],
  ["Tax profiles", ...planIds.map((id) => limitValue(PLANS[id].taxProfiles))] as [string, string, string, string, string],
  ["Watchlist symbols", ...planIds.map((id) => limitValue(PLANS[id].maxWatchlistItems))] as [string, string, string, string, string],
  ["Export rows", ...planIds.map((id) => limitValue(PLANS[id].maxRowsPerExport))] as [string, string, string, string, string],
  ["Workspace members", ...planIds.map((id) => limitValue(PLANS[id].maxTeamMembers))] as [string, string, string, string, string],
  ["Agent steps / task", ...planIds.map((id) => limitValue(PLANS[id].maxAgentSteps))] as [string, string, string, string, string],
  ["Import methods", ...planIds.map((id) => PLANS[id].importMethods.join(", "))] as [string, string, string, string, string],
  ["Export formats", ...planIds.map((id) => PLANS[id].exportFormats.join(", "))] as [string, string, string, string, string],
  ["AI quality", ...planIds.map((id) => PLANS[id].aiQuality === "high" ? "High" : PLANS[id].aiQuality === "standard" ? "Standard" : "Limited")] as [string, string, string, string, string],
  ["Real-time market data", true, true, true, true],
  ["Unrealized P&L tracking", true, true, true, true],
  ["CSV export", ...planIds.map((id) => PLANS[id].features.csvExport)] as [string, boolean, boolean, boolean, boolean],
  ["PDF tax reports", ...planIds.map((id) => PLANS[id].features.pdfExport)] as [string, boolean, boolean, boolean, boolean],
  ["Tax-ready reporting", false, false, true, true],
  ["Advanced integrations", ...planIds.map((id) => PLANS[id].features.advancedIntegrations)] as [string, boolean, boolean, boolean, boolean],
];

function Cell({ v }: { v: string | boolean }) {
  if (v === true)
    return <BadgeCheck size={18} strokeWidth={1.75} style={{ color: "var(--color-accent)" }} />;
  if (v === false) return <Minus size={18} strokeWidth={1.75} style={{ color: "var(--ink-3)" }} />;
  return <span className="tnum text-sm">{v}</span>;
}

function Pricing() {
  const navigate = useNavigate();
  const { session, profile } = useAuth();
  const [period, setPeriod] = useState<"monthly" | "yearly">("monthly");

  function handlePlanClick(plan: PlanId) {
    if (!session) {
      navigate({ to: "/signup", search: { plan } });
      return;
    }
    window.location.href = kelviqCheckoutUrl({ plan, period, orgId: profile?.org_id ?? null });
  }

  function handleTrial() {
    if (!session) {
      navigate({ to: "/signup", search: { plan: "trial" } });
      return;
    }
    navigate({ to: "/app/billing" });
  }

  return (
    <PageShell
      eyebrow="Pricing"
      title="Simple, transparent pricing"
      sub="Four transparent plans for PSX investors and portfolio operators. Compare ledger capacity, AI allowances, imports, exports and workspace features before choosing."
    >
      <div
        className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-4"
        style={{ background: "var(--accent-6)", border: "1px solid var(--accent-15)" }}
      >
        <div className="flex items-start gap-3">
          <Sparkles
            size={16}
            strokeWidth={1.75}
            style={{ color: "var(--color-accent)", marginTop: 2 }}
          />
          <div>
            <p className="text-sm font-semibold">{TRIAL_DAYS}-day free trial of Investor</p>
            <p className="mt-0.5 text-xs" style={{ color: "var(--ink-2)" }}>
              This is the only way to start a free trial. After {TRIAL_DAYS} days, upgrade or continue
              on Starter $0.
            </p>
          </div>
        </div>
        <Btn variant="primary" onClick={handleTrial}>
          Start {TRIAL_DAYS}-day free trial
        </Btn>
      </div>

      <div className="mt-8 flex justify-end">
        <PeriodToggle period={period} onChange={setPeriod} />
      </div>
      <div className="mt-4">
        <PlanCards
          period={period}
          onSelect={handlePlanClick}
          ctaFor={(id) =>
            id === "free" ? "Use Starter for $0" : `Choose ${PLANS[id].name}`
          }
        />
      </div>

      <div className="mt-16 overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse text-left">
          <thead>
            <tr style={{ borderBottom: "1px solid var(--hairline)" }}>
              {['Feature', 'Starter', 'Investor', 'Tax Pro', 'Pro Plus'].map((h) => (
                <th key={h} className="py-3 text-sm font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r[0]} style={{ borderBottom: "1px solid var(--hairline)" }}>
                <td
                  className="sticky left-0 bg-surface py-3 pr-4 text-sm"
                  style={{ color: "var(--ink-2)" }}
                >
                  {r[0]}
                </td>
                <td className="py-3">
                  <Cell v={r[1]} />
                </td>
                <td className="py-3">
                  <Cell v={r[2]} />
                </td>
                <td className="py-3">
                  <Cell v={r[3]} />
                </td>
                <td className="py-3">
                  <Cell v={r[4]} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Panel className="mt-14">
        <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
          <div>
            <h3 className="text-lg font-semibold">Trial, then you choose</h3>
            <p className="mt-1.5 text-sm" style={{ color: "var(--ink-2)" }}>
              The Investor trial lasts {TRIAL_DAYS} calendar days from the moment you start it — signing
              out does not pause the clock. When it ends, upgrade or switch back to Starter at $0.
            </p>
          </div>
        </div>
      </Panel>
    </PageShell>
  );
}
