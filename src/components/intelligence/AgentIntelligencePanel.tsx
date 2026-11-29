import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { motion, useReducedMotion } from "framer-motion";
import { Activity, AlertTriangle, ArrowUpRight, Bot, CheckCircle2, Loader2, PanelRightOpen, ShieldCheck, Sparkles, X } from "lucide-react";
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

function MarkdownReport({ children }: { children: string }) {
  return <div className="agent-report">
    <ReactMarkdown remarkPlugins={[remarkGfm]}>{children}</ReactMarkdown>
  </div>;
}

export function AgentIntelligencePanel({
  transactions, flags, currency,
}: {
  transactions: TransactionRow[];
  flags: FlagRow[];
  currency: string;
}) {
  const reduceMotion = useReducedMotion();
  const [status, setStatus] = useState<"idle" | "running" | "complete" | "error">("idle");
  const [report, setReport] = useState("");
  const [specialistReports, setSpecialistReports] = useState<Array<{ specialist: string; findings: string }>>([]);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(true);

  async function runAgents() {
    setStatus("running");
    setError("");
    setReport("");
    setSpecialistReports([]);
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
      setReport(payload.report || "The agent team returned an empty report.");
      setSpecialistReports(Array.isArray(payload.specialistReports) ? payload.specialistReports : []);
      setStatus("complete");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Agent analysis failed.");
      setStatus("error");
    }
  }

  const running = status === "running";
  const border = "var(--hairline)";
  const muted = "var(--ink-2)";
  const faint = "var(--ink-3)";

  return (
    <>
      {!open && (
        <button type="button" onClick={() => setOpen(true)} aria-label="Open agent sidebar" title="Open agent sidebar"
          className="fixed right-0 top-1/2 z-[80] flex -translate-y-1/2 items-center gap-2 rounded-l-xl border px-3 py-3 text-xs font-semibold shadow-xl transition-colors hover:bg-surface-hover"
          style={{ background: "var(--surface)", color: "var(--color-text)", borderColor: border }}>
          <Bot size={16} /><span>Agents</span><PanelRightOpen size={14} />
        </button>
      )}
      <motion.aside
        initial={false}
        animate={{ x: open ? 0 : "100%" }}
        transition={{ duration: reduceMotion ? 0 : 0.26, ease: [0.22, 1, 0.36, 1] }}
        aria-label="Agent workspace"
        aria-hidden={!open}
        inert={!open}
        className="agent-workspace fixed right-0 top-0 z-[75] flex h-[100dvh] w-full flex-col overflow-hidden border-l shadow-2xl sm:w-[min(440px,96vw)]"
        style={{ pointerEvents: open ? "auto" : "none", boxShadow: "var(--shadow-hover)" }}
      >
        <header className="flex shrink-0 items-center justify-between border-b px-4 py-3 sm:px-5" style={{ borderColor: border, background: "var(--surface)" }}>
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border" style={{ background: "var(--surface-sunken)", borderColor: border }}>
              <Bot size={17} />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold tracking-tight">PSXL Intelligence</p>
              <p className="text-[10px]" style={{ color: faint }}>Agent workspace · Read-only</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-[9px] font-semibold" style={{ borderColor: border, color: running ? "var(--info)" : status === "complete" ? "var(--ok)" : status === "error" ? "var(--bad)" : muted, background: "var(--surface-sunken)" }}>
              <motion.span className="size-1.5 rounded-full" style={{ background: "currentColor" }} animate={reduceMotion || !running ? undefined : { opacity: [0.4, 1, 0.4] }} transition={{ duration: 1.4, repeat: Infinity }} />
              {running ? "Running" : status === "complete" ? "Complete" : status === "error" ? "Attention" : "Standby"}
            </span>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close agent sidebar" title="Close agent sidebar"
              className="flex size-9 items-center justify-center rounded-lg border transition-colors hover:bg-surface-hover"
              style={{ borderColor: border, color: muted }}>
              <X size={16} />
            </button>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto scrollbar-thin">
          <section className="px-4 pb-4 pt-5 sm:px-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em]" style={{ color: faint }}>Portfolio intelligence</p>
            <h2 className="mt-1 text-lg font-semibold tracking-tight">Agent command desk</h2>
            <p className="mt-2 text-xs leading-5" style={{ color: muted }}>
              Coordinated specialists review your supplied portfolio, ledger and reconciliation records.
            </p>
          </section>

          <section className="px-4 pb-4 sm:px-5">
            <div className="rounded-xl border p-3" style={{ background: "var(--surface-sunken)", borderColor: border }}>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-[0.13em]" style={{ color: muted }}>Specialist network</span>
                <span className="text-[9px] tabular-nums" style={{ color: faint }}>04 NODES</span>
              </div>
              <svg viewBox="0 0 280 54" className="h-[50px] w-full" role="img" aria-label="Four connected specialist agents">
                <path d="M24 26 H256" stroke="currentColor" strokeOpacity=".2" strokeWidth="1.5" strokeDasharray="3 5" />
                <motion.path d="M24 26 H256" stroke="currentColor" strokeOpacity=".72" strokeWidth="1.5" strokeDasharray="2 20" animate={reduceMotion ? undefined : { strokeDashoffset: [0, -44] }} transition={{ duration: 3.8, repeat: Infinity, ease: "linear" }} />
                {[24, 101, 179, 256].map((x, index) => <g key={x}>
                  <circle cx={x} cy="26" r="8" fill="var(--surface-sunken)" stroke="currentColor" strokeOpacity=".45" />
                  <motion.circle cx={x} cy="26" r="3" fill="currentColor" animate={reduceMotion ? undefined : { opacity: [0.38, 1, 0.38], r: [2.5, 3.5, 2.5] }} transition={{ duration: 2.8, delay: index * .42, repeat: Infinity }} />
                </g>)}
              </svg>
              <div className="flex justify-between text-[9px]" style={{ color: faint }}>
                <span>Independent specialists</span><span>Coordinated review</span>
              </div>
            </div>
          </section>

          <section className="px-4 pb-4 sm:px-5">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-[10px] font-semibold uppercase tracking-[0.13em]" style={{ color: faint }}>Assigned specialists</p>
              <span className="text-[9px] tabular-nums" style={{ color: faint }}>4 TOTAL</span>
            </div>
            <div className="divide-y rounded-xl border px-3" style={{ borderColor: border }}>
              {specialists.map((agent) => {
                const Icon = agent.icon;
                return <div key={agent.name} className="flex items-center gap-3 py-3">
                  <div className="flex size-8 shrink-0 items-center justify-center rounded-lg" style={{ color: muted, background: "var(--surface-sunken)" }}>
                    <Icon size={15} strokeWidth={1.7} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium">{agent.name}</p>
                    <p className="mt-0.5 truncate text-[10px]" style={{ color: faint }}>{agent.role}</p>
                  </div>
                  <span className="shrink-0 text-[10px] font-medium" style={{ color: running ? "var(--info)" : status === "complete" ? "var(--ok)" : muted }}>
                    {running ? "Running" : status === "complete" ? "Done" : "Ready"}
                  </span>
                </div>;
              })}
            </div>
          </section>

          <section className="mx-4 mb-4 grid grid-cols-2 gap-2 sm:mx-5">
            <div className="rounded-xl border p-3" style={{ background: "var(--surface-sunken)", borderColor: border }}>
              <p className="text-[10px]" style={{ color: faint }}>Ledger records</p>
              <p className="mt-1 text-lg font-semibold tabular-nums">{transactions.length.toLocaleString()}</p>
            </div>
            <div className="rounded-xl border p-3" style={{ background: "var(--surface-sunken)", borderColor: border }}>
              <p className="text-[10px]" style={{ color: faint }}>Open flags</p>
              <p className="mt-1 text-lg font-semibold tabular-nums">{flags.length.toLocaleString()}</p>
            </div>
          </section>

          <section className="px-4 pb-5 sm:px-5">
            <button type="button" onClick={() => void runAgents()} disabled={running || transactions.length === 0}
              className="flex w-full items-center justify-center gap-2 rounded-lg px-4 py-3 text-xs font-semibold transition-colors hover:brightness-90 disabled:cursor-not-allowed disabled:opacity-45"
              style={{ background: "var(--color-accent)", color: "var(--accent-fg)" }}>
              {running ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
              {running ? "Analysis in progress" : status === "complete" ? "Run analysis again" : "Run agent analysis"}
              {!running && <ArrowUpRight size={13} />}
            </button>
            <p className="mt-2 text-center text-[10px]" style={{ color: faint }}>Read-only analysis · No financial actions executed</p>
          </section>

          {error && <div className="mx-4 mb-4 rounded-lg border px-3 py-2.5 text-xs leading-5 sm:mx-5" role="alert" style={{ color: "var(--bad)", background: "color-mix(in oklch, var(--bad) 10%, var(--surface))", borderColor: "color-mix(in oklch, var(--bad) 28%, transparent)" }}>{error}</div>}

          {report && <section className="border-t px-4 py-5 sm:px-5" style={{ borderColor: border }}>
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold">Analysis report</p>
                <p className="mt-0.5 text-[10px]" style={{ color: faint }}>Markdown report · Session only</p>
              </div>
              <span className="rounded-md border px-2 py-1 text-[9px] font-medium" style={{ borderColor: border, color: muted }}>QC reviewed</span>
            </div>
            <div className="space-y-4">
              {specialistReports.map((item) => <article key={item.specialist} className="rounded-lg border p-3" style={{ borderColor: border, background: "var(--surface-sunken)" }}>
                <p className="mb-2 text-[11px] font-semibold">{item.specialist}</p>
                <MarkdownReport>{item.findings}</MarkdownReport>
              </article>)}
              <article className="rounded-lg border p-3 sm:p-4" style={{ borderColor: border }}>
                <p className="mb-2 text-[11px] font-semibold">Quality-controlled synthesis</p>
                <MarkdownReport>{report}</MarkdownReport>
              </article>
            </div>
          </section>}
        </div>
      </motion.aside>
    </>
  );
}
