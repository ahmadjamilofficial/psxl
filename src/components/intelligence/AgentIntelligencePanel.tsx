import { useState } from "react";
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
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          currency,
          transactions: transactions.slice(0, 2500).map((tx) => ({
            ticker: tx.ticker, action: tx.action, quantity: tx.quantity,
            price: tx.price, fees: tx.fees, wht: tx.wht, trade_date: tx.trade_date,
            ref_id: tx.ref_id, broker: tx.broker, exchange: tx.exchange, status: tx.status,
          })),
          flags: flags.slice(0, 500).map((flag) => ({
            description: flag.description, severity: flag.severity,
            expected: flag.expected, actual: flag.actual,
            flag_type: flag.flag_type, ticker: flag.ticker,
          })),
        }),
      });
      const payload = await response.json().catch(() => ({})) as { report?: string; error?: string; specialistReports?: Array<{ specialist: string; findings: string }> };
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
  const panel = "var(--brand-panel)";
  const foreground = "var(--brand-panel-fg)";
  const muted = "color-mix(in srgb, var(--brand-panel-fg) 58%, transparent)";
  const faint = "color-mix(in srgb, var(--brand-panel-fg) 38%, transparent)";
  const border = "color-mix(in srgb, var(--brand-panel-fg) 11%, transparent)";

  return (
    <>
      {!open && (
        <button type="button" onClick={() => setOpen(true)} aria-label="Open agent sidebar" title="Open agent sidebar" className="fixed right-0 top-1/2 z-[80] flex -translate-y-1/2 items-center gap-2 rounded-l-xl border px-3 py-3 text-xs font-semibold shadow-xl hover:opacity-90" style={{ background: panel, color: foreground, borderColor: border }}>
          <Bot size={16} /><span>Agents</span><PanelRightOpen size={14} />
        </button>
      )}
      <motion.aside
        initial={false}
        animate={{ x: open ? 0 : "100%" }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        aria-label="Agent workspace"
        aria-hidden={!open}
        inert={!open}
        className="fixed right-0 top-0 z-[75] flex h-[100dvh] w-[min(390px,94vw)] flex-col overflow-hidden border-l shadow-2xl"
        style={{ background: panel, color: foreground, borderColor: border, pointerEvents: open ? "auto" : "none" }}
      >
        <div className="flex shrink-0 items-center justify-between border-b px-5 py-3" style={{ borderColor: border }}>
          <div className="flex items-center gap-2 text-xs font-semibold"><Bot size={16} /><span>PSXL agent workspace</span></div>
          <button type="button" onClick={() => setOpen(false)} aria-label="Close agent sidebar" title="Close agent sidebar" className="flex size-8 items-center justify-center rounded-lg transition-colors hover:bg-white/10"><X size={16} /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto scrollbar-thin">
      <div className="px-5 pb-4 pt-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, white 9%, transparent)", border: `1px solid ${border}` }}>
              <Bot size={17} />
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em]" style={{ color: muted }}>PSXL / Intelligence</p>
              <h2 className="mt-0.5 text-[15px] font-semibold tracking-tight">Agent workspace</h2>
            </div>
          </div>
          <span className="mt-1 inline-flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[0.12em]" style={{ color: running ? "var(--info)" : status === "complete" ? "var(--ok)" : status === "error" ? "var(--bad)" : muted }}>
            <motion.span className="size-1.5 rounded-full" style={{ background: "currentColor" }} animate={reduceMotion ? undefined : { opacity: [0.45, 1, 0.45] }} transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }} />
            {running ? "In session" : status === "complete" ? "Completed" : status === "error" ? "Attention" : "Standby"}
          </span>
        </div>
        <p className="mt-3 text-xs leading-5" style={{ color: muted }}>
          Specialist analysis across your portfolio, ledger and reconciliation records.
        </p>
      </div>

      <div className="px-5 pb-4">
        <div className="relative overflow-hidden rounded-lg px-3 py-3" style={{ background: "color-mix(in srgb, white 4%, transparent)", border: `1px solid ${border}` }}>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[9px] font-semibold uppercase tracking-[0.15em]" style={{ color: muted }}>Specialist network</span>
            <span className="text-[9px] tabular-nums" style={{ color: faint }}>04 NODES</span>
          </div>
          <svg viewBox="0 0 280 54" className="h-[54px] w-full" role="img" aria-label="Four connected specialist agents">
            <path d="M24 26 H256" stroke="currentColor" strokeOpacity=".16" strokeWidth="1.5" strokeDasharray="3 5" />
            <motion.path d="M24 26 H256" stroke="currentColor" strokeOpacity=".72" strokeWidth="1.5" strokeDasharray="2 20" animate={reduceMotion ? undefined : { strokeDashoffset: [0, -44] }} transition={{ duration: 3.8, repeat: Infinity, ease: "linear" }} />
            {[24,101,179,256].map((x, index) => (
              <g key={x}>
                <circle cx={x} cy="26" r="8" fill={panel} stroke="currentColor" strokeOpacity=".42" />
                <motion.circle cx={x} cy="26" r="3" fill="currentColor" animate={reduceMotion ? undefined : { opacity: [0.38, 1, 0.38], r: [2.5, 3.5, 2.5] }} transition={{ duration: 2.8, delay: index * 0.42, repeat: Infinity, ease: "easeInOut" }} />
              </g>
            ))}
          </svg>
          <div className="flex items-center justify-between text-[9px]" style={{ color: faint }}>
            <span>Independent specialists</span><span>Coordinated analysis</span>
          </div>
        </div>
      </div>

      <div className="px-5 pb-4">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-[9px] font-semibold uppercase tracking-[0.15em]" style={{ color: muted }}>Assigned specialists</p>
          <span className="text-[9px] tabular-nums" style={{ color: faint }}>4 TOTAL</span>
        </div>
        <div className="divide-y" style={{ borderColor: border }}>
          {specialists.map((agent) => {
            const Icon = agent.icon;
            return (
              <div key={agent.name} className="flex items-center gap-3 py-3">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-md" style={{ color: muted, background: "color-mix(in srgb, white 6%, transparent)" }}>
                  <Icon size={15} strokeWidth={1.7} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11px] font-medium">{agent.name}</p>
                  <p className="mt-0.5 truncate text-[10px]" style={{ color: faint }}>{agent.role}</p>
                </div>
                <span className="shrink-0 text-[9px] font-medium" style={{ color: running ? "var(--info)" : status === "complete" ? "var(--ok)" : muted }}>
                  {running ? "In session" : status === "complete" ? "Complete" : "Ready"}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mx-5 mb-4 grid grid-cols-2 gap-2">
        <div className="rounded-md px-3 py-2.5" style={{ background: "color-mix(in srgb, white 5%, transparent)", border: `1px solid ${border}` }}>
          <p className="text-[9px] uppercase tracking-wider" style={{ color: faint }}>Ledger records</p>
          <p className="mt-1 text-base font-semibold tabular-nums">{transactions.length.toLocaleString()}</p>
        </div>
        <div className="rounded-md px-3 py-2.5" style={{ background: "color-mix(in srgb, white 5%, transparent)", border: `1px solid ${border}` }}>
          <p className="text-[9px] uppercase tracking-wider" style={{ color: faint }}>Open flags</p>
          <p className="mt-1 text-base font-semibold tabular-nums">{flags.length.toLocaleString()}</p>
        </div>
      </div>

      <div className="px-5 pb-5">
        <button type="button" onClick={() => void runAgents()} disabled={running || transactions.length === 0} className="flex w-full items-center justify-center gap-2 rounded-md px-4 py-3 text-[11px] font-semibold transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45" style={{ background: foreground, color: panel }}>
          {running ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
          {running ? "Analysis in progress" : status === "complete" ? "Run analysis again" : "Run agent analysis"}
          {!running && <ArrowUpRight size={13} />}
        </button>
        <p className="mt-2 text-center text-[9px]" style={{ color: faint }}>
          Read-only analysis · No financial actions executed
        </p>
      </div>

      {error && <div className="mx-5 mb-4 rounded-md px-3 py-2.5 text-[11px] leading-5" role="alert" style={{ color: "var(--bad)", background: "color-mix(in srgb, var(--bad) 12%, transparent)", border: "1px solid color-mix(in srgb, var(--bad) 25%, transparent)" }}>{error}</div>}

      {report && (
        <div className="border-t px-5 py-4" style={{ borderColor: border }}>
          <div className="mb-3 flex items-center justify-between">
            <p className="text-[9px] font-semibold uppercase tracking-[0.15em]" style={{ color: muted }}>Analysis report</p>
            <span className="text-[9px]" style={{ color: faint }}>Session only</span>
          </div>
          <div className="max-h-72 space-y-3 overflow-y-auto pr-1">
            {specialistReports.map((item) => (
              <article key={item.specialist}>
                <p className="mb-1 text-[10px] font-semibold">{item.specialist}</p>
                <p className="whitespace-pre-wrap text-[10px] leading-5" style={{ color: muted }}>{item.findings}</p>
              </article>
            ))}
            <div className="border-t pt-3" style={{ borderColor: border }}>
              <p className="mb-1 text-[10px] font-semibold">Quality-controlled synthesis</p>
              <p className="whitespace-pre-wrap text-[11px] leading-5" style={{ color: muted }}>{report}</p>
            </div>
          </div>
        </div>
      )}
        </div>
      </motion.aside>
    </>
  );
}
