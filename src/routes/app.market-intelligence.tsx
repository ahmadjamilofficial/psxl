import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  Activity, ArrowDownLeft, ArrowUpRight, Banknote, Blocks, ChartNoAxesCombined,
  CircleDollarSign, Clock3, CreditCard, ExternalLink, Layers3, RefreshCw,
  ShieldCheck, Wallet,
} from "lucide-react";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { useAuth } from "@/lib/auth-context";
import { useTransactions } from "@/lib/data-hooks";
import { currencyForExchange } from "@/lib/market-currency";
import { supabase } from "@/lib/supabase";
const db = supabase as unknown as SupabaseClient;
import { PortfolioMarketTerminal } from "@/components/portfolio/PortfolioMarketTerminal";
import { PortfolioAnalyticsLab } from "@/components/portfolio/PortfolioAnalyticsLab";

export const Route = createFileRoute("/app/market-intelligence")({
  component: FinancialWorld,
});

type AccountRow = {
  id: string; connection_id: string; external_id: string; account_type: string;
  currency: string; balance: number | null; available: number | null; as_of: string;
};
type ConnectionRow = { id: string; provider: string; category: string; label: string; status: string; last_sync_at: string | null; last_sync_status: string | null; };
type WatchItem = { id:string; symbol:string; exchange:string; note:string|null; created_at:string; };
type ProviderTx = {
  id: string; connection_id: string; account_external_id: string | null;
  kind: string; side: string | null; instrument: string | null;
  amount: number | null; quantity: number | null; price: number | null;
  fees: number; currency: string; occurred_at: string;
};
const sheet = { borderColor: "var(--hairline)", background: "var(--color-sheet)" };
const fmt = (n: number, currency: string) => {
  try {
    if (/^[A-Z]{3}$/.test(currency)) return new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 2 }).format(n);
  } catch { /* Crypto and provider-specific units are displayed as a code + amount. */ }
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 4 }).format(n) + " " + currency;
};
const dateLabel = (value: string) => new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric" });

function Metric({ label, value, detail, icon: Icon }: { label: string; value: string; detail: string; icon: typeof Activity }) {
  return <section className="min-w-0 border p-4 sm:p-5" style={sheet}>
    <div className="flex items-center justify-between gap-3"><p className="text-xs font-medium" style={{color:"var(--ink-3)"}}>{label}</p><Icon size={16} style={{color:"var(--ink-3)"}}/></div>
    <p className="tnum mt-3 truncate text-2xl font-semibold tracking-tight">{value}</p>
    <p className="mt-1 text-xs" style={{color:"var(--ink-3)"}}>{detail}</p>
  </section>;
}

function FinancialWorld() {
  const { profile, user } = useAuth();
  const orgId = profile?.org_id;
  const ledger = useTransactions(orgId);
  const queryClient = useQueryClient();
  const [watchSymbol, setWatchSymbol] = useState("AAPL");
  const [watchExchange, setWatchExchange] = useState("NASDAQ");
  const [watchEnabled, setWatchEnabled] = useState(false);
  const [activityCurrency, setActivityCurrency] = useState("");
  const [accountChartCurrency, setAccountChartCurrency] = useState("");
  const [watchlistNotice, setWatchlistNotice] = useState<string | null>(null);
  const [watchlistBusy, setWatchlistBusy] = useState(false);
  const [actionTicker, setActionTicker] = useState("AAPL");
  const [actionExchange, setActionExchange] = useState("NASDAQ");
  const [actionType, setActionType] = useState("cash_dividend");
  const [actionDate, setActionDate] = useState(new Date().toISOString().slice(0,10));
  const [actionRatio, setActionRatio] = useState("2");
  const [actionDividend, setActionDividend] = useState("0.25");
  const [actionCurrency, setActionCurrency] = useState("USD");
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [actionEvidence, setActionEvidence] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const [eventImportBusy, setEventImportBusy] = useState(false);
  const [snapshotDate, setSnapshotDate] = useState(new Date().toISOString().slice(0,10));
  const [snapshotCurrency, setSnapshotCurrency] = useState("USD");
  const [snapshotValue, setSnapshotValue] = useState("");
  const [snapshotFlow, setSnapshotFlow] = useState("0");
  const [snapshotCash, setSnapshotCash] = useState("");
  const [snapshotHoldings, setSnapshotHoldings] = useState("");
  const [snapshotNotice, setSnapshotNotice] = useState<string | null>(null);
  const [snapshotBusy, setSnapshotBusy] = useState(false);

  const accounts = useQuery({
    queryKey: ["universal-financial-accounts", orgId],
    enabled: !!orgId,
    queryFn: async () => {
      const [a, c] = await Promise.all([
        supabase.from("provider_accounts").select("id,connection_id,external_id,account_type,currency,balance,available,as_of").eq("org_id", orgId!).order("as_of", {ascending:false}),
        supabase.from("provider_connections").select("id,provider,category,label,status,last_sync_at,last_sync_status").eq("org_id", orgId!).order("created_at", {ascending:false}),
      ]);
      if (a.error) throw a.error;
      if (c.error) throw c.error;
      return { accounts: (a.data ?? []) as AccountRow[], connections: (c.data ?? []) as ConnectionRow[] };
    },
    staleTime: 30_000,
  });
  const watchlist = useQuery({
    queryKey: ["universal-financial-watchlist", orgId],
    enabled: !!orgId,
    queryFn: async () => {
      const { data, error } = await db.from("financial_watchlist_items")
        .select("id,symbol,exchange,note,created_at").eq("org_id", orgId!)
        .order("created_at", { ascending: false }).limit(100);
      if (error) throw error;
      return (data ?? []) as WatchItem[];
    },
    staleTime: 30_000,
  });
  const corporateActions = useQuery({
    queryKey: ["portfolio-corporate-actions", orgId],
    enabled: !!orgId,
    queryFn: async () => {
      const { data, error } = await db.from("portfolio_corporate_actions")
        .select("id,ticker,exchange,action_type,ex_date,record_date,payment_date,split_ratio,cash_per_share,currency,source,verification_status,notes")
        .eq("org_id", orgId!).order("ex_date", { ascending: false }).limit(200);
      if (error) throw error;
      return (data ?? []) as Array<{id:string;ticker:string;exchange:string;action_type:string;ex_date:string;split_ratio:number|null;cash_per_share:number|null;currency:string|null;source:string;evidence_url:string|null;verification_status:string;verified_by:string|null;verified_at:string|null;notes:string|null}>;
    },
    staleTime: 30_000,
  });
  const saveValuationSnapshot = async () => {
    if (!orgId) return;
    const value = Number(snapshotValue), flow = Number(snapshotFlow);
    const cash = snapshotCash === "" ? null : Number(snapshotCash);
    const holdings = snapshotHoldings === "" ? null : Number(snapshotHoldings);
    if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(snapshotDate) || !/^[A-Z]{3}$/.test(snapshotCurrency) || !Number.isFinite(value) || value <= 0 || !Number.isFinite(flow) || (cash != null && (!Number.isFinite(cash) || cash < 0)) || (holdings != null && (!Number.isFinite(holdings) || holdings < 0)) || (cash != null && holdings != null && Math.abs(cash + holdings - value) > Math.max(0.01, value * 0.0001))) {
      setSnapshotNotice("Enter a valid date, currency and positive total value. If both cash and holdings are entered, they must reconcile to total value."); return;
    }
    setSnapshotBusy(true); setSnapshotNotice(null);
    const { error } = await db.from("portfolio_valuation_snapshots").upsert({
      org_id: orgId, snapshot_date: snapshotDate, currency: snapshotCurrency,
      portfolio_value: value, external_flow: flow, cash_value: cash,
      holdings_value: holdings, valuation_complete: true, source: "manual_owner_confirmed",
      metadata: { confirmed_by_profile: profile?.profile_id ?? null, note: "Owner/admin confirmed complete valuation." },
    } as never, { onConflict: "org_id,snapshot_date,currency" });
    setSnapshotBusy(false);
    if (error) setSnapshotNotice(error.message);
    else {
      setSnapshotNotice("Complete valuation snapshot saved. TWRR and benchmark history will refresh.");
      await queryClient.invalidateQueries({ queryKey: ["portfolio-valuation-snapshots"] });
    }
  };
  const importProviderEvents = async () => {
    if (!orgId) return;
    setEventImportBusy(true); setActionNotice(null);
    try {
      const response = await fetch(`/api/market-events?symbol=${encodeURIComponent(actionTicker.trim().toUpperCase())}&exchange=${encodeURIComponent(actionExchange.trim().toUpperCase())}`, { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Provider event discovery failed.");
      let added = 0, duplicates = 0;
      for (const event of (payload.events ?? []) as Array<Record<string, unknown>>) {
        const { error } = await db.from("portfolio_corporate_actions").insert({
          org_id: orgId, ticker: actionTicker.trim().toUpperCase(), exchange: actionExchange.trim().toUpperCase(),
          action_type: event.action_type, ex_date: event.ex_date, split_ratio: event.split_ratio ?? null,
          cash_per_share: event.cash_per_share ?? null, currency: event.currency || null,
          source: "yahoo_finance", source_event_id: event.source_event_id,
          evidence_url: event.evidence_url, verification_status: "pending",
          notes: "Provider-discovered event. Confirm against an official issuer/exchange announcement before verification.",
        } as never);
        if (error?.code === "23505") duplicates++;
        else if (error) throw new Error(error.message);
        else added++;
      }
      setActionNotice(`Imported ${added} pending event(s) from ${payload.source}; skipped ${duplicates} already registered. Provider history is not official verification.`);
      await corporateActions.refetch();
    } catch (error) {
      setActionNotice((error as Error).message);
    } finally { setEventImportBusy(false); }
  };
  const verifyCorporateAction = async (id: string) => {
    if (!user?.id || !actionEvidence.trim() || !/^https:\/\//i.test(actionEvidence.trim())) {
      setActionNotice("Add a publicly accessible https evidence URL before verifying an event."); return;
    }
    const { error } = await db.from("portfolio_corporate_actions").update({
      verification_status: "verified", evidence_url: actionEvidence.trim(),
      verified_by: user.id, verified_at: new Date().toISOString(),
    } as never).eq("id", id).eq("org_id", orgId!);
    if (error) setActionNotice(error.message);
    else { setActionNotice("Event marked verified with an evidence reference. Verified split adjustments now affect derived open-position quantities; source ledger rows remain unchanged."); await corporateActions.refetch(); }
  };
  const saveCorporateAction = async () => {
    if (!orgId) return;
    setActionBusy(true); setActionNotice(null);
    const split = actionType === "split" || actionType === "reverse_split";
    const dividend = actionType === "cash_dividend";
    const { error } = await db.from("portfolio_corporate_actions").insert({
      org_id: orgId, ticker: actionTicker.trim().toUpperCase(), exchange: actionExchange.trim().toUpperCase(),
      action_type: actionType, ex_date: actionDate,
      split_ratio: split ? Number(actionRatio) : null,
      cash_per_share: dividend ? Number(actionDividend) : null,
      currency: dividend ? actionCurrency : null,
      source: "manual_admin_entry", verification_status: "pending",
      notes: "Manually entered; independent source verification required before applying to holdings or tax lots.",
    } as never);
    setActionBusy(false);
    if (error) setActionNotice(error.code === "23505" ? "This action is already registered." : error.message);
    else { setActionNotice("Corporate action recorded as pending verification. It has not changed holdings or tax lots."); await corporateActions.refetch(); }
  };
  const providerActivity = useQuery({
    queryKey: ["universal-financial-activity", orgId],
    enabled: !!orgId,
    queryFn: async () => {
      const { data, error } = await supabase.from("provider_transactions")
        .select("id,connection_id,account_external_id,kind,side,instrument,amount,quantity,price,fees,currency,occurred_at")
        .eq("org_id", orgId!).order("occurred_at", {ascending:false}).limit(500);
      if (error) throw error;
      return (data ?? []) as ProviderTx[];
    },
    staleTime: 30_000,
  });
  const quotes = useQuery({
    queryKey: ["financial-world-watch", watchSymbol, watchExchange],
    enabled: watchEnabled && /^[A-Z0-9.^&_-]{1,20}$/i.test(watchSymbol.trim()),
    queryFn: async () => {
      const res = await fetch("/api/market-data", { method:"POST", headers:{"Content-Type":"application/json","Accept":"application/json"}, body:JSON.stringify({tickers:[{ticker:watchSymbol.trim().toUpperCase(),exchange:watchExchange}]}) });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Quote request failed");
      const quote = body.prices?.[0];
      if (!quote) throw new Error("The provider returned no quote for this symbol.");
      return quote as {ticker:string;exchange:string;price:number;change:number;changePercent:number;currency:string;lastUpdated:string};
    },
    retry: 2,
    staleTime: 60_000,
  });

  const txs = ledger.data ?? [];
  const posted = txs.filter(t => t.status === "posted");
  const instrumentMap = new Map<string,{ticker:string;exchange:string;currency:string}>();
  for (const t of posted) {
    if (t.action === "DIV") continue;
    const ticker = t.ticker?.trim().toUpperCase(), exchange = t.exchange?.trim().toUpperCase();
    if (ticker && exchange) instrumentMap.set(exchange+":"+ticker,{ticker,exchange,currency:t.currency ?? currencyForExchange(exchange)});
  }
  const instruments = [...instrumentMap.values()];
  const accountData = accounts.data?.accounts ?? [];
  const connectionData = accounts.data?.connections ?? [];
  const providerRows = providerActivity.data ?? [];
  const accountByConnection = new Map(connectionData.map(c=>[c.id,c]));
  const totalAccounts = accountData.length;
  const connectedCount = connectionData.filter(c=>c.status==="connected").length;
  const balancesByCurrency = useMemo(() => {
    const grouped = new Map<string,number>();
    for (const a of accountData) if (typeof a.balance === "number" && Number.isFinite(a.balance)) grouped.set(a.currency,(grouped.get(a.currency)??0)+a.balance);
    return [...grouped.entries()].map(([currency,balance])=>({currency,balance})).sort((a,b)=>Math.abs(b.balance)-Math.abs(a.balance));
  }, [accountData]);
  const accountCurrencies = [...new Set(accountData.map(a => a.currency).filter(Boolean))].sort();
  const activeAccountCurrency = accountCurrencies.includes(accountChartCurrency)
    ? accountChartCurrency
    : accountCurrencies[0] ?? "";
  const balancesByType = useMemo(() => {
    const grouped = new Map<string,number>();
    for (const a of accountData) if (
      a.currency === activeAccountCurrency &&
      typeof a.balance === "number" &&
      Number.isFinite(a.balance)
    ) {
      const key = a.account_type;
      grouped.set(key,(grouped.get(key)??0)+a.balance);
    }
    return [...grouped.entries()].map(([type,balance])=>({type:type.replaceAll("_"," "),balance})).sort((a,b)=>Math.abs(b.balance)-Math.abs(a.balance));
  }, [accountData, activeAccountCurrency]);
  const activityCurrencies = [...new Set(providerRows.map(t=>t.currency))].sort();
  const activeActivityCurrency = activityCurrencies.includes(activityCurrency) ? activityCurrency : activityCurrencies[0] ?? "";
  const activityByDay = useMemo(() => {
    const days = new Map<string,{date:string;inflows:number;outflows:number;fees:number;count:number}>();
    for (const tx of providerRows) {
      if (tx.currency !== activeActivityCurrency) continue;
      const date = tx.occurred_at.slice(0,10);
      const row = days.get(date) ?? {date,inflows:0,outflows:0,fees:0,count:0};
      const amount = Math.abs(Number(tx.amount ?? (Number(tx.quantity??0)*Number(tx.price??0))));
      if (tx.side==="deposit" || tx.side==="sell") row.inflows += amount;
      if (tx.side==="withdrawal" || tx.side==="buy") row.outflows += amount;
      row.fees += Number(tx.fees??0);
      row.count += 1;
      days.set(date,row);
    }
    return [...days.values()].sort((a,b)=>a.date.localeCompare(b.date)).slice(-30);
  }, [providerRows, activeActivityCurrency]);
  const currencyCount = balancesByCurrency.length;
  const totalPosted = posted.length;
  const sourceErrors = [accounts.error,providerActivity.error,ledger.error].filter(Boolean);
  const refreshAll = () => { void accounts.refetch(); void providerActivity.refetch(); void ledger.refetch(); void watchlist.refetch(); };
  async function saveWatchSymbol() {
    if (!orgId) return;
    const symbol = watchSymbol.trim().toUpperCase();
    if (!/^[A-Z0-9.^&_-]{1,20}$/.test(symbol)) { setWatchlistNotice("Enter a valid market symbol."); return; }
    setWatchlistBusy(true); setWatchlistNotice(null);
    const existing = (watchlist.data ?? []).some(item => item.symbol === symbol && item.exchange === watchExchange);
    if (existing) {
      setWatchlistBusy(false);
      setWatchlistNotice(symbol + " is already in your watchlist.");
      return;
    }
    const { error } = await db.from("financial_watchlist_items").insert(
      { org_id: orgId, symbol, exchange: watchExchange },
    );
    setWatchlistBusy(false);
    if (error?.code === "23505") setWatchlistNotice(symbol + " is already in your watchlist.");
    else if (error) setWatchlistNotice(error.message);
    else { setWatchlistNotice(symbol + " saved to your watchlist."); await watchlist.refetch(); }
  }
  async function removeWatchSymbol(id: string) {
    const { error } = await db.from("financial_watchlist_items").delete().eq("id", id).eq("org_id", orgId!);
    if (error) setWatchlistNotice(error.message);
    else { setWatchlistNotice("Symbol removed."); await watchlist.refetch(); }
  }

  return <div className="space-y-7 p-3 sm:p-6">
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div className="max-w-3xl">
        <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[.18em]" style={{color:"var(--ink-3)"}}><ChartNoAxesCombined size={14}/> Universal financial intelligence</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight" style={{fontFamily:"var(--font-heading)"}}>Financial world</h1>
        <p className="mt-2 text-sm leading-6" style={{color:"var(--ink-2)"}}>One operating view for your investments, trading accounts, bank balances and digital wallets. Figures are sourced from connected providers and posted ledger records.</p>
      </div>
      <div className="flex items-center gap-2">
        <Link to="/app/integrations" className="inline-flex items-center gap-2 border px-3 py-2.5 text-sm font-medium transition-colors hover:bg-[var(--surface-hover)]" style={{borderColor:"var(--hairline)"}}><Blocks size={15}/> Manage connections</Link>
        <button onClick={refreshAll} className="inline-flex items-center gap-2 border px-3 py-2.5 text-sm font-medium" style={{borderColor:"var(--hairline)"}}><RefreshCw size={14} className={accounts.isFetching||ledger.isFetching?"animate-spin":""}/> Refresh</button>
      </div>
    </header>

    {sourceErrors.length>0 && <div className="border p-3 text-sm" style={{borderColor:"var(--bad)",color:"var(--bad)"}}>Some financial sources could not be loaded. Refresh or review the connection status; unavailable values are intentionally not estimated.</div>}

    <section className="grid gap-px border sm:grid-cols-2 xl:grid-cols-4" style={{borderColor:"var(--hairline)",background:"var(--hairline)"}}>
      <Metric label="Connected providers" value={accounts.isLoading?"—":String(connectedCount)} detail={connectionData.length+" configured connections"} icon={ShieldCheck}/>
      <Metric label="Reported accounts" value={accounts.isLoading?"—":String(totalAccounts)} detail="Broker, bank and wallet accounts" icon={Wallet}/>
      <Metric label="Posted ledger records" value={ledger.isLoading?"—":totalPosted.toLocaleString()} detail={instruments.length+" unique market instruments"} icon={Layers3}/>
      <Metric label="Reported currencies" value={accounts.isLoading?"—":String(currencyCount)} detail="Balances stay separated by currency" icon={CircleDollarSign}/>
    </section>

    <section className="grid gap-5 xl:grid-cols-[1.35fr_.65fr]">
      <div className="border p-4 sm:p-5" style={sheet}>
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-base font-semibold">Account balances</h2><p className="mt-1 text-xs" style={{color:"var(--ink-3)"}}>Latest balance reported by each connected provider · native currency</p></div><Link to="/app/integrations" className="text-xs font-medium underline underline-offset-4">Add account</Link></div>
        {accounts.isLoading?<p className="py-10 text-sm" style={{color:"var(--ink-3)"}}>Loading connected account data…</p>:accountData.length===0?<div className="py-10 text-center"><Wallet size={24} className="mx-auto" style={{color:"var(--ink-3)"}}/><p className="mt-3 text-sm font-medium">No connected accounts yet</p><p className="mt-1 text-xs" style={{color:"var(--ink-3)"}}>Connect a broker, bank or read-only wallet to populate this view.</p><Link to="/app/integrations" className="mt-4 inline-flex border px-3 py-2 text-xs font-semibold" style={{borderColor:"var(--hairline)"}}>Connect a source <ExternalLink size={12} className="ml-2"/></Link></div>:<div className="mt-4 overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm"><thead><tr className="border-b text-[11px] uppercase tracking-wide" style={{borderColor:"var(--hairline)",color:"var(--ink-3)"}}><th className="py-3 font-medium">Account</th><th className="py-3 font-medium">Type</th><th className="py-3 text-right font-medium">Balance</th><th className="py-3 text-right font-medium">Available</th><th className="py-3 text-right font-medium">As of</th></tr></thead><tbody>{accountData.map(a=>{const c=accountByConnection.get(a.connection_id);return <tr key={a.id} className="border-b last:border-0" style={{borderColor:"var(--hairline)"}}><td className="py-3"><p className="font-medium">{c?.label??"Connected account"}</p><p className="text-[11px]" style={{color:"var(--ink-3)"}}>{a.external_id}</p></td><td className="py-3 capitalize" style={{color:"var(--ink-2)"}}>{a.account_type.replaceAll("_"," ")}</td><td className="py-3 text-right font-medium tabular-nums">{a.balance==null?"—":fmt(Number(a.balance),a.currency)}</td><td className="py-3 text-right tabular-nums">{a.available==null?"—":fmt(Number(a.available),a.currency)}</td><td className="py-3 text-right text-xs" style={{color:"var(--ink-3)"}}>{dateLabel(a.as_of)}</td></tr>})}</tbody></table></div>}
      </div>
      <div className="border p-4 sm:p-5" style={sheet}>
        <h2 className="text-base font-semibold">Currency exposure</h2><p className="mt-1 text-xs" style={{color:"var(--ink-3)"}}>Balances grouped by reported currency. No cross-currency total is fabricated.</p>
        {balancesByCurrency.length?<div className="mt-4 space-y-4">{balancesByCurrency.map((b,i)=><div key={b.currency}><div className="mb-1.5 flex justify-between text-xs"><span className="font-medium">{b.currency}</span><span className="tabular-nums">{fmt(b.balance,b.currency)}</span></div><div className="h-1.5 overflow-hidden" style={{background:"var(--surface-hover)"}}><div className="h-full" style={{width:(Math.abs(b.balance)/Math.max(...balancesByCurrency.map(x=>Math.abs(x.balance)),1)*100)+"%",background:"var(--color-accent)"}}/></div></div>)}</div>:<p className="py-12 text-center text-sm" style={{color:"var(--ink-3)"}}>Balances appear when providers report account snapshots.</p>}
      </div>
    </section>

    <section className="grid gap-5 xl:grid-cols-2">
      <div className="border p-4 sm:p-5" style={sheet}><div className="flex items-start justify-between"><div><h2 className="text-base font-semibold">Account composition</h2><p className="mt-1 text-xs" style={{color:"var(--ink-3)"}}>Reported balances by account type · {activeAccountCurrency || "native currency"}</p></div><Banknote size={16} style={{color:"var(--ink-3)"}}/></div>
        {accountCurrencies.length>1&&<select value={activeAccountCurrency} onChange={e=>setAccountChartCurrency(e.target.value)} className="mt-3 border bg-transparent px-2 py-1.5 text-xs" style={{borderColor:"var(--hairline)"}}>{accountCurrencies.map(x=><option key={x}>{x}</option>)}</select>}
        {balancesByType.length?<div className="mt-4 h-56"><ResponsiveContainer width="100%" height="100%"><BarChart data={balancesByType} layout="vertical" margin={{left:8,right:12}}><CartesianGrid stroke="var(--hairline)" horizontal={false}/><XAxis type="number" tick={{fontSize:10,fill:"var(--ink-3)"}}/><YAxis type="category" dataKey="type" width={90} tick={{fontSize:10,fill:"var(--ink-2)"}}/><Tooltip contentStyle={{background:"var(--color-sheet)",borderColor:"var(--hairline)",borderRadius:8}}/><Bar dataKey="balance" fill="var(--color-accent)" radius={[0,3,3,0]}/></BarChart></ResponsiveContainer></div>:<p className="py-16 text-center text-sm" style={{color:"var(--ink-3)"}}>No reported account balances to chart.</p>}
      </div>
      <div className="border p-4 sm:p-5" style={sheet}><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-base font-semibold">Cash movement activity</h2><p className="mt-1 text-xs" style={{color:"var(--ink-3)"}}>Deposits, withdrawals, buys, sells and fees · {activeActivityCurrency || "native currency"}</p></div><div className="flex items-center gap-2"><Activity size={16} style={{color:"var(--ink-3)"}}/>{activityCurrencies.length>1&&<select aria-label="Activity currency" value={activeActivityCurrency} onChange={e=>setActivityCurrency(e.target.value)} className="border bg-transparent px-2 py-1.5 text-xs" style={{borderColor:"var(--hairline)"}}>{activityCurrencies.map(code=><option key={code} value={code}>{code}</option>)}</select>}</div></div>
        {activityByDay.length?<div className="mt-4 h-56"><ResponsiveContainer width="100%" height="100%"><AreaChart data={activityByDay} margin={{left:0,right:8,top:8}}><defs><linearGradient id="inflowGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--color-accent)" stopOpacity={.24}/><stop offset="100%" stopColor="var(--color-accent)" stopOpacity={0}/></linearGradient></defs><CartesianGrid stroke="var(--hairline)" vertical={false}/><XAxis dataKey="date" tickFormatter={dateLabel} tick={{fontSize:10,fill:"var(--ink-3)"}}/><YAxis tick={{fontSize:10,fill:"var(--ink-3)"}}/><Tooltip labelFormatter={dateLabel} contentStyle={{background:"var(--color-sheet)",borderColor:"var(--hairline)",borderRadius:8}}/><Area type="monotone" dataKey="inflows" stroke="var(--color-accent)" fill="url(#inflowGradient)" strokeWidth={1.8}/><Area type="monotone" dataKey="outflows" stroke="var(--ink-2)" fill="transparent" strokeWidth={1.5}/></AreaChart></ResponsiveContainer></div>:<p className="py-16 text-center text-sm" style={{color:"var(--ink-3)"}}>Provider activity appears after a successful sync.</p>}
      </div>
    </section>

    <section className="border p-4 sm:p-5" style={sheet}>
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-base font-semibold">Connected financial sources</h2><p className="mt-1 text-xs" style={{color:"var(--ink-3)"}}>Provider verification and synchronization status</p></div><Link to="/app/integrations" className="text-xs font-semibold underline underline-offset-4">Manage integrations</Link></div>
      {connectionData.length?<div className="mt-3 divide-y" style={{borderColor:"var(--hairline)"}}>{connectionData.map(c=><div key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div className="flex items-center gap-3"><span className="grid size-9 place-items-center border" style={{borderColor:"var(--hairline)"}}>{c.category==="bank"?<Banknote size={16}/>:c.category==="wallet"?<Wallet size={16}/>:<CreditCard size={16}/>}</span><div><p className="text-sm font-medium">{c.label}</p><p className="text-[11px] capitalize" style={{color:"var(--ink-3)"}}>{c.category} · {c.provider}</p></div></div><div className="text-right"><span className="text-xs font-medium" style={{color:c.status==="connected"?"var(--good)":c.status==="error"?"var(--bad)":"var(--ink-3)"}}>{c.status}</span><p className="mt-1 text-[10px]" style={{color:"var(--ink-3)"}}>Last sync: {c.last_sync_at?new Date(c.last_sync_at).toLocaleString():"Never"}</p></div></div>)}</div>:<p className="py-8 text-center text-sm" style={{color:"var(--ink-3)"}}>No providers connected. Connect bank, brokerage and wallet sources to start consolidating your financial data.</p>}
    </section>

    <section className="border p-4 sm:p-5" style={sheet}>
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-base font-semibold">Market discovery</h2><p className="mt-1 text-xs" style={{color:"var(--ink-3)"}}>Request live or delayed quotes from the configured market-data provider. Coverage varies by exchange.</p></div><span className="text-[10px] uppercase tracking-wider" style={{color:"var(--ink-3)"}}>Provider-backed</span></div>
      <form className="mt-4 flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();setWatchEnabled(true);}}>
        <input value={watchSymbol} onChange={e=>setWatchSymbol(e.target.value.toUpperCase())} aria-label="Ticker symbol" placeholder="Ticker" className="min-w-0 flex-1 border bg-transparent px-3 py-2 text-sm outline-none focus:border-[var(--color-accent)]" style={{borderColor:"var(--hairline)"}}/>
        <select value={watchExchange} onChange={e=>setWatchExchange(e.target.value)} aria-label="Exchange" className="border bg-transparent px-3 py-2 text-sm" style={{borderColor:"var(--hairline)",color:"var(--ink-1)"}}>{["NASDAQ","NYSE","PSX","NSE","LSE","ASX","TSX","HKEX","SGX","XETRA"].map(x=><option key={x}>{x}</option>)}</select>
        <button className="border px-4 py-2 text-sm font-semibold" style={{borderColor:"var(--hairline)",background:"var(--surface-hover)"}}>Get quote</button>
      </form>
      {quotes.isFetching&&<p className="mt-3 text-xs" style={{color:"var(--ink-3)"}}>Checking quote provider…</p>}
      {quotes.data&&<div className="mt-4 flex flex-wrap items-end justify-between gap-4 border-t pt-4" style={{borderColor:"var(--hairline)"}}><div><p className="text-xs" style={{color:"var(--ink-3)"}}>{quotes.data.ticker} · {quotes.data.exchange} · {quotes.data.currency}</p><p className="mt-1 text-2xl font-semibold tabular-nums">{fmt(quotes.data.price,quotes.data.currency)}</p><p className="mt-1 text-xs" style={{color:quotes.data.change>=0?"var(--good)":"var(--bad)"}}>{quotes.data.change>=0?"+":""}{quotes.data.change.toFixed(2)} ({quotes.data.changePercent.toFixed(2)}%)</p></div><p className="text-[11px]" style={{color:"var(--ink-3)"}}>Provider timestamp: {new Date(quotes.data.lastUpdated).toLocaleString()}</p></div>}
      {quotes.error&&<p className="mt-3 text-xs" style={{color:"var(--bad)"}}>{(quotes.error as Error).message}</p>}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4" style={{borderColor:"var(--hairline)"}}>
        <div><p className="text-sm font-medium">Save this symbol</p><p className="mt-1 text-xs" style={{color:"var(--ink-3)"}}>Keep it in your organisation's shared watchlist.</p></div>
        <button type="button" disabled={watchlistBusy || !orgId} onClick={()=>void saveWatchSymbol()} className="border px-3 py-2 text-xs font-semibold disabled:opacity-50" style={{borderColor:"var(--hairline)"}}>{watchlistBusy?"Saving…":"Add to watchlist"}</button>
      </div>
      {watchlistNotice&&<p className="mt-2 text-xs" style={{color:"var(--ink-2)"}}>{watchlistNotice}</p>}
    </section>

    <section className="border p-4 sm:p-5" style={sheet}>
      <div className="flex items-center justify-between gap-3"><div><h2 className="text-base font-semibold">Saved watchlist</h2><p className="mt-1 text-xs" style={{color:"var(--ink-3)"}}>Persistent symbols across supported markets · exact exchange identity</p></div><span className="text-xs tabular-nums" style={{color:"var(--ink-3)"}}>{watchlist.data?.length ?? "—"} / 100</span></div>
      {watchlist.isLoading?<p className="py-6 text-sm" style={{color:"var(--ink-3)"}}>Loading saved symbols…</p>:watchlist.data?.length?<div className="mt-3 divide-y" style={{borderColor:"var(--hairline)"}}>{watchlist.data.map(item=><div key={item.id} className="flex items-center justify-between gap-3 py-3"><div><p className="text-sm font-semibold">{item.symbol}</p><p className="text-[11px]" style={{color:"var(--ink-3)"}}>{item.exchange}</p></div><div className="flex items-center gap-3"><button type="button" onClick={()=>{setWatchSymbol(item.symbol);setWatchExchange(item.exchange);setWatchEnabled(true);window.scrollTo({top:0,behavior:"smooth"});}} className="text-xs font-medium underline underline-offset-4">Quote</button><button type="button" onClick={()=>void removeWatchSymbol(item.id)} className="text-xs" style={{color:"var(--ink-3)"}}>Remove</button></div></div>)}</div>:<p className="py-7 text-center text-sm" style={{color:"var(--ink-3)"}}>Your watchlist is empty. Search for a symbol above and save it here.</p>}
    </section>

    <section className="space-y-3"><div><h2 className="text-lg font-semibold">Portfolio market terminal</h2><p className="mt-1 text-xs" style={{color:"var(--ink-3)"}}>Positions and price history derived from your posted investment ledger.</p></div>
      {ledger.isLoading?<div className="border p-10 text-center text-sm" style={sheet}>Loading posted ledger…</div>:instruments.length?<PortfolioMarketTerminal transactions={txs} currency={new Set(posted.map(t=>t.currency??currencyForExchange(t.exchange))).size>1?"MIXED":posted[0]?.currency??"USD"}/>:<div className="border p-8 text-center" style={sheet}><Layers3 className="mx-auto" size={24}/><p className="mt-3 text-sm font-medium">No posted investment instruments yet</p><p className="mt-1 text-xs" style={{color:"var(--ink-3)"}}>Import a broker statement or add posted transactions to unlock portfolio valuation and price history.</p><Link to="/app/broker-desk" className="mt-4 inline-flex border px-3 py-2 text-xs font-semibold" style={{borderColor:"var(--hairline)"}}>Open Broker Desk</Link></div>}
    </section>

    <section className="space-y-3"><div><h2 className="text-lg font-semibold">Ledger analytics</h2><p className="mt-1 text-xs" style={{color:"var(--ink-3)"}}>Cash-flow trends and trade behavior calculated from posted records. Not a substitute for market-valued returns.</p></div>
      {ledger.isLoading?<div className="border p-8 text-sm" style={sheet}>Loading analytics…</div>:<PortfolioAnalyticsLab transactions={txs} currency={new Set(posted.map(t=>t.currency??currencyForExchange(t.exchange))).size>1?"MIXED":posted[0]?.currency??"USD"}/>}
    </section>

    <section className="border p-4 sm:p-5" style={sheet}>
      <div><h2 className="text-base font-semibold">Daily portfolio valuation snapshot</h2><p className="mt-1 text-xs" style={{color:"var(--ink-3)"}}>Record a complete end-of-day value and external cash flow. TWRR requires at least two reliable snapshots in the same currency.</p></div>
      {["owner","admin"].includes(String(profile?.role ?? "")) ? <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <input aria-label="Snapshot date" type="date" value={snapshotDate} onChange={e=>setSnapshotDate(e.target.value)} className="min-w-0 border bg-transparent px-3 py-2 text-xs" style={{borderColor:"var(--hairline)"}}/>
        <input aria-label="Snapshot currency" value={snapshotCurrency} onChange={e=>setSnapshotCurrency(e.target.value.toUpperCase())} maxLength={3} placeholder="USD" className="min-w-0 border bg-transparent px-3 py-2 text-xs" style={{borderColor:"var(--hairline)"}}/>
        <input aria-label="Total portfolio value" type="number" min="0.01" step="any" value={snapshotValue} onChange={e=>setSnapshotValue(e.target.value)} placeholder="Total value" className="min-w-0 border bg-transparent px-3 py-2 text-xs" style={{borderColor:"var(--hairline)"}}/>
        <input aria-label="External flow" type="number" step="any" value={snapshotFlow} onChange={e=>setSnapshotFlow(e.target.value)} placeholder="Net external flow" className="min-w-0 border bg-transparent px-3 py-2 text-xs" style={{borderColor:"var(--hairline)"}}/>
        <input aria-label="Cash value optional" type="number" min="0" step="any" value={snapshotCash} onChange={e=>setSnapshotCash(e.target.value)} placeholder="Cash (optional)" className="min-w-0 border bg-transparent px-3 py-2 text-xs" style={{borderColor:"var(--hairline)"}}/>
        <input aria-label="Holdings value optional" type="number" min="0" step="any" value={snapshotHoldings} onChange={e=>setSnapshotHoldings(e.target.value)} placeholder="Holdings (optional)" className="min-w-0 border bg-transparent px-3 py-2 text-xs" style={{borderColor:"var(--hairline)"}}/>
        <button type="button" disabled={snapshotBusy||!snapshotValue} onClick={()=>void saveValuationSnapshot()} className="border px-3 py-2 text-xs font-semibold disabled:opacity-50" style={{borderColor:"var(--hairline)"}}>{snapshotBusy?"Saving…":"Save complete snapshot"}</button>
      </div> : <p className="mt-3 text-xs" style={{color:"var(--ink-3)"}}>Only organisation owners and admins can record portfolio valuations.</p>}
      {snapshotNotice&&<p className="mt-2 text-xs" style={{color:"var(--ink-2)"}}>{snapshotNotice}</p>}
      <p className="mt-2 text-[10px]" style={{color:"var(--ink-3)"}}>Deposits are positive external flows; withdrawals are negative. Enter the total portfolio value after the day's market movement. Never mix currencies in one snapshot series.</p>
    </section>

    <section className="border p-4 sm:p-5" style={sheet}>
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-base font-semibold">Corporate actions register</h2><p className="mt-1 text-xs" style={{color:"var(--ink-3)"}}>Record splits, dividends and other issuer events. Manual entries remain pending until independently verified.</p></div><span className="text-xs" style={{color:"var(--ink-3)"}}>{corporateActions.data?.length ?? 0} events</span></div>
      {["owner","admin"].includes(String(profile?.role ?? "")) && <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <input aria-label="Ticker" value={actionTicker} onChange={e=>setActionTicker(e.target.value)} placeholder="Ticker" className="min-w-0 border bg-transparent px-3 py-2 text-xs" style={{borderColor:"var(--hairline)"}}/>
        <input aria-label="Exchange" value={actionExchange} onChange={e=>setActionExchange(e.target.value.toUpperCase())} placeholder="Exchange" className="min-w-0 border bg-transparent px-3 py-2 text-xs" style={{borderColor:"var(--hairline)"}}/>
        <select aria-label="Action type" value={actionType} onChange={e=>setActionType(e.target.value)} className="min-w-0 border bg-transparent px-3 py-2 text-xs" style={{borderColor:"var(--hairline)"}}>
          <option value="cash_dividend">Cash dividend</option><option value="split">Stock split</option><option value="reverse_split">Reverse split</option><option value="stock_dividend">Stock dividend</option><option value="rights_issue">Rights issue</option><option value="merger">Merger</option><option value="symbol_change">Symbol change</option><option value="delisting">Delisting</option>
        </select>
        <input aria-label="Ex-date" type="date" value={actionDate} onChange={e=>setActionDate(e.target.value)} className="min-w-0 border bg-transparent px-3 py-2 text-xs" style={{borderColor:"var(--hairline)"}}/>
        {(actionType==="split"||actionType==="reverse_split")&&<input aria-label="Split ratio" type="number" min="0.000001" step="any" value={actionRatio} onChange={e=>setActionRatio(e.target.value)} placeholder="New shares / old shares" className="min-w-0 border bg-transparent px-3 py-2 text-xs" style={{borderColor:"var(--hairline)"}}/>}
        <input aria-label="Evidence URL (optional until verification)" value={actionEvidence} onChange={e=>setActionEvidence(e.target.value)} placeholder="https://source…" className="min-w-0 border bg-transparent px-3 py-2 text-xs sm:col-span-2" style={{borderColor:"var(--hairline)"}}/>
        {actionType==="cash_dividend"&&<><input aria-label="Dividend per share" type="number" min="0" step="any" value={actionDividend} onChange={e=>setActionDividend(e.target.value)} placeholder="Per-share amount" className="min-w-0 border bg-transparent px-3 py-2 text-xs" style={{borderColor:"var(--hairline)"}}/><input aria-label="Dividend currency" value={actionCurrency} onChange={e=>setActionCurrency(e.target.value.toUpperCase())} maxLength={3} className="min-w-0 border bg-transparent px-3 py-2 text-xs" style={{borderColor:"var(--hairline)"}}/></>}
        <button type="button" disabled={actionBusy||!actionTicker.trim()||!actionExchange.trim()} onClick={()=>void saveCorporateAction()} className="border px-3 py-2 text-xs font-semibold disabled:opacity-50" style={{borderColor:"var(--hairline)"}}>{actionBusy?"Saving…":"Record pending action"}</button><button type="button" disabled={eventImportBusy||!actionTicker.trim()||!actionExchange.trim()} onClick={()=>void importProviderEvents()} className="border px-3 py-2 text-xs font-semibold disabled:opacity-50" style={{borderColor:"var(--hairline)"}}>{eventImportBusy?"Checking provider…":"Import historical events"}</button>
      </div>}
      {actionNotice&&<p className="mt-2 text-xs" style={{color:"var(--ink-2)"}}>{actionNotice}</p>}
      {corporateActions.isLoading?<p className="py-5 text-xs" style={{color:"var(--ink-3)"}}>Loading corporate actions…</p>:corporateActions.data?.length?<div className="mt-3 overflow-x-auto"><table className="w-full min-w-[620px] text-left text-xs"><thead><tr className="border-b uppercase tracking-wide" style={{borderColor:"var(--hairline)",color:"var(--ink-3)"}}><th className="py-2 font-medium">Security</th><th className="py-2 font-medium">Event</th><th className="py-2 font-medium">Ex-date</th><th className="py-2 font-medium">Terms</th><th className="py-2 font-medium">Verification</th><th className="py-2 font-medium">Evidence</th></tr></thead><tbody>{corporateActions.data.map(item=><tr key={item.id} className="border-b last:border-0" style={{borderColor:"var(--hairline)"}}><td className="py-3">{item.ticker} · {item.exchange}</td><td className="py-3 capitalize">{item.action_type.replaceAll("_"," ")}</td><td className="py-3">{item.ex_date}</td><td className="py-3">{item.split_ratio?item.split_ratio+":1 split":item.cash_per_share!=null?fmt(item.cash_per_share,item.currency??"—")+" / share":"—"}</td><td className="py-3 capitalize">{item.verification_status}{item.verification_status==="pending"&&["owner","admin"].includes(String(profile?.role??""))&&<button type="button" onClick={()=>void verifyCorporateAction(item.id)} className="ml-2 underline underline-offset-4">Verify</button>}</td><td className="py-3">{item.evidence_url?<a href={item.evidence_url} target="_blank" rel="noreferrer" className="underline underline-offset-4">Source</a>:"—"}</td></tr>)}</tbody></table></div>:<p className="py-6 text-center text-xs" style={{color:"var(--ink-3)"}}>No corporate actions registered. Add known events; they remain pending until verified.</p>}
    </section>

    <section className="border p-4 sm:p-5" style={sheet}>
      <div className="flex items-center gap-2"><Clock3 size={15} style={{color:"var(--ink-3)"}}/><h2 className="text-base font-semibold">Recent financial activity</h2></div>
      <p className="mt-1 text-xs" style={{color:"var(--ink-3)"}}>Latest normalized provider events · maximum 500 records fetched</p>
      {providerActivity.isLoading?<p className="py-8 text-sm" style={{color:"var(--ink-3)"}}>Loading activity…</p>:providerRows.length?<div className="mt-3 overflow-x-auto"><table className="w-full min-w-[620px] text-left text-xs"><thead><tr className="border-b uppercase tracking-wide" style={{borderColor:"var(--hairline)",color:"var(--ink-3)"}}><th className="py-2 font-medium">Date</th><th className="py-2 font-medium">Source</th><th className="py-2 font-medium">Event</th><th className="py-2 font-medium">Instrument</th><th className="py-2 text-right font-medium">Amount</th></tr></thead><tbody>{providerRows.slice(0,30).map(t=><tr key={t.id} className="border-b last:border-0" style={{borderColor:"var(--hairline)"}}><td className="py-3 whitespace-nowrap">{new Date(t.occurred_at).toLocaleString()}</td><td className="py-3">{accountByConnection.get(t.connection_id)?.label??"Provider"}</td><td className="py-3 capitalize">{(t.side??t.kind).replaceAll("_"," ")}</td><td className="py-3">{t.instrument??"—"}</td><td className="py-3 text-right tabular-nums">{t.amount==null?"—":fmt(Number(t.amount),t.currency)}</td></tr>)}</tbody></table></div>:<p className="py-8 text-center text-sm" style={{color:"var(--ink-3)"}}>No provider transactions have synchronized yet. Existing broker ledger activity remains available in the Ledger workspace.</p>}
    </section>
    <p className="text-[11px] leading-relaxed" style={{color:"var(--ink-3)"}}>Balances are snapshots supplied by connected sources and may be stale. Market prices may be delayed, incomplete or unavailable depending on exchange coverage. Currency balances are deliberately not summed across currencies without a verified FX conversion. PSXL does not hold funds, sign wallet transactions or execute trades.</p>
  </div>;
}
