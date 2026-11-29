import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Activity, AlertTriangle, Bot, CheckCircle2, Loader2, ShieldCheck, Sparkles } from "lucide-react";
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
  { name: "Financial analyst", detail: "Portfolio and ledger", icon: Activity },
  { name: "Reconciliation", detail: "Matching and discrepancies", icon: CheckCircle2 },
  { name: "Compliance", detail: "Fees, WHT and controls", icon: ShieldCheck },
  { name: "Quality control", detail: "Evidence and consistency", icon: AlertTriangle },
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
      setError(cause instanceof Error ? cause.message : "Agent analysis failed.");
      setStatus("error");
    }
  }

  const running = status === "running";
  const muted = "var(--ink-2)";
  const faint = "var(--ink-3)";
  const border = "var(--hairline)";

  return (
    <div className="agent-workspace mx-auto w-full max-w-5xl space-y-6 pb-10">
      <header className="flex flex-col gap-4 border-b pb-6 sm:flex-row sm:items-end sm:justify-between" style={{ borderColor: border }}>
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-medium" style={{ color: faint }}>
            <Bot size={14} /> PSXL / Workspace
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Agents</h1>
          <p className="mt-1.5 max-w-xl text-sm leading-6" style={{ color: muted }}>
            A coordinated team that reviews your portfolio, ledger and reconciliation records.
          </p>
        </div>
        <div className="inline-flex w-fit items-center gap-2 rounded-full border px-3 py-1.5 text-xs" style={{ borderColor: border, color: muted, background: "var(--surface)" }}>
          <span className="size-1.5 rounded-full" style={{ background: running ? "var(--info)" : status === "complete" ? "var(--ok)" : status === "error" ? "var(--bad)" : "var(--ink-3)" }} />
          {running ? "Working" : status === "complete" ? "Review complete" : status === "error" ? "Needs attention" : "Ready"}
        </div>
      </header>

      <section className="overflow-hidden rounded-xl border" style={{ borderColor: border, background: "var(--surface)" }}>
        <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg" style={{ background: "var(--accent-10)", color: "var(--color-accent)" }}>
              <Sparkles size={18} />
            </div>
            <div>
              <h2 className="text-sm font-semibold">Portfolio intelligence review</h2>
              <p className="mt-1 max-w-lg text-xs leading-5" style={{ color: muted }}>
                Four specialists independently inspect your available records, then quality control combines their findings into one evidence-led report.
              </p>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px]" style={{ color: faint }}>
                <span>{transactions.length.toLocaleString()} ledger records</span>
                <span>{flags.length.toLocaleString()} open flags</span>
                <span>{currency} reporting currency</span>
              </div>
            </div>
          </div>
          <button type="button" onClick={() => void runAgents()} disabled={running || transactions.length === 0}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-md px-4 py-2.5 text-sm font-medium transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
            style={{ background: "var(--color-accent)", color: "var(--accent-fg)" }}>
            {running ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
            {running ? "Reviewing records…" : status === "complete" ? "Run again" : "Run analysis"}
          </button>
        </div>
        <div className="grid border-t sm:grid-cols-4" style={{ borderColor: border }}>
          {specialists.map((agent, index) => {
            const Icon = agent.icon;
            const state = running ? "Working" : status === "complete" ? "Complete" : "Ready";
            return <div key={agent.name} className={`flex items-center gap-3 px-5 py-3.5 ${index ? "border-t sm:border-l sm:border-t-0" : ""}`} style={{ borderColor: border }}>
              <Icon size={16} strokeWidth={1.7} style={{ color: muted }} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium">{agent.name}</p>
                <p className="mt-0.5 truncate text-[10px]" style={{ color: faint }}>{agent.detail}</p>
              </div>
              <span className="text-[10px]" style={{ color: running ? "var(--info)" : status === "complete" ? "var(--ok)" : faint }}>{state}</span>
            </div>;
          })}
        </div>
      </section>

      {transactions.length === 0 && <p className="rounded-lg border px-4 py-3 text-xs" style={{ borderColor: border, color: muted, background: "var(--surface)" }}>Add ledger records before running an analysis.</p>}
      {error && <div role="alert" className="rounded-lg border px-4 py-3 text-sm" style={{ borderColor: "color-mix(in oklch, var(--bad) 35%, var(--hairline))", color: "var(--bad)", background: "var(--surface)" }}>{error}</div>}

      {report && <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div><h2 className="text-base font-semibold tracking-tight">Analysis report</h2><p className="mt-1 text-xs" style={{ color: faint }}>Evidence-led findings · Quality-control reviewed</p></div>
          <span className="rounded-md border px-2 py-1 text-[10px]" style={{ borderColor: border, color: muted }}>Read-only</span>
        </div>
        {specialistReports.length > 0 && <div className="grid gap-3 md:grid-cols-2">
          {specialistReports.map(item => <article key={item.specialist} className="rounded-lg border p-4" style={{ borderColor: border, background: "var(--surface)" }}>
            <h3 className="mb-2 text-xs font-semibold">{item.specialist}</h3><Report markdown={item.findings} />
          </article>)}
        </div>}
        <article className="rounded-lg border p-5 sm:p-6" style={{ borderColor: border, background: "var(--surface)" }}>
          <div className="mb-4 flex items-center gap-2 text-xs font-semibold"><CheckCircle2 size={15} style={{ color: "var(--ok)" }} /> Final synthesis</div>
          <Report markdown={report} />
        </article>
      </section>}
      <p className="text-center text-[11px]" style={{ color: faint }}>Read-only analysis. No trades, transfers or account changes are executed.</p>
    </div>
  );
}
