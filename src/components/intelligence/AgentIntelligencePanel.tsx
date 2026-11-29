import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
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
  return (
    <section className="overflow-hidden rounded-xl" style={{ border: "1px solid var(--hairline)", background: "var(--color-sheet)" }}>
      <div className="flex flex-wrap items-center justify-between gap-4 border-b px-5 py-4 sm:px-6" style={{ borderColor: "var(--hairline)" }}>
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl" style={{ background: "var(--accent-10)", color: "var(--color-accent)" }}>
            <Bot size={20} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold">PSXL Intelligence</h2>
              <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold" style={{ background: running ? "color-mix(in srgb, var(--warn) 12%, transparent)" : "color-mix(in srgb, var(--ok) 10%, transparent)", color: running ? "var(--warn)" : "var(--ok)" }}>
                <span className={running ? "size-1.5 animate-pulse rounded-full" : "size-1.5 rounded-full"} style={{ background: "currentColor" }} />
                {running ? "Analysing live data" : status === "complete" ? "Analysis complete" : "Ready"}
              </span>
            </div>
            <p className="mt-1 text-xs" style={{ color: "var(--ink-3)" }}>Specialist agents working across your existing ledger and reconciliation records.</p>
          </div>
        </div>
        <button type="button" onClick={() => void runAgents()} disabled={running || transactions.length === 0} className="inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold transition-opacity disabled:cursor-not-allowed disabled:opacity-50" style={{ background: "var(--color-accent)", color: "white" }}>
          {running ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
          {running ? "Agents working…" : status === "complete" ? "Run again" : "Run agent analysis"}
          {!running && <ArrowUpRight size={13} />}
        </button>
      </div>
      <div className="relative overflow-hidden px-5 py-6 sm:px-8 sm:py-8" style={{ background: "var(--surface-sunken, var(--color-sheet))" }}>
        <div className="pointer-events-none absolute inset-0 opacity-60" style={{ backgroundImage: "radial-gradient(var(--ink-3) 0.65px, transparent 0.65px)", backgroundSize: "18px 18px", maskImage: "linear-gradient(to bottom, black, transparent)" }} />
        <div className="relative mx-auto max-w-3xl">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div><p className="text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: "var(--ink-3)" }}>Agent network</p><p className="mt-1 text-xs" style={{ color: "var(--ink-2)" }}>Specialists connected to your financial workspace</p></div>
            <span className="inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-[10px] font-semibold" style={{ borderColor: "var(--hairline)", background: "var(--surface)", color: running ? "var(--info)" : status === "complete" ? "var(--ok)" : "var(--ink-2)" }}>
              <motion.span className="relative flex size-2" animate={reduceMotion ? undefined : { scale: [1, 1.18, 1] }} transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}>
                <span className="absolute inline-flex size-full rounded-full opacity-50" style={{ background: "currentColor" }} /><span className="relative inline-flex size-2 rounded-full" style={{ background: "currentColor" }} />
              </motion.span>
              {running ? "Processing" : status === "complete" ? "Last run complete" : status === "error" ? "Needs attention" : "Standing by"}
            </span>
          </div>
          <div className="relative grid grid-cols-2 gap-3 lg:grid-cols-4">
            <svg aria-hidden="true" className="pointer-events-none absolute inset-0 hidden h-full w-full lg:block" viewBox="0 0 800 150" preserveAspectRatio="none" fill="none">
              {[100, 300, 500].map((x, i) => <g key={x}><path d={`M ${x} 74 H ${x + 100}`} stroke="var(--hairline-strong)" strokeWidth="1.5" strokeDasharray="4 7" /><motion.path d={`M ${x} 74 H ${x + 100}`} stroke="var(--color-accent)" strokeWidth="1.5" strokeDasharray="2 18" animate={reduceMotion ? undefined : { strokeDashoffset: [0, -40] }} transition={{ duration: 2.4 + i * 0.35, repeat: Infinity, ease: "linear" }} /></g>)}
            </svg>
            {[
              { name: "Financial analyst", detail: "Portfolio & ledger", icon: Activity, delay: 0 },
              { name: "Reconciliation", detail: `${flags.length} current flags`, icon: CheckCircle2, delay: 0.35 },
              { name: "Compliance", detail: "Fees, WHT & anomalies", icon: ShieldCheck, delay: 0.7 },
              { name: "Quality control", detail: "Evidence verification", icon: AlertTriangle, delay: 1.05 },
            ].map((agent) => {
              const Icon = agent.icon;
              return <motion.div key={agent.name} className="relative z-10 flex min-w-0 flex-col items-center rounded-xl border px-3 py-4 text-center" style={{ borderColor: running ? "var(--accent-20)" : "var(--hairline)", background: "var(--surface)" }} animate={reduceMotion ? undefined : { y: [0, -3, 0], borderColor: running ? ["var(--accent-20)", "var(--accent-40)", "var(--accent-20)"] : ["var(--hairline)", "var(--hairline-strong)", "var(--hairline)"] }} transition={{ duration: 3.6, delay: agent.delay, repeat: Infinity, ease: "easeInOut" }}>
                <div className="relative mb-2 flex size-10 items-center justify-center rounded-xl" style={{ background: "var(--accent-8)", color: running ? "var(--color-accent)" : "var(--ink-2)" }}>
                  {!reduceMotion && <motion.span className="absolute inset-0 rounded-xl" style={{ border: "1px solid var(--accent-20)" }} animate={{ scale: [1, 1.35], opacity: [0.5, 0] }} transition={{ duration: 2.4, delay: agent.delay, repeat: Infinity, ease: "easeOut" }} />}
                  <Icon size={18} />
                </div>
                <p className="w-full truncate text-[11px] font-semibold">{agent.name}</p><p className="mt-1 w-full truncate text-[10px]" style={{ color: "var(--ink-3)" }}>{agent.detail}</p>
                <span className="mt-2 inline-flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-wider" style={{ color: running ? "var(--info)" : status === "complete" ? "var(--ok)" : "var(--ink-3)" }}><span className={running ? "size-1.5 animate-pulse rounded-full" : "size-1.5 rounded-full"} style={{ background: "currentColor" }} />{running ? "Working" : status === "complete" ? "Complete" : "Ready"}</span>
              </motion.div>;
            })}
          </div>
          <div className="mt-4 flex items-center justify-center gap-2 text-[10px]" style={{ color: "var(--ink-3)" }}><motion.span animate={reduceMotion ? undefined : { opacity: [0.35, 1, 0.35] }} transition={{ duration: 2.6, repeat: Infinity }}><Sparkles size={12} /></motion.span>{running ? "Specialists are analysing the current dataset" : "Connected and ready when you need them"}</div>
        </div>
      </div>
      {error && <div className="px-5 py-3 text-xs" role="alert" style={{ color: "var(--bad)", background: "color-mix(in srgb, var(--bad) 5%, transparent)" }}>{error}</div>}
      {report && <div className="border-t px-5 py-5 sm:px-6" style={{ borderColor: "var(--hairline)" }}>
        <div className="mb-3 flex items-center justify-between gap-3"><p className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--color-accent)" }}>Agent findings</p><span className="text-[10px]" style={{ color: "var(--ink-3)" }}>Session report · not persisted</span></div>
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          {specialistReports.map((item) => <article key={item.specialist} className="rounded-lg p-3" style={{ background: "var(--surface-2)", border: "1px solid var(--hairline)" }}>
            <p className="mb-1 text-xs font-bold">{item.specialist}</p>
            <p className="whitespace-pre-wrap text-xs leading-5" style={{ color: "var(--ink-2)" }}>{item.findings}</p>
          </article>)}
        </div>
        <p className="mb-2 text-xs font-bold uppercase tracking-wider" style={{ color: "var(--ink-3)" }}>Quality-controlled synthesis</p>
        <div className="whitespace-pre-wrap text-sm leading-7" style={{ color: "var(--color-text)" }}>{report}</div>
      </div>}
      {!report && !error && <div className="px-5 py-4 sm:px-6">
        <p className="text-xs leading-5" style={{ color: "var(--ink-3)" }}>
          {transactions.length.toLocaleString()} ledger records · {flags.length} reconciliation flags · {currency}. Agent execution runs on Vercel; your Supabase records are only read by the dashboard and are never changed by this analysis.
        </p>
      </div>}
    </section>
  );
}
