import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, CheckCircle2, CircleAlert, Eye, FileCheck2, LockKeyhole, Sparkles, TrendingUp } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { LogoIcon } from "@/components/brand/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { DEMO_RECONCILIATION_FLAGS, DEMO_TRANSACTIONS } from "@/lib/demo-data";

export const Route = createFileRoute("/demo")({
  head: () => ({
    meta: [
      { title: "PSXL Demo Workspace — Fictitious Ledger Data" },
      { name: "description", content: "Explore PSXL with a read-only demo workspace containing fictitious Pakistan-focused ledger, reconciliation and portfolio data." },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "PSXL Demo Workspace" },
      { property: "og:description", content: "Explore a read-only PSXL ledger with fictitious data." },
    ],
  }),
  component: DemoWorkspace,
});

const performance = [
  { month: "Mar", value: 820000 },
  { month: "Apr", value: 856000 },
  { month: "May", value: 848000 },
  { month: "Jun", value: 904000 },
  { month: "Jul", value: 938000 },
  { month: "Aug", value: 982000 },
];

const money = (value: number) => `PKR ${Math.round(value).toLocaleString("en-PK")}`;

function DemoWorkspace() {
  const buys = DEMO_TRANSACTIONS.filter((transaction) => transaction.action === "BUY").length;
  const reviewCount = DEMO_TRANSACTIONS.filter((transaction) => transaction.status === "needs_review").length;
  const invested = DEMO_TRANSACTIONS.filter((transaction) => transaction.action === "BUY")
    .reduce((total, transaction) => total + transaction.quantity * transaction.price + transaction.fees, 0);
  const recent = DEMO_TRANSACTIONS.slice().reverse().slice(0, 5);

  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-20 border-b bg-background/90 px-4 py-4 backdrop-blur sm:px-8" style={{ borderColor: "var(--hairline)" }}>
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-4">
          <Link to="/" aria-label="PSXL home" className="flex items-center gap-3">
            <LogoIcon size={30} />
            <span className="hidden text-xs font-semibold uppercase tracking-[.18em] text-muted-foreground sm:inline">Demo workspace</span>
          </Link>
          <div className="flex items-center gap-2">
            <span className="hidden rounded-full border px-3 py-1.5 text-[11px] font-medium text-muted-foreground sm:inline-flex" style={{ borderColor: "var(--hairline)" }}>Read-only · fictitious data</span>
            <ThemeToggle />
            <Link to="/signup" className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground">Create workspace <ArrowRight size={13} /></Link>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1280px] space-y-6 px-4 py-6 sm:px-8 sm:py-8">
        <section className="rounded-2xl border p-5 sm:p-7" style={{ borderColor: "var(--hairline)", background: "linear-gradient(135deg, color-mix(in srgb, var(--color-accent) 9%, var(--surface)), var(--surface))" }}>
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[.16em]" style={{ background: "var(--accent-10)", color: "var(--color-accent)" }}><Eye size={13} /> Sample account · PSX + NSE</div>
              <h1 className="max-w-2xl text-2xl font-bold tracking-tight sm:text-3xl">A calmer view of your financial records.</h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">This is what PSXL feels like day to day: source-linked trades, a live-looking ledger, clear exceptions and a review queue that does not hide the details.</p>
            </div>
            <Link to="/signup" className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full border px-4 py-2.5 text-xs font-semibold transition hover:bg-surface-hover" style={{ borderColor: "var(--hairline)" }}>Use your real records <ArrowRight size={13} /></Link>
          </div>
        </section>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            ["Ledger value", money(982400), "+4.7% across six months", TrendingUp, "var(--ok)"],
            ["Invested capital", money(invested), `${buys} buy records in sample`, FileCheck2, "var(--color-accent)"],
            ["Records reconciled", `${DEMO_TRANSACTIONS.length - reviewCount}/${DEMO_TRANSACTIONS.length}`, "source-linked and reviewable", CheckCircle2, "var(--ok)"],
            ["Needs attention", String(reviewCount + DEMO_RECONCILIATION_FLAGS.length), "exceptions ready for review", CircleAlert, "var(--warn)"],
          ].map(([label, value, sub, Icon, color]) => (
            <div key={String(label)} className="rounded-2xl border bg-surface p-5" style={{ borderColor: "var(--hairline)" }}>
              <div className="flex items-center justify-between"><p className="text-xs font-medium text-muted-foreground">{label}</p><Icon size={16} style={{ color: String(color) }} /></div>
              <p className="mt-3 text-2xl font-bold tracking-tight">{value}</p>
              <p className="mt-1 text-xs text-muted-foreground">{sub}</p>
            </div>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
          <section className="rounded-2xl border bg-surface p-5 sm:p-6" style={{ borderColor: "var(--hairline)" }}>
            <div className="mb-5 flex items-start justify-between gap-4"><div><p className="text-sm font-semibold">Portfolio movement</p><p className="mt-1 text-xs text-muted-foreground">Fictitious sample balance · PKR</p></div><span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold" style={{ background: "color-mix(in srgb, var(--ok) 10%, transparent)", color: "var(--ok)" }}><TrendingUp size={12} /> 4.7%</span></div>
            <div className="h-[280px] w-full"><ResponsiveContainer width="100%" height="100%"><AreaChart data={performance} margin={{ top: 10, right: 4, left: -18, bottom: 0 }}><defs><linearGradient id="demoFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.28} /><stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0.02} /></linearGradient></defs><CartesianGrid vertical={false} stroke="var(--hairline)" /><XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: "var(--ink-3)", fontSize: 11 }} /><YAxis axisLine={false} tickLine={false} tick={{ fill: "var(--ink-3)", fontSize: 10 }} tickFormatter={(value) => `${Math.round(value / 1000)}k`} /><Tooltip formatter={(value) => money(Number(value))} contentStyle={{ borderRadius: 12, border: "1px solid var(--hairline)", background: "var(--surface)", fontSize: 12 }} /><Area type="monotone" dataKey="value" stroke="var(--chart-1)" strokeWidth={2.5} fill="url(#demoFill)" /></AreaChart></ResponsiveContainer></div>
          </section>

          <section className="rounded-2xl border bg-surface p-5 sm:p-6" style={{ borderColor: "var(--hairline)" }}>
            <div className="mb-5 flex items-start justify-between"><div><p className="text-sm font-semibold">Review queue</p><p className="mt-1 text-xs text-muted-foreground">What PSXL wants you to look at</p></div><Sparkles size={16} style={{ color: "var(--color-accent)" }} /></div>
            <div className="space-y-3">{DEMO_RECONCILIATION_FLAGS.map((flag) => <div key={flag.id} className="rounded-xl border p-3" style={{ borderColor: "var(--hairline)" }}><div className="flex items-center justify-between gap-3"><span className="text-xs font-semibold">{flag.flag_type}</span><span className="text-[10px] font-semibold uppercase" style={{ color: flag.severity === "bad" ? "var(--bad)" : "var(--warn)" }}>{flag.severity === "bad" ? "High" : "Review"}</span></div><p className="mt-1 text-xs leading-5 text-muted-foreground">{flag.description}</p></div>)}</div>
          </section>
        </div>

        <section className="rounded-2xl border bg-surface" style={{ borderColor: "var(--hairline)" }}>
          <div className="flex items-center justify-between border-b px-5 py-4" style={{ borderColor: "var(--hairline)" }}><div><p className="text-sm font-semibold">Recent ledger activity</p><p className="mt-1 text-xs text-muted-foreground">Every row keeps its source and review status.</p></div><LockKeyhole size={16} className="text-muted-foreground" /></div>
          <div className="divide-y" style={{ borderColor: "var(--hairline)" }}>{recent.map((transaction) => <div key={transaction.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"><div className="flex items-center gap-3"><span className="flex size-9 items-center justify-center rounded-xl text-xs font-bold" style={{ background: transaction.action === "SELL" ? "color-mix(in srgb, var(--ok) 10%, transparent)" : "var(--accent-10)", color: transaction.action === "SELL" ? "var(--ok)" : "var(--color-accent)" }}>{transaction.action.slice(0, 1)}</span><div><p className="text-sm font-semibold">{transaction.action} {transaction.ticker}</p><p className="text-xs text-muted-foreground">{transaction.quantity.toLocaleString()} units · {transaction.exchange} · {transaction.trade_date}</p></div></div><div className="text-right"><p className="text-sm font-semibold">{money(transaction.quantity * transaction.price)}</p><p className="text-[10px] uppercase tracking-wide text-muted-foreground">{transaction.status === "needs_review" ? "Needs review" : "Posted"}</p></div></div>)}</div>
        </section>

        <div className="flex flex-col items-center justify-between gap-4 rounded-2xl border px-5 py-5 text-center sm:flex-row sm:text-left" style={{ borderColor: "var(--hairline)", background: "var(--surface)" }}><div><p className="text-sm font-semibold">Ready to see your own ledger?</p><p className="mt-1 text-xs text-muted-foreground">Connect a source or log a trade in seconds. Your records stay private to your workspace.</p></div><Link to="/signup" className="inline-flex shrink-0 items-center gap-2 rounded-full bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground">Start with PSXL <ArrowRight size={13} /></Link></div>
      </div>
    </main>
  );
}
