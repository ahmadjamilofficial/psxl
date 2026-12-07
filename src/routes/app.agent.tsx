import { createFileRoute } from "@tanstack/react-router";
import { Bot, Activity, ShieldCheck } from "lucide-react";
import { AgentIntelligencePanel } from "@/components/intelligence/AgentIntelligencePanel";
import { useTransactions, useReconciliationFlags } from "@/lib/data-hooks";
import { useLedgerContext } from "@/lib/use-ledger-context";
import { useAuth } from "@/lib/auth-context";

export const Route = createFileRoute("/app/agent")({ component: AgentPage });

export function AgentPage() {
  const { profile } = useAuth();
  const { data: transactions = [], isLoading: transactionsLoading } = useTransactions(profile?.org_id);
  const { data: flags = [], isLoading: flagsLoading } = useReconciliationFlags(profile?.org_id);
  const { currency } = useLedgerContext();
  return <main className="agent-workspace min-h-[calc(100dvh-56px)] w-full px-4 py-6 sm:px-6 lg:px-8">
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <header className="flex flex-col gap-3 border-b pb-5 sm:flex-row sm:items-end sm:justify-between" style={{ borderColor:"var(--hairline)" }}>
        <div><div className="mb-2 flex items-center gap-2 text-xs font-medium" style={{color:"var(--ink-2)"}}><span className="flex size-8 items-center justify-center rounded-lg" style={{background:"var(--accent-10)",color:"var(--color-accent)"}}><Bot size={16}/></span>PSXL / INTELLIGENCE</div><h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Agents</h1><p className="mt-1 max-w-2xl text-sm" style={{color:"var(--ink-2)"}}>Live portfolio intelligence, reconciliation signals and coordinated agent workflows.</p></div>
        <div className="flex items-center gap-2 text-xs" style={{color:"var(--ink-3)"}}><Activity size={14}/>{transactionsLoading||flagsLoading?"Syncing workspace data…":"Connected to workspace data"}</div>
      </header>
      <AgentIntelligencePanel transactions={transactions} flags={flags} currency={currency}/>
      <footer className="flex items-center gap-2 border-t pt-4 text-[11px]" style={{borderColor:"var(--hairline)",color:"var(--ink-3)"}}><ShieldCheck size={13}/>Analysis is read-only. Agents surface findings; they never place trades or modify ledger records.</footer>
    </div>
  </main>;
}
