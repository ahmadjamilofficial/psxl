import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ChartWorkspace } from "@/components/market/ChartWorkspace";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AnalyticalPageLayout, AnalyticalPanel } from "@/components/market/AnalyticalPageLayout";
import { DEMO_ORG_ID, useAuth } from "@/lib/auth-context";
import { normalizePlanId } from "@/lib/plans";
import { predictionEntitlement } from "@/lib/market/prediction-entitlements";
import { getDemoHistoricalSeries, PSX_COMPANIES, PSX_INDICES, useHistoricalSeries, useMarketStatus, useMarketUniverseAnalytics, type ChartRange } from "@/lib/market";
import { calculatePredictions } from "@/lib/market/prediction-engine";

export const Route = createFileRoute("/app/predictions")({
  head: () => ({ meta: [
    { title: "PSXL — Probabilistic Predictions" },
    { name: "description", content: "Probabilistic market scenarios across supported global equities, PSX instruments and crypto tickers." },
  ] }),
  component: PredictionsPage,
});

type Horizon = { sessions:number; quantiles:{q05:number;q10:number;q25:number;q50:number;q75:number;q90:number;q95:number}; probabilities:{up:number;gapExceeds2Pct:number|null;aboveTarget:number|null}; expectedReturn:number; var95:number|null; cvar95:number|null };
type Prediction = {
  model_version:string;as_of_timestamp:string;market_session_state:string;data_freshness_sec:number;sample_size:number;missing_data_ratio:number;
  regime_probs:Record<string,number>;transition_matrix:number[][];garch_params:Array<{omega:number;alpha:number;beta:number}>;
  ar_params:Array<{mu:number;phi:number}>;nu:number;shrinkage_lambda:number;anomaly_flags:Array<{index:number;time:number;return:number;robust_z:number}>;horizons:Horizon[];
  terminal_histogram:Array<{from:number;to:number;probability:number}>;
  calibration:{coverage_50:number|null;coverage_80:number|null;crps:number|null;brier:number|null;grade:string};
  caveats:string[];seed:number;paths:number;gap_stats:{mean:number;sd:number};amihud:number|null;
  tier:string;entitlements:{paths:number;horizons:number[];backgroundRuns:boolean;advancedTailRisk:boolean;multiPortfolio:boolean};
  data_source:string;data_freshness:string;cache:string;history_points:Array<{time:number;price:number}>;exchange:string;history_range:string;anomaly_flags:Array<{index:number;time:number;return:number;robust_z:number}>;
};

export function PredictionsPage(){
  const {session,profile}=useAuth();
  const demoMode=profile?.org_id===DEMO_ORG_ID;
  const plan=normalizePlanId(profile?.plan);
  const entitlement=predictionEntitlement(plan);
  const [symbol,setSymbol]=useState("HBL");
  const [exchange,setExchange]=useState("PSX");
  const [historyRange,setHistoryRange]=useState("5y");
  const [chartRange,setChartRange]=useState<ChartRange>("3mo");
  const [customHorizon,setCustomHorizon]=useState("");
  const [selectedHorizon,setSelectedHorizon]=useState(1);
  const [targetPrice,setTargetPrice]=useState("");
  const [prediction,setPrediction]=useState<Prediction|null>(null);
  const [error,setError]=useState<string|null>(null);
  const [loading,setLoading]=useState(false);
  const [mathOpen,setMathOpen]=useState(false);
  const [copied,setCopied]=useState(false);
  const [showAllFlags,setShowAllFlags]=useState(false);
  const status=useMarketStatus();
  const universe=useMarketUniverseAnalytics();
  const chartHistory=useHistoricalSeries(symbol,chartRange,exchange);
  const points=chartHistory.data?.points??prediction?.history_points??[];
  const lastClose=points.at(-1)?.price??null;

  useEffect(()=>{
    const params=new URLSearchParams(window.location.search);
    const requestedSymbol=params.get("symbol");
    const requestedExchange=params.get("exchange");
    if(requestedSymbol)setSymbol(requestedSymbol.trim().toUpperCase());
    if(requestedExchange)setExchange(requestedExchange.trim().toUpperCase());
  },[]);

  const instruments=useMemo(()=>{
    const m=new Map<string,string>();
    for(const i of PSX_INDICES)m.set(i.symbol,i.label);
    for(const c of PSX_COMPANIES)m.set(c.symbol,c.name);
    for(const c of universe.data?.symbols??[])m.set(c.symbol,c.name);
    return [...m.entries()].sort(([a],[b])=>a.localeCompare(b));
  },[universe.data?.symbols]);

  useEffect(()=>{let live=true;setLoading(true);setError(null);setPrediction(null);
    void (async()=>{
      try{
        const horizons=[...new Set([...entitlement.horizons,...(customHorizon? [Number(customHorizon)]:[])].filter(h=>Number.isInteger(h)&&h>=1&&h<=252))];
        if(demoMode){
          if(exchange!=="PSX")throw new Error("The guest workspace currently includes illustrative PSX sample data only. Sign in to analyse live data from other markets.");
          if(!PSX_COMPANIES.some(company=>company.symbol===symbol)&&!PSX_INDICES.some(index=>index.symbol===symbol))throw new Error(`No sample PSX dataset exists for "${symbol}". Try a listed sample ticker such as HBL.`);
          const sample=getDemoHistoricalSeries(symbol,historyRange==="1y"?"1y":historyRange==="5y"?"5y":"max");
          const bars=sample.bars.map(bar=>({time:bar.time,open:bar.open,high:bar.high,low:bar.low,close:bar.close,volume:bar.volume}));
          const seed=(symbol.split("").reduce((sum,char)=>sum+char.charCodeAt(0),0)*2654435761)>>>0;
          const result=calculatePredictions({symbol,bars,horizons,paths:entitlement.paths,seed,targetPrice:targetPrice?Number(targetPrice):undefined,marketSessionState:"DEMO SAMPLE",dataAsOf:sample.points.at(-1)?.time});
          const data={...result,tier:"pro_plus",entitlements:{paths:entitlement.paths,horizons,backgroundRuns:false,advancedTailRisk:true,multiPortfolio:false},history_points:sample.points.slice(-120),exchange:"PSX",symbol,history_range:historyRange,data_source:"Fictitious PSXL demo dataset",data_freshness:"FICTITIOUS SAMPLE DATA",cache:"DEMO"};
          if(live)setPrediction(data as Prediction);
          return;
        }
        const token=session?.access_token;
        if(!token)throw new Error("Sign in to generate a prediction snapshot.");
        const response=await fetch("/api/predictions",{method:"POST",headers:{authorization:`Bearer ${token}`,"content-type":"application/json"},body:JSON.stringify({symbol,exchange,range:historyRange,horizons,targetPrice:targetPrice?Number(targetPrice):undefined})});
        const data=await response.json();
        if(!response.ok)throw new Error(data.error??"Prediction request failed.");
        if(live)setPrediction(data as Prediction);
      }catch(e){if(live)setError(e instanceof Error?e.message:"Prediction request failed.");}
      finally{if(live)setLoading(false);}
    })();
    return()=>{live=false;};
  },[symbol,exchange,historyRange,customHorizon,session?.access_token,plan,targetPrice,demoMode,entitlement.paths]);

  const chosen=prediction?.horizons.find(h=>h.sessions===selectedHorizon)??prediction?.horizons[0]??null;
  const forecast=useMemo(()=>{
    if(!chosen||!lastClose||!points.length)return null;
    const last=points[points.length-1]!;
    const horizonDays=({1:1,5:7,21:30,126:183,252:365} as Record<number,number>)[chosen.sessions]??Math.max(1,Math.round(chosen.sessions*365/252));
    const endTime=last.time+horizonDays*24*60*60*1000;
    const steps=Math.min(24,Math.max(6,Math.ceil(chosen.sessions/5)));
    const project=(terminal:number)=>[
      {time:last.time,price:lastClose},
      ...Array.from({length:steps},(_,index)=>{
        const fraction=(index+1)/steps;
        return {time:Math.round(last.time+(endTime-last.time)*fraction),price:lastClose*Math.exp(Math.log(terminal/lastClose)*fraction)};
      }),
    ];
    return {
      points:project(chosen.quantiles.q50),
      lower:project(chosen.quantiles.q10),
      upper:project(chosen.quantiles.q90),
      basePrice:lastClose,
      direction:chosen.quantiles.q50>lastClose*1.0005?"up" as const:chosen.quantiles.q50<lastClose*.9995?"down" as const:"flat" as const,
    };
  },[chosen,points,lastClose]);
  const histogram=prediction?.terminal_histogram??[];
  const askContext=prediction&&chosen?[
    "PSXL probabilistic forecast context (not investment advice)",
    `Symbol: ${symbol}; horizon: ${chosen.sessions} trading sessions; model: ${prediction.model_version}; as of: ${prediction.as_of_timestamp}.`,
    `P(up): ${(chosen.probabilities.up*100).toFixed(1)}%; P(price ≥ threshold): ${chosen.probabilities.aboveTarget==null?"not specified":(chosen.probabilities.aboveTarget*100).toFixed(1)+"%"}; expected return: ${(chosen.expectedReturn*100).toFixed(2)}%; q10/q50/q90: ${chosen.quantiles.q10.toFixed(2)} / ${chosen.quantiles.q50.toFixed(2)} / ${chosen.quantiles.q90.toFixed(2)}.`,
    `Regime posterior: ${Object.entries(prediction.regime_probs).map(([k,v])=>`${k} ${(v*100).toFixed(1)}%`).join(", ")}.`,
    `Data freshness: ${prediction.data_freshness}; sample: ${prediction.sample_size}; calibration: ${prediction.calibration.grade}.`,
    "Treat the output as uncertain statistical scenarios, not a deterministic target or recommendation. Never use this context to alter FIFO/CGT calculations.",
  ].join("\n"):"";

  async function copyAskContext(){
    if(!askContext)return;
    await navigator.clipboard.writeText(askContext);setCopied(true);window.setTimeout(()=>setCopied(false),1800);
  }

  return <AnalyticalPageLayout title="Probabilistic Predictions" subtitle="Probabilistic market scenarios across supported equities and crypto tickers, with visible uncertainty bands—not deterministic price targets." status={status.data} freshness={prediction?.data_freshness??"HISTORICAL"} source={prediction?.data_source??"Market history"} fetchedAt={prediction?.as_of_timestamp}
    actions={<div className="flex flex-wrap gap-2">
      <input aria-label="Ticker symbol" list="prediction-symbols" value={symbol} onChange={e=>setSymbol(e.target.value.toUpperCase())} placeholder="Ticker (e.g. HBL, AAPL, BTC-USD)" className="w-56 rounded-md px-3 py-2 text-sm" style={{border:"1px solid var(--hairline)",background:"var(--surface-sunken)",color:"var(--color-text)"}}/>
      <datalist id="prediction-symbols">{instruments.map(([ticker,name])=><option key={ticker} value={ticker}>{name}</option>)}</datalist>
      <select aria-label="Market or exchange" value={exchange} onChange={e=>setExchange(e.target.value)} className="rounded-md px-3 py-2 text-sm" style={{border:"1px solid var(--hairline)",background:"var(--surface-sunken)",color:"var(--color-text)"}}>{(demoMode?["PSX"]:["PSX","NYSE","NASDAQ","AMEX","LSE","ASX","TSX","TSE","HKEX","NSE","BSE","SGX","XETRA","TADAWUL","JSE","CRYPTO"]).map(x=><option key={x} value={x}>{x}</option>)}</select>
      <select aria-label="Historical lookback" value={historyRange} onChange={e=>setHistoryRange(e.target.value)} className="rounded-md px-3 py-2 text-sm" style={{border:"1px solid var(--hairline)",background:"var(--surface-sunken)",color:"var(--color-text)"}}><option value="1y">1Y history</option><option value="5y">5Y history</option><option value="max">Max history</option></select>
    </div>}>
    <div className="space-y-6">
      {demoMode&&<div className="rounded-xl border px-4 py-3 text-xs" style={{borderColor:"var(--hairline)",background:"var(--surface)",color:"var(--ink-2)"}}><strong className="mr-2">GUEST DEMO · SIMULATED DATA</strong>Forecasts run locally against generated PSX sample prices. No live quotes, real account records or prediction audit entries are used.</div>}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl p-4" style={{border:"1px solid var(--hairline)",background:"var(--surface)"}}>
        <div><div className="flex flex-wrap items-center gap-2"><strong className="text-[30px] font-bold tracking-tight tabular-nums">{symbol}</strong><span className="rounded px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider" style={{background:"var(--surface-sunken)",color:"var(--ink-2)"}}>{exchange}</span><span className="text-xs" style={{color:"var(--ink-3)"}}>{prediction?.market_session_state??(exchange==="PSX"?status.data?.session:"")??"…"}</span></div><div className="mt-1 font-mono text-[11px]" style={{color:"var(--ink-3)"}}>{prediction?.model_version??"Model initialising…"}</div><p className="mt-1 max-w-xl text-[11px]" style={{color:"var(--ink-3)"}}>Ticker-specific regime, volatility, autoregressive and historical-analogue regression fitted to verified {symbol} history for this run. Forecasts are probabilistic, not price promises.</p></div>
        <div className="flex flex-wrap items-center gap-2"><label className="flex items-center gap-2 text-xs" style={{color:"var(--ink-3)"}}>Target price threshold <input aria-label="Target price threshold" type="number" min="0" step="any" value={targetPrice} onChange={e=>setTargetPrice(e.target.value)} placeholder="Optional price" className="w-28 rounded-md px-2 py-2" style={{border:"1px solid var(--hairline)",background:"var(--surface-sunken)",color:"var(--color-text)"}}/></label>
        <label className="flex items-center gap-1 text-xs">Custom sessions (1–252) <input aria-label="Custom forecast horizon in trading sessions" type="number" min="1" max="252" value={customHorizon} onChange={e=>{setCustomHorizon(e.target.value);if(Number(e.target.value)>0)setSelectedHorizon(Number(e.target.value));}} placeholder="e.g. 30" className="w-16 rounded-md px-2 py-2" style={{border:"1px solid var(--hairline)",background:"var(--surface-sunken)",color:"var(--color-text)"}}/></label><span className="rounded-full px-3 py-1 text-xs" style={{border:"1px solid var(--hairline)"}}>Grade {prediction?.calibration.grade??"—"}</span></div>
      </div>

      {prediction&&<div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wider" style={{color:"var(--ink-3)"}}>Forecast horizon</p>
          <span className="text-xs tnum" style={{color:"var(--ink-3)"}}>Select a horizon to update the analysis</span>
        </div>
        <div className="grid grid-cols-5 gap-2">
          {[{h:1,label:"24H"},{h:5,label:"1W"},{h:21,label:"1M"},{h:126,label:"6M"},{h:252,label:"1Y"}].filter(x=>entitlement.horizons.includes(x.h)).map(x=><button key={x.h} onClick={()=>setSelectedHorizon(x.h)} aria-pressed={selectedHorizon===x.h} className="min-h-9 rounded-lg px-2 py-2 text-xs font-semibold" style={{background:selectedHorizon===x.h?"var(--surface-sunken)":"var(--surface)",border:selectedHorizon===x.h?"1px solid var(--color-accent)":"1px solid var(--hairline)",color:"var(--color-text)"}}>{x.label}</button>)}
        </div>
        {chosen&&<AnalyticalPanel title={`Terminal-price distribution · ${symbol}`} subtitle={`Selected horizon: ${chosen.sessions} trading sessions · red: below last close · green: at/above last close`}>
          <ClientOnly fallback={<div className="h-36 animate-pulse rounded-lg bg-[var(--surface-sunken)]"/>}>
            <div className="h-40"><ResponsiveContainer width="100%" height="100%"><BarChart data={[{quantile:"P05",price:chosen.quantiles.q05},{quantile:"P10",price:chosen.quantiles.q10},{quantile:"P25",price:chosen.quantiles.q25},{quantile:"P50",price:chosen.quantiles.q50},{quantile:"P75",price:chosen.quantiles.q75},{quantile:"P90",price:chosen.quantiles.q90},{quantile:"P95",price:chosen.quantiles.q95}]} margin={{top:8,right:8,bottom:0,left:4}}>
              <CartesianGrid stroke="var(--hairline)" vertical={false}/><XAxis dataKey="quantile" tick={{fontSize:11,fill:"var(--ink-3)"}}/><YAxis domain={["auto","auto"]} width={64} tick={{fontSize:11,fill:"var(--ink-3)"}}/><Tooltip contentStyle={{background:"var(--surface)",border:"1px solid var(--hairline)",borderRadius:8,fontSize:12}} formatter={(v:number)=>[v.toLocaleString("en-PK",{maximumFractionDigits:2}),"Terminal price"]}/>
              <Bar dataKey="price" radius={[4,4,0,0]}>{[{price:chosen.quantiles.q05},{price:chosen.quantiles.q10},{price:chosen.quantiles.q25},{price:chosen.quantiles.q50},{price:chosen.quantiles.q75},{price:chosen.quantiles.q90},{price:chosen.quantiles.q95}].map((item,i)=><Cell key={i} fill={lastClose==null?"#64748b":item.price<lastClose?"#dc2626":"#16a34a"}/>)}</Bar>
            </BarChart></ResponsiveContainer></div>
          </ClientOnly>
          <div className="mt-3 grid grid-cols-7 gap-1 text-center">
            {(["q05","q10","q25","q50","q75","q90","q95"] as const).map((key,i)=><div key={key} className="min-w-0 rounded-md px-1 py-2" style={{background:"var(--surface-sunken)"}}><div className="font-mono text-[10px] font-semibold" style={{color:"var(--ink-3)"}}>P{[5,10,25,50,75,90,95][i]}</div><div className="mt-1 whitespace-nowrap font-mono text-[11px] tabular-nums" style={{color:"var(--color-text)"}}>{chosen.quantiles[key].toLocaleString("en-PK",{maximumFractionDigits:2})}</div></div>)}
          </div>
        </AnalyticalPanel>}
      </div>}

      {plan==="free"&&<div className="flex min-h-10 items-center rounded-lg px-3 text-xs" style={{border:"1px solid var(--hairline)",background:"var(--surface)",color:"var(--ink-2)"}}><span className="font-semibold">Starter insights · Preview</span><span className="ml-2" style={{color:"var(--ink-3)"}}>1,000-path cached snapshot</span></div>}

      {error&&<div role="status" aria-live="polite" className="rounded-xl p-4 text-sm" style={{border:"1px solid var(--hairline)",background:"var(--surface)",color:"var(--ink-2)"}}>{error}</div>}
      {loading&&<div role="status" aria-live="polite" className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm" style={{border:"1px solid var(--hairline)",background:"var(--surface)",color:"var(--ink-2)"}}><span className="size-4 shrink-0 animate-spin rounded-full border-2 border-current border-r-transparent" aria-hidden="true"/><span><strong className="block text-xs font-semibold">Generating forecast</strong><span className="text-xs" style={{color:"var(--ink-3)"}}>Fitting volatility and simulating market scenarios…</span></span></div>}

      {prediction&&chosen&&<>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
          <Metric label="Probability of up" value={pct(chosen.probabilities.up)} detail={`P(return > 0) · ${chosen.sessions} sessions`}/>
          <Metric label="Mean simulated return" value={pct(chosen.expectedReturn)} detail="Mean simulated return; median shown in fan chart"/>
          <Metric label="Median scenario" value={chosen.quantiles.q50.toLocaleString("en-PK",{maximumFractionDigits:2})} detail="Quote currency / index points"/>
          <Metric label="VaR 95%" value={chosen.var95==null?"—":pct(chosen.var95)} detail="Loss quantile, 5% lower tail"/><Metric label="P(Price ≥ threshold)" value={chosen.probabilities.aboveTarget==null?"Set target":pct(chosen.probabilities.aboveTarget)} detail={targetPrice?`Threshold ${Number(targetPrice).toLocaleString("en-US")}`:"Optional user-defined price threshold"}/>
          <Metric label="CVaR 95%" value={entitlement.tailRisk&&chosen.cvar95!=null?pct(chosen.cvar95):"Tax Pro+"} detail={entitlement.tailRisk?"Expected shortfall in worst 5%":"Upgrade for tail-risk metrics"}/>
        </div>

        {entitlement.fanChart && <AnalyticalPanel title={`Price history & forecast · ${symbol}`} subtitle={`Same verified market-history feed and chart workspace used across PSXL. ${chosen.sessions} sessions · P50 median · P10–P90 uncertainty range.`}>
          <div className="mb-3 flex flex-wrap gap-3 text-xs" style={{color:"var(--ink-3)"}}>
            <span className="inline-flex items-center gap-1"><i className="size-2 rounded-full" style={{background:"#64748b"}}/> Observed market data</span>
            <span className="inline-flex items-center gap-1"><i className="size-2 rounded-full" style={{background:forecast?.direction==="down"?"#dc2626":"#16a34a"}}/> Forecast P50 and confidence bounds</span>
            <span>Forecast tint follows the selected horizon’s median direction; it is a scenario, not a guaranteed outcome.</span>
          </div>
          <ClientOnly fallback={<div className="h-[380px] animate-pulse rounded-lg bg-[var(--surface-sunken)]"/>}>
            <ChartWorkspace points={points} bars={chartHistory.data?.bars} range={chartRange} onRange={setChartRange}
              height={380} loading={chartHistory.isLoading}
              error={chartHistory.data?.meta.error && !points.length ? chartHistory.data.meta.error : null}
              forecast={forecast}/>
          </ClientOnly>
        </AnalyticalPanel>}

        {prediction.anomaly_flags?.length>0&&<AnalyticalPanel title="Historical data-quality flags" subtitle="Highest robust-z observations shown first. Confirm potential corporate actions against official exchange records."><div className="max-h-44 space-y-2 overflow-y-auto text-xs">{[...prediction.anomaly_flags].sort((a,b)=>Math.abs(b.robust_z)-Math.abs(a.robust_z)).slice(0,showAllFlags?undefined:4).map((a,i)=><div key={`${a.time}-${i}`} className="flex flex-wrap justify-between gap-2 border-b pb-2 last:border-0" style={{borderColor:"var(--hairline)"}}><span>{new Date(a.time).toLocaleDateString()} · return {(a.return*100).toFixed(2)}%</span><strong className="rounded px-2 py-0.5 font-mono" style={{background:"var(--surface-sunken)"}}>Robust z {a.robust_z.toFixed(1)}</strong></div>)}</div>{prediction.anomaly_flags.length>4&&<button type="button" onClick={()=>setShowAllFlags(v=>!v)} className="mt-3 text-xs font-semibold" style={{color:"var(--color-accent)"}}>{showAllFlags?"Show fewer":`Show all (${prediction.anomaly_flags.length})`}</button>}</AnalyticalPanel>}
        {entitlement.regimeSummary && <div className="grid gap-4 xl:grid-cols-2">
          <AnalyticalPanel title="Current regime posterior" subtitle="Forward-filtered probabilities across three volatility/return regimes">
            <div className="space-y-3">{Object.entries(prediction.regime_probs).map(([name,value])=><div key={name}><div className="mb-1 flex justify-between text-xs"><span>{name.replaceAll("_"," ")}</span><strong>{pct(value)}</strong></div><div className="h-2 overflow-hidden rounded-full" style={{background:"var(--surface-sunken)"}}><div className="h-full rounded-full" style={{width:`${value*100}%`,background:name.includes("stress")?"#dc2626":name.includes("trend")?"#16a34a":"#64748b"}}/></div></div>)}</div>
            <div className="mt-4 overflow-x-auto"><table className="w-full text-xs"><thead><tr><th className="p-2 text-left">From / to</th>{["Range","Trend","Stress"].map(x=><th key={x} className="p-2 text-right">{x}</th>)}</tr></thead><tbody>{prediction.transition_matrix.map((row,i)=><tr key={i} style={{borderTop:"1px solid var(--hairline)"}}><td className="p-2">{["Range","Trend","Stress"][i]}</td>{row.map((v,j)=><td key={j} className="p-2 text-right tnum">{(v*100).toFixed(1)}%</td>)}</tr>)}</tbody></table></div>
          </AnalyticalPanel>
          <AnalyticalPanel title="Terminal return distribution" subtitle="Monte Carlo path share by terminal return bucket">
            <div className="space-y-2">{histogram.map((bin,i)=><div key={i} className="grid grid-cols-[76px_1fr_44px] items-center gap-2 text-xs"><span>{bin.from===-1?"≤−20%":bin.from===Infinity?"":bin.to===Infinity?"≥100%":`${(bin.from*100).toFixed(0)} to ${(bin.to*100).toFixed(0)}%`}</span><div className="h-2 overflow-hidden rounded-full" style={{background:"var(--surface-sunken)"}}><div className="h-full" style={{width:`${bin.probability*100}%`,background:bin.to<=0?"#dc2626":bin.from>=0?"#16a34a":"#64748b"}}/></div><span className="text-right tnum">{pct(bin.probability)}</span></div>)}</div>
          </AnalyticalPanel>
        </div>}

        {entitlement.regimeSummary && <AnalyticalPanel title="Calibration & reproducibility" subtitle="Calibration is intentionally not fabricated; coverage and scores populate after realized forecasts are recorded.">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Metric label="Empirical 50% coverage" value={fmtMetric(prediction.calibration.coverage_50)} detail="Requires out-of-sample outcomes"/><Metric label="Empirical 80% coverage" value={fmtMetric(prediction.calibration.coverage_80)} detail="Requires out-of-sample outcomes"/><Metric label="CRPS" value={fmtMetric(prediction.calibration.crps)} detail="Not yet available"/><Metric label="Brier score" value={fmtMetric(prediction.calibration.brier)} detail="Not yet available"/></div>
          <p className="mt-3 text-xs" style={{color:"var(--ink-3)"}}>Run seed {prediction.seed} · {prediction.paths.toLocaleString()} paths · {prediction.sample_size} observations · missing-history proxy {(prediction.missing_data_ratio*100).toFixed(1)}% · {prediction.data_freshness} data · cache {prediction.cache}.</p>
        </AnalyticalPanel>}

        <div className="flex flex-wrap items-center gap-3"><button onClick={copyAskContext} className="rounded-lg px-4 py-2 text-sm font-semibold" style={{background:"var(--surface)",border:"1px solid var(--hairline)"}}>{copied?"Copied Ask PSXL context":"Copy scoped Ask PSXL context"}</button><span className="text-xs" style={{color:"var(--ink-3)"}}>Copies only this symbol, horizon and model snapshot; it does not expose ledger records.</span></div>

        <AnalyticalPanel title="Math & assumptions" subtitle="Model specification and limitations">
          <button onClick={()=>setMathOpen(v=>!v)} aria-expanded={mathOpen} className="text-sm font-semibold">{mathOpen?"Hide":"Show"} model details</button>
          {mathOpen&&<div className="mt-3 space-y-3 text-sm" style={{color:"var(--ink-2)"}}>
            <p>Log returns: rₜ = ln(Pₜ / Pₜ₋₁). Robust scale: σMAD = 1.4826 × median(|rₜ − median(r)|). Observations beyond six robust scales are flagged and winsorized for model fitting; the observed price series is never silently rewritten. Confirm possible corporate actions against exchange records.</p>
            <p>Three-state Gaussian forward filter with Dirichlet(1) transition smoothing. Regime-conditional GARCH(1,1) uses variance targeting and enforces α + β less than 1. AR(1) mean reversion is constrained to |φ| less than 1.</p>
            <p>Drift shrinkage λ = {prediction.shrinkage_lambda.toFixed(3)}; Student-t degrees of freedom ν = {prediction.nu}; missing-history proxy {(prediction.missing_data_ratio*100).toFixed(1)}%; overnight gap P(|g|&gt;2%) {chosen.probabilities.gapExceeds2Pct==null?"unavailable":pct(chosen.probabilities.gapExceeds2Pct)}; Amihud proxy {prediction.amihud==null?"unavailable":prediction.amihud.toExponential(3)}.</p>
            <p>Monte Carlo uses stratified antithetic Student-t innovations with a fixed auditable seed. Forecast prices are strictly positive by construction. Calibration is N/A until a rolling out-of-sample forecast store is populated.</p>
            <ul className="list-disc space-y-1 pl-5">{prediction.caveats.map((c,i)=><li key={i}>{c}</li>)}</ul>
            <p className="font-medium">PSXL provides analytical and recordkeeping tools only. This is not investment, tax, or legal advice. Forecast distributions are uncertain and may fail under regime shifts or data errors.</p>
          </div>}
        </AnalyticalPanel>
      </>}
      {!prediction&&!loading&&!error&&<div className="rounded-xl p-6 text-sm" style={{background:"var(--surface)",color:"var(--ink-3)"}}>Enter a ticker and market to load its forecast snapshot.</div>}
    </div>
  </AnalyticalPageLayout>;
}

function Metric({label,value,detail}:{label:string;value:string;detail:string}){return <div className="rounded-xl p-4" style={{border:"1px solid var(--hairline)",background:"var(--surface)"}}><p className="text-[11px] font-semibold uppercase tracking-wide" style={{color:"var(--ink-3)"}}>{label}</p><p className="mt-1 whitespace-nowrap text-2xl font-semibold tabular-nums">{value}</p><p className="mt-1 text-xs" style={{color:"var(--ink-3)"}}>{detail}</p></div>;}
function pct(v:number){return `${(v*100).toFixed(1)}%`;}
function fmtMetric(v:number|null){return v==null?"N/A":v.toFixed(4);}
