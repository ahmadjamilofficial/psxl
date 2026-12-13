import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Activity, ArrowDownLeft, ArrowUpRight, Building2, Clock3, Database, Plus, RefreshCw, Wallet } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";

const db = supabase as unknown as SupabaseClient;
type Connection = { id:string; provider:string; category:string; label:string; status:string; last_sync_at:string|null; last_sync_status:string|null; last_error:string|null; created_at:string; };
type Account = { id:string; connection_id:string; external_id:string; account_type:string; currency:string; balance:number|null; available:number|null; as_of:string; };
type FinanceTx = { id:string; connection_id:string; kind:string; side:string|null; instrument:string|null; amount:number|null; quantity:number|null; price:number|null; fees:number; currency:string; occurred_at:string; };
export const Route = createFileRoute("/app/sources")({ component: FinancialSourcesPage });

const fmt = (value:number, currency:string) => {
  try { return new Intl.NumberFormat(undefined,{style:"currency",currency,maximumFractionDigits:2}).format(value); }
  catch { return value.toLocaleString(undefined,{maximumFractionDigits:2})+" "+currency; }
};
const when = (value:string|null) => value ? new Date(value).toLocaleString() : "Not synced yet";

export function FinancialSourcesPage() {
  const { profile } = useAuth();
  const orgId = profile?.org_id;
  const queryClient = useQueryClient();
  const [aiAnalysis, setAiAnalysis] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const generateAnalysis = async () => {
    if (!rows) return;
    setAiBusy(true); setAiError(null); setAiAnalysis("");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Your session expired. Sign in again.");
      const snapshot = {
        connections: rows.connections.map(c => ({ provider:c.provider, category:c.category, label:c.label, status:c.status, lastSync:c.last_sync_at })),
        accounts: rows.accounts.map(a => ({ type:a.account_type, currency:a.currency, balance:a.balance, available:a.available, asOf:a.as_of })),
        activityByType: analysis.activity,
        activityByCurrency: [...rows.transactions.reduce((map,tx) => map.set(tx.currency,(map.get(tx.currency)??0)+1), new Map<string,number>())].map(([currency,count])=>({currency,count})),
        recentActivity: rows.transactions.slice(0,40).map(tx => ({ type:tx.kind, side:tx.side, instrument:tx.instrument, amount:tx.amount, quantity:tx.quantity, price:tx.price, fees:tx.fees, currency:tx.currency, occurredAt:tx.occurred_at })),
      };
      const response = await fetch("/api/intelligence", {
        method:"POST",
        headers:{"Content-Type":"application/json",Authorization:`Bearer ${session.access_token}`},
        body:JSON.stringify({
          systemPrompt:"You are PSXL's financial operations analyst. Analyse only the supplied connected-source snapshot. Do not invent missing balances, returns, prices, or tax obligations. Keep currencies separate unless an FX conversion is explicitly supplied. Distinguish provider-reported facts from interpretation. Identify data freshness gaps, concentration or cash-flow observations only when supported, unusual fees or activity patterns only when evidence exists, and practical data-quality follow-ups. Do not issue personalised buy/sell recommendations or claim to execute actions. Clearly state limitations and missing data.",
          userPrompt:"Produce a concise but detailed financial-source analysis with: executive summary; linked-source coverage and freshness; balances by currency; transaction/activity composition; notable supported observations; data-quality gaps; and recommended next steps. Treat this as a snapshot, not real-time data. Snapshot:\\n"+JSON.stringify(snapshot),
        }),
      });
      if (!response.ok) {
        const payload = await response.json().catch(()=>({}));
        throw new Error(String(payload.message ?? payload.error ?? `Analysis request failed (${response.status}).`));
      }
      if (!response.body) throw new Error("The analysis response was empty.");
      const reader=response.body.getReader();
      const decoder=new TextDecoder();
      let result="";
      while(true){
        const {done,value}=await reader.read();
        if(done) break;
        result+=decoder.decode(value,{stream:true});
        setAiAnalysis(result);
      }
      result+=decoder.decode();
      setAiAnalysis(result);
      if(!result.trim()) throw new Error("The analysis provider returned no text.");
    } catch(error) {
      setAiError(error instanceof Error?error.message:"Could not generate financial analysis.");
    } finally { setAiBusy(false); }
  };
  const data = useQuery({
    queryKey:["financial-source-hub",orgId],
    enabled:!!orgId,
    queryFn:async()=>{
      const [connections,accounts,transactions] = await Promise.all([
        db.from("provider_connections").select("id,provider,category,label,status,last_sync_at,last_sync_status,last_error,created_at").eq("org_id",orgId!).order("created_at",{ascending:false}),
        db.from("provider_accounts").select("id,connection_id,external_id,account_type,currency,balance,available,as_of").eq("org_id",orgId!).order("as_of",{ascending:false}),
        db.from("provider_transactions").select("id,connection_id,kind,side,instrument,amount,quantity,price,fees,currency,occurred_at").eq("org_id",orgId!).order("occurred_at",{ascending:false}).limit(1000),
      ]);
      if(connections.error) throw connections.error;
      if(accounts.error) throw accounts.error;
      if(transactions.error) throw transactions.error;
      return {connections:(connections.data??[]) as Connection[],accounts:(accounts.data??[]) as Account[],transactions:(transactions.data??[]) as FinanceTx[]};
    },
    staleTime:30_000,
  });
  const rows = data.data;
  const analysis = useMemo(()=>{
    const connections=rows?.connections??[], accounts=rows?.accounts??[], transactions=rows?.transactions??[];
    const balances=new Map<string,number>();
    for(const account of accounts) if(account.balance!=null && Number.isFinite(Number(account.balance))) balances.set(account.currency,(balances.get(account.currency)??0)+Number(account.balance));
    const activity=new Map<string,number>();
    for(const tx of transactions) activity.set(tx.kind,(activity.get(tx.kind)??0)+1);
    const active=connections.filter(c=>c.status==="connected").length;
    const latest=[...connections.map(c=>c.last_sync_at),...accounts.map(a=>a.as_of),...transactions.map(t=>t.occurred_at)].filter((v):v is string=>!!v).sort().at(-1)??null;
    const totalFees=transactions.reduce((sum,tx)=>sum+Math.abs(Number(tx.fees)||0),0);
    return {balances:[...balances.entries()],activity:[...activity.entries()].sort((a,b)=>b[1]-a[1]),active,totalFees,latest};
  },[rows]);
  const refresh=()=>queryClient.invalidateQueries({queryKey:["financial-source-hub",orgId]});

  return <main className="mx-auto w-full max-w-[1440px] space-y-6 p-4 sm:p-6 lg:p-8">
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div><p className="text-[11px] font-semibold uppercase tracking-[.16em]" style={{color:"var(--ink-3)"}}>PSXL · Financial data layer</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Financial Sources</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6" style={{color:"var(--ink-2)"}}>Connect brokerage, bank, exchange, wallet and statement sources. PSXL turns synced accounts and activity into a consolidated, explainable view of your financial position.</p>
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={()=>void refresh()} className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm" style={{borderColor:"var(--hairline)"}}><RefreshCw size={15}/> Refresh</button>
        <Link to="/app/integrations" className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold" style={{background:"var(--color-accent)",color:"var(--accent-fg)"}}><Plus size={15}/> Connect a source</Link>
      </div>
    </header>

    {data.isError && <div role="alert" className="rounded-xl border p-4 text-sm" style={{borderColor:"var(--hairline)",color:"var(--bad)"}}>Could not load financial sources: {(data.error as Error).message}</div>}
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Metric icon={Database} label="Connected sources" value={String(analysis.active)} detail={`${rows?.connections.length??0} configured in this workspace`}/>
      <Metric icon={Wallet} label="Linked accounts" value={String(rows?.accounts.length??0)} detail="Provider-reported financial accounts"/>
      <Metric icon={Activity} label="Imported activity" value={(rows?.transactions.length??0).toLocaleString()} detail="Latest 1,000 synced transactions"/>
      <Metric icon={Clock3} label="Latest source activity" value={analysis.latest?new Date(analysis.latest).toLocaleDateString():"—"} detail={analysis.latest?new Date(analysis.latest).toLocaleTimeString():"No source activity yet"}/>
    </section>

    <section className="grid gap-4 xl:grid-cols-[1.2fr_.8fr]">
      <div className="rounded-xl border p-4 sm:p-5" style={{borderColor:"var(--hairline)",background:"var(--surface)"}}>
        <div className="mb-4 flex items-center justify-between gap-3"><div><h2 className="text-sm font-semibold">Connected financial sources</h2><p className="mt-1 text-xs" style={{color:"var(--ink-3)"}}>Live connection state from provider_connections</p></div><Link to="/app/integrations" className="text-xs font-semibold" style={{color:"var(--color-accent)"}}>Manage connections →</Link></div>
        {data.isLoading?<p className="py-8 text-sm" style={{color:"var(--ink-3)"}}>Loading source connections…</p>:!rows?.connections.length?<div className="rounded-lg border border-dashed p-8 text-center" style={{borderColor:"var(--hairline)"}}><Building2 size={24} className="mx-auto mb-3" style={{color:"var(--ink-3)"}}/><p className="text-sm font-medium">No financial sources connected yet</p><p className="mx-auto mt-1 max-w-sm text-xs leading-5" style={{color:"var(--ink-3)"}}>Connect a supported bank, brokerage, crypto exchange, wallet or import a statement to start building your financial picture.</p><Link to="/app/integrations" className="mt-4 inline-flex rounded-lg px-4 py-2 text-sm font-semibold" style={{background:"var(--color-accent)",color:"var(--accent-fg)"}}>Browse available sources</Link></div>:<div className="divide-y" style={{borderColor:"var(--hairline)"}}>
          {rows.connections.map(connection=>{
            const linked=rows.accounts.filter(a=>a.connection_id===connection.id);
            const activity=rows.transactions.filter(t=>t.connection_id===connection.id);
            const tone=connection.status==="connected"?"var(--ok)":connection.status==="error"?"var(--bad)":"var(--ink-3)";
            return <article key={connection.id} className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-1 last:pb-1">
              <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="truncate text-sm font-semibold">{connection.label}</h3><span className="rounded-full border px-2 py-0.5 text-[10px] font-semibold" style={{borderColor:"var(--hairline)",color:tone}}>{connection.status}</span></div><p className="mt-1 text-xs" style={{color:"var(--ink-3)"}}>{connection.provider} · {connection.category} · {linked.length} account(s) · {activity.length} activity records</p><p className="mt-1 text-[11px]" style={{color:"var(--ink-3)"}}>Last sync: {when(connection.last_sync_at)}{connection.last_sync_status? ` · ${connection.last_sync_status}`:""}</p>{connection.last_error&&<p className="mt-1 text-xs" style={{color:"var(--bad)"}}>{connection.last_error}</p>}</div>
              <Link to="/app/integrations" className="shrink-0 text-xs font-semibold" style={{color:"var(--color-accent)"}}>Configure →</Link>
            </article>;
          })}
        </div>}
      </div>
      <div className="space-y-4">
        <div className="rounded-xl border p-4 sm:p-5" style={{borderColor:"var(--hairline)",background:"var(--surface)"}}>
          <h2 className="text-sm font-semibold">Balances by currency</h2><p className="mt-1 text-xs" style={{color:"var(--ink-3)"}}>Kept separate to avoid adding unlike currencies together.</p>
          {analysis.balances.length?<div className="mt-4 space-y-3">{analysis.balances.map(([currency,balance])=><div key={currency} className="flex items-center justify-between gap-3"><span className="text-xs font-medium">{currency}</span><span className="tnum text-sm font-semibold">{fmt(balance,currency)}</span></div>)}</div>:<p className="mt-4 text-xs" style={{color:"var(--ink-3)"}}>No provider account balances available yet.</p>}
        </div>
        <div className="rounded-xl border p-4 sm:p-5" style={{borderColor:"var(--hairline)",background:"var(--surface)"}}>
          <h2 className="text-sm font-semibold">Activity composition</h2><p className="mt-1 text-xs" style={{color:"var(--ink-3)"}}>Synced activity by provider transaction type.</p>
          {analysis.activity.length?<div className="mt-4 space-y-3">{analysis.activity.slice(0,7).map(([kind,count])=><div key={kind} className="flex items-center justify-between text-xs"><span className="capitalize">{kind.replaceAll("_"," ")}</span><span className="tnum font-semibold">{count}</span></div>)}</div>:<p className="mt-4 text-xs" style={{color:"var(--ink-3)"}}>No synced transactions yet.</p>}
          <p className="mt-4 border-t pt-3 text-xs" style={{borderColor:"var(--hairline)",color:"var(--ink-3)"}}>Recorded fees across this activity: {analysis.totalFees.toLocaleString(undefined,{maximumFractionDigits:2})} (mixed currencies are not converted).</p>
        </div>
      </div>
    </section>


    <section className="rounded-xl border p-4 sm:p-5" style={{borderColor:"var(--hairline)",background:"var(--surface)"}}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h2 className="text-sm font-semibold">PSXL financial-source analysis</h2><p className="mt-1 max-w-2xl text-xs leading-5" style={{color:"var(--ink-3)"}}>Generate an AI-assisted review grounded in the linked account balances and imported activity shown above. The analysis cannot see credentials and will not fabricate missing market data.</p></div>
        <button type="button" onClick={()=>void generateAnalysis()} disabled={!rows||aiBusy||data.isLoading} className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50" style={{background:"var(--color-accent)",color:"var(--accent-fg)"}}>{aiBusy?"Analysing…":"Analyse my sources"}</button>
      </div>
      {aiError&&<p role="alert" className="mt-4 text-sm" style={{color:"var(--bad)"}}>{aiError}</p>}
      {aiAnalysis&&<div className="mt-5 whitespace-pre-wrap border-t pt-4 text-sm leading-7" style={{borderColor:"var(--hairline)"}}>{aiAnalysis}</div>}
      {!aiAnalysis&&!aiError&&!aiBusy&&<p className="mt-4 text-xs" style={{color:"var(--ink-3)"}}>Analysis uses the latest data loaded into this page. Provider data may be delayed or incomplete. AI usage limits from your plan apply.</p>}
    </section>

    <section className="rounded-xl border p-4 sm:p-5" style={{borderColor:"var(--hairline)",background:"var(--surface)"}}>
      <div className="mb-4"><h2 className="text-sm font-semibold">Latest financial activity</h2><p className="mt-1 text-xs" style={{color:"var(--ink-3)"}}>Provider transactions are shown with their original currency and source connection.</p></div>
      {!rows?.transactions.length?<p className="py-6 text-center text-sm" style={{color:"var(--ink-3)"}}>Once a source syncs, its activity will appear here.</p>:<div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-xs"><thead><tr style={{color:"var(--ink-3)"}}>{["Date","Source","Type","Instrument / side","Amount","Currency"].map(label=><th key={label} className="border-b px-3 py-3 font-medium" style={{borderColor:"var(--hairline)"}}>{label}</th>)}</tr></thead><tbody>{rows.transactions.slice(0,20).map(tx=><tr key={tx.id} className="border-b last:border-0" style={{borderColor:"var(--hairline)"}}><td className="px-3 py-3">{new Date(tx.occurred_at).toLocaleDateString()}</td><td className="px-3 py-3">{rows.connections.find(c=>c.id===tx.connection_id)?.label??"Source"}</td><td className="px-3 py-3 capitalize">{tx.kind}</td><td className="px-3 py-3">{tx.instrument??tx.side??"—"}</td><td className="tnum px-3 py-3">{tx.amount==null?"—":Number(tx.amount).toLocaleString(undefined,{maximumFractionDigits:4})}</td><td className="px-3 py-3">{tx.currency}</td></tr>)}</tbody></table></div>}
    </section>
    <p className="text-[11px] leading-5" style={{color:"var(--ink-3)"}}>Connections and balances reflect the latest successful provider sync, not necessarily real-time account state. Balances remain grouped by currency. PSXL does not move money or execute trades. Manage permissions, test connections and initiate syncs in Integrations.</p>
  </main>;
}

function Metric({icon:Icon,label,value,detail}:{icon:typeof Activity;label:string;value:string;detail:string}) {
  return <div className="rounded-xl border p-4" style={{borderColor:"var(--hairline)",background:"var(--surface)"}}><div className="flex items-center justify-between"><p className="text-xs" style={{color:"var(--ink-3)"}}>{label}</p><Icon size={16} style={{color:"var(--ink-3)"}}/></div><p className="tnum mt-2 text-2xl font-semibold">{value}</p><p className="mt-1 text-xs" style={{color:"var(--ink-3)"}}>{detail}</p></div>;
}
