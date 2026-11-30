import { useMemo, useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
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
  const activityData = useMemo(() => { const counts = new Map<string, number>(); for (const tx of transactions) { const day = tx.trade_date ? new Date(tx.trade_date).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "Unknown"; counts.set(day, (counts.get(day) ?? 0) + 1); } return [...counts.entries()].slice(-14).map(([day, records]) => ({ day, records })); }, [transactions]);
  const mixData = useMemo(() => { const counts = new Map<string, number>(); for (const tx of transactions) { const action = (tx.action || "Other").toUpperCase(); counts.set(action, (counts.get(action) ?? 0) + 1); } return [...counts.entries()].sort((a,b) => b[1]-a[1]).slice(0,6).map(([action,count]) => ({ action,count })); }, [transactions]);
  const severityData = useMemo(() => { const counts = new Map<string, number>(); for (const flag of flags) { const severity = (flag.severity || "Unspecified").toLowerCase(); counts.set(severity, (counts.get(severity) ?? 0) + 1); } return [...counts.entries()].map(([severity,count]) => ({ severity, count })); }, [flags]);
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

      <div className="grid gap-3 xl:grid-cols-[1.5fr_1fr]">
        <div className="rounded-xl border p-4 sm:p-5" style={{background:"var(--surface)",borderColor:border}}>
          <div className="mb-3"><p className="text-sm font-semibold">Ledger activity</p><p className="text-xs" style={{color:faint}}>Real transaction records by trade date · latest 14 groups</p></div>
          <div className="h-52">{activityData.length ? <ResponsiveContainer width="100%" height="100%"><AreaChart data={activityData} margin={{top:8,right:8,left:-22,bottom:0}}><defs><linearGradient id="agentActivityFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--color-accent)" stopOpacity={.22}/><stop offset="95%" stopColor="var(--color-accent)" stopOpacity={.01}/></linearGradient></defs><CartesianGrid stroke="var(--hairline)" strokeDasharray="3 3" vertical={false}/><XAxis dataKey="day" tick={{fill:"var(--ink-3)",fontSize:10}} axisLine={false} tickLine={false}/><YAxis allowDecimals={false} tick={{fill:"var(--ink-3)",fontSize:10}} axisLine={false} tickLine={false}/><Tooltip cursor={{ fill: "transparent", stroke: "var(--hairline-strong)", strokeDasharray: "3 3" }} contentStyle={{ background: "var(--color-sheet)", border: "1px solid var(--hairline-strong)", borderRadius: 10, color: "var(--color-text)", fontSize: 11, boxShadow: "var(--shadow-hover)" }} labelStyle={{ color: "var(--color-text)", fontWeight: 600 }} itemStyle={{ color: "var(--color-text)" }} wrapperStyle={{ zIndex: 20, outline: "none" }}/><Area type="monotone" dataKey="records" name="Records" stroke="var(--color-accent)" strokeWidth={2} fill="url(#agentActivityFill)"/></AreaChart></ResponsiveContainer> : <div className="flex h-full flex-col items-center justify-center text-center"><Activity size={20} style={{color:faint}}/><p className="mt-2 text-xs font-medium">No dated transactions yet</p><p className="mt-1 text-[10px]" style={{color:faint}}>Import or sync ledger records to populate this chart.</p></div>}</div>
        </div>
        <div className="rounded-xl border p-4 sm:p-5" style={{background:"var(--surface)",borderColor:border}}>
          <div className="mb-3"><p className="text-sm font-semibold">Transaction mix</p><p className="text-xs" style={{color:faint}}>Distribution by recorded action</p></div>
          <div className="h-52">{mixData.length ? <ResponsiveContainer width="100%" height="100%"><BarChart data={mixData} layout="vertical" margin={{top:2,right:12,left:4,bottom:0}}><CartesianGrid stroke="var(--hairline)" strokeDasharray="3 3" horizontal={false}/><XAxis type="number" allowDecimals={false} tick={{fill:"var(--ink-3)",fontSize:10}} axisLine={false} tickLine={false}/><YAxis type="category" dataKey="action" width={54} tick={{fill:"var(--ink-2)",fontSize:10}} axisLine={false} tickLine={false}/><Tooltip cursor={{ stroke: "var(--hairline-strong)", strokeDasharray: "3 3" }} contentStyle={{ background: "var(--color-sheet)", border: "1px solid var(--hairline-strong)", borderRadius: 10, color: "var(--color-text)", fontSize: 11, boxShadow: "var(--shadow-hover)" }} labelStyle={{ color: "var(--color-text)", fontWeight: 600 }} itemStyle={{ color: "var(--color-text)" }} wrapperStyle={{ zIndex: 20, outline: "none" }}/><Bar dataKey="count" name="Records" fill="var(--color-accent)" radius={[0,4,4,0]} barSize={17} activeBar={{ fill: "var(--color-accent)", fillOpacity: 0.72, stroke: "var(--color-accent)" }}/></BarChart></ResponsiveContainer> : <div className="flex h-full items-center justify-center text-xs" style={{color:faint}}>No transaction actions available</div>}</div>
        </div>
      </div>
      <div className="grid gap-3 lg:grid-cols-[1fr_1.35fr]">
        <div className="rounded-xl border p-4 sm:p-5" style={{background:"var(--surface)",borderColor:border}}>
          <p className="text-sm font-semibold">Exception signals</p><p className="mb-4 text-xs" style={{color:faint}}>Current flags grouped by severity</p>
          {severityData.length ? <div className="space-y-3">{severityData.map(item=><div key={item.severity}><div className="mb-1 flex justify-between text-xs"><span className="capitalize">{item.severity}</span><strong className="tabular-nums">{item.count}</strong></div><div className="h-2 overflow-hidden rounded-full" style={{background:"var(--surface-sunken)"}}><div className="h-full rounded-full" style={{width:`${flags.length ? item.count/flags.length*100 : 0}%`,background:item.severity.includes("high")||item.severity.includes("critical")?"var(--bad)":item.severity.includes("medium")?"var(--warn)":"var(--color-accent)"}}/></div></div>)}</div> : <p className="py-8 text-center text-xs" style={{color:faint}}>No exceptions recorded. New reconciliation signals will appear here.</p>}
        </div>
      </div>
      <div className="rounded-xl border" style={{ background: "var(--surface)", borderColor: border }}>
        <div className="flex items-center justify-between border-b px-4 py-3" style={{ borderColor: border }}>
          <div><p className="text-sm font-semibold">Agent workflow</p><p className="text-xs" style={{ color: faint }}>Specialists collaborate on one evidence-based review</p></div>
          <span className="text-[10px] font-medium" style={{ color: faint }}>READ-ONLY</span>
        </div>
        <div className="grid divide-y sm:grid-cols-4 sm:divide-x sm:divide-y-0" style={{ borderColor: border }}>
          {specialists.map((agent) => { const Icon = agent.icon; return <div key={agent.name} className="flex items-center gap-3 px-4 py-3">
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
