import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { ArrowUpRight, Activity, BookOpen, ChartNoAxesCombined, CircleCheck, Clock3, FileCheck2, Layers3, ShieldCheck } from "lucide-react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { forecastNaive, useHistoricalSeries, useMarketStatus, usePsxQuote } from "@/lib/market";

type View = "market" | "ledger" | "predictions";

const demoRows = [
  { date: "11 Dec 2026", ticker: "OGDC", side: "BUY", quantity: "250", price: "312.40", amount: "78,100.00", status: "Posted" },
  { date: "10 Dec 2026", ticker: "MEBL", side: "BUY", quantity: "120", price: "428.15", amount: "51,378.00", status: "Posted" },
  { date: "09 Dec 2026", ticker: "FFC", side: "SELL", quantity: "80", price: "521.00", amount: "41,680.00", status: "Reviewed" },
  { date: "08 Dec 2026", ticker: "HBL", side: "BUY", quantity: "100", price: "186.75", amount: "18,675.00", status: "Posted" },
];

const tabs: { id: View; label: string; icon: typeof Activity; description: string }[] = [
  { id: "market", label: "Market", icon: Activity, description: "Exchange-wide market context and instrument-level price action." },
  { id: "ledger", label: "Ledger", icon: BookOpen, description: "Source-linked transactions, review states and a consistent trade history." },
  { id: "predictions", label: "Predictions", icon: ChartNoAxesCombined, description: "Historical prices alongside transparent, volatility-based scenarios." },
];

function money(value: number | undefined) {
  return value == null || !Number.isFinite(value) ? "—" : value.toLocaleString("en-PK", { maximumFractionDigits: 2 });
}

function Panel({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`min-w-0 rounded-xl border border-white/[.10] bg-[#151515] ${className}`}>{children}</div>;
}

export function ProductShowcase() {
  const [view, setView] = useState<View>("market");
  const status = useMarketStatus();
  const quote = usePsxQuote("KSE100");
  const marketHistory = useHistoricalSeries("KSE100", "1mo");
  const predictionHistory = useHistoricalSeries("KSE100", "1y");
  const predictionPoints = predictionHistory.data?.points ?? [];
  const closes = useMemo(() => predictionPoints.map((point) => point.price), [predictionPoints]);
  const latestClose = closes.at(-1);
  const forecast = latestClose && closes.length >= 40 ? forecastNaive(closes, 5) : null;
  const marketChart = (marketHistory.data?.points ?? []).slice(-42).map((point) => ({
    date: new Date(point.time).toLocaleDateString("en-PK", { day: "2-digit", month: "short" }),
    close: point.price,
  }));
  const predictionChart = useMemo(() => {
    const actual = predictionPoints.slice(-35).map((point) => ({
      date: new Date(point.time).toLocaleDateString("en-PK", { day: "2-digit", month: "short" }),
      actual: point.price, projected: null as number | null, lower: null as number | null, upper: null as number | null,
    }));
    if (!latestClose || closes.length < 40 || !actual.length) return actual;
    const future = Array.from({ length: 5 }, (_, index) => {
      const next = forecastNaive(closes, index + 1);
      return { date: `T+${index + 1}`, actual: null as number | null, projected: next?.central ?? null, lower: next?.low ?? null, upper: next?.high ?? null };
    });
    return [...actual, { ...actual[actual.length - 1]!, date: "Now" }, ...future];
  }, [predictionPoints, latestClose, closes]);

  return (
    <section id="product" className="psxl-section scroll-mt-16 px-5 py-24 sm:px-8 lg:py-32">
      <div className="mx-auto max-w-[1120px]">
        <div className="mx-auto mb-12 max-w-[650px] text-center">
          <p className="psxl-eyebrow">Inside PSXL</p>
          <h2 className="psxl-heading">The working surface behind every number.</h2>
          <p className="mt-4 text-[14px] leading-7 text-[#777]">Explore the market terminal, transaction ledger and forecast workspace — built from the product itself, not decorative mockups.</p>
        </div>

        <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0c0c0c] text-[#f1f1ef] shadow-2xl shadow-black/20">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3">
              <div className="flex size-8 items-center justify-center rounded-lg border border-white/15"><Layers3 size={15}/></div>
              <div><p className="text-[11px] font-semibold tracking-[.12em]">PSXL WORKSPACE</p><p className="mt-0.5 text-[10px] text-white/40">Product preview · read-only</p></div>
            </div>
            <div className="flex items-center gap-2 text-[10px] text-white/45"><span className="size-1.5 rounded-full bg-[#a7b89c]"/>{status.data?.session === "OPEN" ? "Market session open" : status.data?.session === "CLOSED" ? "Market closed" : "Market status"}<span className="hidden sm:inline">·</span><span className="hidden sm:inline">{quote.data?.meta?.freshness ?? "Loading data"}</span></div>
          </div>

          <div className="grid md:grid-cols-[220px_minmax(0,1fr)]">
            <nav aria-label="Product preview views" className="flex gap-1 overflow-x-auto border-b border-white/10 p-2 md:flex-col md:border-b-0 md:border-r md:p-3">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const active = view === tab.id;
                return <button key={tab.id} type="button" onClick={() => setView(tab.id)} aria-pressed={active} className={`flex shrink-0 items-center gap-3 rounded-lg px-3 py-3 text-left text-xs transition md:w-full ${active ? "bg-white text-[#111]" : "text-white/55 hover:bg-white/[.06] hover:text-white"}`}>
                  <Icon size={15}/><span className="font-medium">{tab.label}</span>{active && <span className="ml-auto hidden text-[9px] uppercase tracking-wider opacity-50 md:inline">Active</span>}
                </button>;
              })}
              <div className="mt-auto hidden border-t border-white/10 px-3 pt-4 text-[10px] leading-5 text-white/35 md:block">A read-only view of the product experience. Open the workspace to use the full tools.</div>
            </nav>

            <div className="min-w-0 p-3 sm:p-5 lg:p-6">
              <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                <div><p className="text-[9px] uppercase tracking-[.2em] text-white/40">Workspace / {view}</p><h3 className="mt-1 text-xl font-medium tracking-tight">{view === "market" ? "Market terminal" : view === "ledger" ? "Trade ledger" : "Prediction center"}</h3><p className="mt-1 max-w-xl text-[11px] leading-5 text-white/45">{tabs.find((tab) => tab.id === view)?.description}</p></div>
                <Link to={view === "market" ? "/app/market" : view === "ledger" ? "/app/ledger" : "/app/predictions"} className="inline-flex items-center gap-1.5 rounded-full border border-white/20 px-3 py-2 text-[10px] font-medium transition hover:bg-white hover:text-black">Open workspace <ArrowUpRight size={12}/></Link>
              </div>

              {view === "market" && <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
                  {[
                    ["Instrument", "KSE100"],
                    ["Last close", quote.data?.price == null ? "—" : money(quote.data.price)],
                    ["Change", quote.data?.changePercent == null ? "—" : `${quote.data.changePercent > 0 ? "+" : ""}${quote.data.changePercent.toFixed(2)}%`],
                    ["Data state", quote.data?.meta?.freshness ?? "Loading"],
                  ].map(([label, value]) => <Panel key={label} className="p-3"><p className="text-[9px] uppercase tracking-wider text-white/35">{label}</p><p className="mt-2 truncate text-sm font-medium tabular-nums">{value}</p></Panel>)}
                </div>
                <Panel className="p-3 sm:p-4"><div className="mb-3 flex items-center justify-between"><div><p className="text-xs font-medium">KSE-100 · price history</p><p className="mt-1 text-[10px] text-white/35">{marketHistory.data?.meta?.source ?? "PSX market data"} · {marketHistory.data?.meta?.freshness ?? "Awaiting feed"}</p></div><span className="text-[9px] text-white/35">1M</span></div><div className="h-[230px]">
                  {marketChart.length ? <ResponsiveContainer width="100%" height="100%"><LineChart data={marketChart} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}><CartesianGrid stroke="rgba(255,255,255,.08)" vertical={false}/><XAxis dataKey="date" tick={{ fontSize: 9, fill: "#777" }} axisLine={false} tickLine={false} minTickGap={25}/><YAxis tick={{ fontSize: 9, fill: "#777" }} axisLine={false} tickLine={false} width={52} domain={["auto","auto"]}/><Tooltip contentStyle={{ background: "#111", border: "1px solid #333", borderRadius: 8, fontSize: 10 }}/><Line dataKey="close" type="monotone" stroke="#e6e6e2" strokeWidth={1.8} dot={false}/></LineChart></ResponsiveContainer> : <div className="flex h-full items-center justify-center text-xs text-white/40">{marketHistory.isLoading ? "Loading PSX history…" : "Historical series is not currently available."}</div>}
                </div></Panel>
              </div>}

              {view === "ledger" && <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2">
                  {[["Records","04"],["Posted","03"],["Needs review","01"]].map(([label,value]) => <Panel key={label} className="p-3"><p className="text-[9px] uppercase tracking-wider text-white/35">{label}</p><p className="mt-2 text-lg font-medium tabular-nums">{value}</p></Panel>)}
                </div>
                <Panel className="overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-3 py-3"><div><p className="text-xs font-medium">Recent transactions</p><p className="mt-1 text-[10px] text-white/35">Illustrative records · not customer data</p></div><span className="inline-flex items-center gap-1 text-[9px] text-white/45"><ShieldCheck size={12}/> Source-linked workflow</span></div>
                  <div className="overflow-x-auto"><table className="w-full min-w-[610px] text-left text-[10px]"><thead className="bg-white/[.035] text-[9px] uppercase tracking-wider text-white/35"><tr>{["Date","Instrument","Side","Quantity","Price (PKR)","Gross (PKR)","State"].map((heading) => <th key={heading} className="px-3 py-3 font-medium">{heading}</th>)}</tr></thead><tbody>{demoRows.map((row) => <tr key={row.ticker} className="border-t border-white/[.07]"><td className="whitespace-nowrap px-3 py-3 text-white/45">{row.date}</td><td className="px-3 py-3 font-semibold">{row.ticker}</td><td className="px-3 py-3"><span className={row.side === "BUY" ? "text-[#aab8d1]" : "text-[#b8c6a7]"}>{row.side}</span></td><td className="px-3 py-3 tabular-nums">{row.quantity}</td><td className="px-3 py-3 tabular-nums">{row.price}</td><td className="px-3 py-3 tabular-nums">{row.amount}</td><td className="px-3 py-3"><span className="inline-flex items-center gap-1 text-white/55">{row.status === "Posted" ? <CircleCheck size={11}/> : <Clock3 size={11}/>} {row.status}</span></td></tr>)}</tbody></table></div>
                  <div className="flex items-center gap-2 border-t border-white/10 px-3 py-3 text-[10px] text-white/40"><FileCheck2 size={12}/> Every posted entry retains its review state and source context.</div>
                </Panel>
              </div>}

              {view === "predictions" && <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
                  {[["Latest close", latestClose ? money(latestClose) : "—"],["5-session estimate", forecast ? money(forecast.central) : "—"],["Lower scenario", forecast ? money(forecast.low) : "—"],["Upper scenario", forecast ? money(forecast.high) : "—"]].map(([label,value]) => <Panel key={label} className="p-3"><p className="text-[9px] uppercase tracking-wider text-white/35">{label}</p><p className="mt-2 truncate text-sm font-medium tabular-nums">{value}</p></Panel>)}
                </div>
                <Panel className="p-3 sm:p-4"><div className="mb-3 flex items-center justify-between"><div><p className="text-xs font-medium">KSE-100 · projected price path</p><p className="mt-1 text-[10px] text-white/35">Historical EOD series + 5-session model scenario</p></div><span className="text-[9px] text-white/35">MODEL VIEW</span></div><div className="h-[230px]">
                  {predictionChart.length >= 40 ? <ResponsiveContainer width="100%" height="100%"><LineChart data={predictionChart} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}><CartesianGrid stroke="rgba(255,255,255,.08)" vertical={false}/><XAxis dataKey="date" tick={{ fontSize: 9, fill: "#777" }} axisLine={false} tickLine={false} minTickGap={25}/><YAxis tick={{ fontSize: 9, fill: "#777" }} axisLine={false} tickLine={false} width={52} domain={["auto","auto"]}/><Tooltip contentStyle={{ background: "#111", border: "1px solid #333", borderRadius: 8, fontSize: 10 }}/><Line dataKey="actual" name="Historical close" type="monotone" stroke="#e6e6e2" strokeWidth={1.8} dot={false}/><Line dataKey="projected" name="Central scenario" type="monotone" stroke="#b9b9b2" strokeWidth={2} strokeDasharray="5 4" dot={false}/><Line dataKey="lower" name="Lower scenario" type="monotone" stroke="#b98d8d" strokeWidth={1.2} strokeDasharray="3 4" dot={false}/><Line dataKey="upper" name="Upper scenario" type="monotone" stroke="#9eae91" strokeWidth={1.2} strokeDasharray="3 4" dot={false}/></LineChart></ResponsiveContainer> : <div className="flex h-full items-center justify-center px-4 text-center text-xs text-white/40">{predictionHistory.isLoading ? "Loading historical data for the forecast…" : "At least 40 historical closes are required for this model scenario."}</div>}
                </div></Panel>
                <p className="flex items-start gap-2 px-1 text-[10px] leading-5 text-white/40"><ShieldCheck size={12} className="mt-0.5 shrink-0"/> Scenario estimates are model outputs, not guaranteed returns or investment recommendations. The lower and upper bounds are volatility-based ranges, not calibrated confidence intervals.</p>
              </div>}
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 px-4 py-3 text-[9px] text-white/35 sm:px-6"><span>PSXL · Financial records, reconciled with evidence.</span><span className="inline-flex items-center gap-1"><ShieldCheck size={11}/> Read-only preview <span className="mx-1">·</span> Live market feed where available</span></div>
        </div>
        <p className="mt-4 text-center text-[10px] text-[#777]">Market and prediction panels use PSXL's market-data and forecasting modules. Ledger rows are sample data for the public preview.</p>
      </div>
    </section>
  );
}
