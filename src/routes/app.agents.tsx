import { createFileRoute } from "@tanstack/react-router";
import { AgentIntelligencePanel } from "@/components/intelligence/AgentIntelligencePanel";
import { useAuth } from "@/lib/auth-context";
import { useTransactions, useReconciliationFlags } from "@/lib/data-hooks";
import { usePortfolioSummary } from "@/lib/financial-intelligence-hooks";
import { useLedgerContext } from "@/lib/use-ledger-context";

export const Route = createFileRoute("/app/agents")({
  component: AgentsPage,
});

function AgentsPage() {
  const { profile } = useAuth();
  const { currency: ledgerCurrency } = useLedgerContext();
  const { data: transactions = [] } = useTransactions(profile?.org_id);
  const { data: flags = [] } = useReconciliationFlags(profile?.org_id);
  const { summary } = usePortfolioSummary();

  return (
    <div className="min-h-full px-4 py-6 sm:px-6 lg:px-8">
      <AgentIntelligencePanel
        transactions={transactions}
        flags={flags}
        currency={summary?.currency ?? ledgerCurrency}
      />
    </div>
  );
}
