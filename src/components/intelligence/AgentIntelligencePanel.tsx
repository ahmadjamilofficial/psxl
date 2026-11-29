import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { Activity, AlertTriangle, ArrowUpRight, Bot, CheckCircle2, Loader2, ShieldCheck, Sparkles } from "lucide-react";
import { supabase } from "@/lib/supabase";

type TransactionRow = {
  ticker: string; action: string; quantity: number; price: number;
  fees: number; wht: number; trade_date: string; ref_id: string;
  broker: string; exchange: string; status: string;
};
type FlagRow = {
  description?: string; severity?: string; expected?: number | null;
  actual?: number | null; flag_type?: string; ticker?: string;
};
const specialists = [
  { name: "Financial analyst", role: "Portfolio & ledger", icon: Activity },
  { name: "Reconciliation", role: "Record matching", icon: CheckCircle2 },
  { name: "Compliance", role: "Fees, WHT & controls", icon: ShieldCheck },
  { name: "Quality control", role: "Evidence validation", icon: AlertTriangle },
];
function Report({ markdown }: { markdown: string }) {
  return <div className="agent-report"><ReactMarkdown remarkPlugins={[remarkGfm]}>{markdown}</ReactMarkdown></div>;
}

export function AgentIntelligencePanel({ transactions, flags, currency }: {
  transactions: TransactionRow[]; flags: FlagRow[]; currency: string;
}) {
  const [status, setStatus] = useState<"idle" | "running" | "complete" | "error">("idle");
  const [report, setReport] = useState("");
  const [specialistReports, setSpecialistReports] = useState<Array<{ specialist: string; findings: string }>>([]);
  const [error, setError] = useState("");
  async function runAgents() {
    setStatus("running"); setError(""); setReport(""); setSpecialistReports([]);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error("Your session has expired. Sign in again.");
      const response = await fetch("/api/agents/analyze", {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          currency,
          transactions: transactions.slice(0, 2500).map((tx) => ({
            ticker: tx.ticker, action: tx.action, quantity: tx.quantity, price: tx.price,
            fees: tx.fees, wht: tx.wht, trade_date: tx.trade_date, ref_id: tx.ref_id,
            broker: tx.broker, exchange: tx.exchange, status: tx.status,
          })),
          flags: flags.slice(0, 500).map((flag) => ({
            description: flag.description, severity: flag.severity, expected: flag.expected,
            actual: flag.actual, flag_type: flag.flag_type, ticker: flag.ticker,
          })),
        }),
      });
      const payload = await response.json().catch(() => ({})) as {
        report?: string; error?: string; specialistReports?: Array<{ specialist: string; findings: string }>;
      };
      if (!response.ok) throw new Error(payload.error || "Agent analysis failed.");
      setReport(payload.report || "## Analysis unavailable\n\nThe agent team returned an empty report.");
      setSpecialistReports(Array.isArray(payload.specialistReports) ? payload.specialistReports : []);
      setStatus("complete");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Agent analysis failed."); setStatus("error");
    }
  }
  const running = status === "running";
  const border = "var(--hairline)", muted = "var(--ink-2)", faint = "var(--ink-3)";
  return (
    <section className="mx-auto w-full max-w-5xl space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-medium" style={{ color: "var(--ink-2)" }}>
            <span className="flex size-7 items-center justify-center rounded-lg" style={{ background: "var(--accent-10)", color: "var(--color-accent)" }}><Bot size={15}/></span>
            PSXL intelligence
            <span className="rounded-full border px-2 py-0.5 text-[10px]" style={{ borderColor: border, color: running ? "var(--info)" : status === "complete" ? "var(--ok)" : status === "error" ? "var(--bad)" : muted }}>{running ? "Running" : status === "complete" ? "Completed" : status === "error" ? "Needs attention" : "Ready"}</span>
          </div>
          <h2 className="text-xl font-semibold tracking-tight">Your agent team</h2>
          <p className="mt-1 max-w-xl text-sm" style={{ color: muted }}>One coordinated review across your portfolio, ledger and reconciliation records.</p>
        </div>
        <button type="button" onClick={() => void runAgents()} disabled={running || transactions.length===0}
          className="inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
          style={{ background: "var(--color-accent)", color: "var(--accent-fg)" }}>
          {running ? <Loader2 size={15} className="animate-spin"/> : <Sparkles size={15}/>}
          {running ? "Review in progress" : status === "complete" ? "Run again" : "Run agent review"}
          {!running && <ArrowUpRight size={14}/>}
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border p-4" style={{ background: "var(--surface)", borderColor: border }}>
          <p className="text-xs" style={{ color: faint }}>Ledger records</p><p className="mt-1 text-2xl font-semibold tabular-nums">{transactions.length.toLocaleString()}</p>
        </div>
        <div className="rounded-xl border p-4" style={{ background: "var(--surface)", borderColor: border }}>
          <p className="text-xs" style={{ color: faint }}>Open flags</p><p className="mt-1 text-2xl font-semibold tabular-nums">{flags.length.toLocaleString()}</p>
        </div>
        <div className="rounded-xl border p-4" style={{ background: "var(--surface)", borderColor: border }}>
          <p className="text-xs" style={{ color: faint }}>Specialists</p><p className="mt-1 text-2xl font-semibold tabular-nums">04</p>
        </div>
      </div>

      <div className="rounded-xl border" style={{ background: "var(--surface)", borderColor: border }}>
        <div className="flex items-center justify-between border-b px-4 py-3" style={{ borderColor: border }}>
          <div><p className="text-sm font-semibold">Agent workflow</p><p className="text-xs" style={{ color: faint }}>Specialists collaborate on one evidence-based review</p></div>
          <span className="text-[10px] font-medium" style={{ color: faint }}>READ-ONLY</span>
        </div>
        <div className="grid divide-y sm:grid-cols-4 sm:divide-x sm:divide-y-0" style={{ borderColor: border }}>
          {specialists.map((agent, index) => { const Icon = agent.icon; return <div key={agent.name} className="flex items-center gap-3 px-4 py-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg" style={{ background: "var(--surface-sunken)", color: running ? "var(--info)" : status === "complete" ? "var(--ok)" : muted }}><Icon size={16}/></div>
            <div className="min-w-0"><p className="truncate text-xs font-medium">{agent.name}</p><p className="text-[10px]" style={{ color: faint }}>{running ? "Working…" : status === "complete" ? "Reviewed" : "On standby"}</p></div>
          </div>; })}
        </div>
      </div>

      {error && <div className="rounded-lg border px-3 py-2.5 text-sm" role="alert" style={{ color: "var(--bad)", background: "var(--surface-sunken)", borderColor: border }}>{error}</div>}
      {running && <div className="flex items-center gap-2 rounded-lg border px-4 py-3 text-sm" style={{ borderColor: border, color: muted }}><Loader2 size={15} className="animate-spin"/> Reviewing up to 2,500 ledger records and 500 flags…</div>}
      {report && <section className="space-y-3">
        <div className="flex items-center justify-between"><h3 className="text-base font-semibold">Analysis report</h3><span className="rounded-full border px-2 py-1 text-[10px]" style={{ borderColor: border, color: muted }}>Quality controlled</span></div>
        {specialistReports.map(item => <article key={item.specialist} className="rounded-xl border p-4" style={{ borderColor: border, background: "var(--surface)" }}><p className="mb-2 text-sm font-semibold">{item.specialist}</p><Report markdown={item.findings}/></article>)}
        <article className="rounded-xl border p-4 sm:p-5" style={{ borderColor: border, background: "var(--surface)" }}><p className="mb-3 text-sm font-semibold">Coordinated findings</p><Report markdown={report}/></article>
      </section>}
      {!report && !running && !error && <p className="text-xs" style={{ color: faint }}>No analysis yet. Run the agent review to generate findings from your current data. No trades or financial actions are executed.</p>}
    </section>
  );
}
