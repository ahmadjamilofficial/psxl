import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { supabaseServerConfig } from "@/lib/env.server";
import { normalizePlanId } from "@/lib/plans";
import { predictionEntitlement } from "@/lib/market/prediction-entitlements";
import { redisGetJson, redisSetJson } from "@/lib/redis.server";
import { calculatePredictions, PREDICTION_MODEL_VERSION, type PredictionBar } from "@/lib/market/prediction-engine";
import { getMarketStatus } from "@/lib/market/provider";

const json=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});

export const Route=createFileRoute("/api/predictions")({
  server:{handlers:{POST:async({request})=>{
    const authorization=request.headers.get("authorization")??"";
    if(!authorization.startsWith("Bearer "))return json({error:"Sign in to generate predictions."},401);
    const config=supabaseServerConfig();if(!config)return json({error:"Prediction service is unavailable."},503);
    const db=createClient<Database>(config.url,config.key,{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}});
    const {data:auth,error:authError}=await db.auth.getUser();if(authError||!auth.user)return json({error:"Unauthorized."},401);
    const {data:profile}=await db.from("profiles").select("org_id").eq("user_id",auth.user.id).maybeSingle();
    if(!profile?.org_id)return json({error:"Workspace not found."},404);
    const {data:sub}=await db.from("subscriptions").select("plan,status,trial_end_at,current_period_end").eq("org_id",profile.org_id).maybeSingle();
    const status=String(sub?.status??"inactive").toLowerCase(),now=Date.now();
    const trial=status==="trialing"&&!!sub?.trial_end_at&&Date.parse(sub.trial_end_at)>now;
    const active=status==="active"&&!!sub?.current_period_end&&Date.parse(sub.current_period_end)>now;
    const plan=active||trial?normalizePlanId(sub?.plan):"free";
    const body=await request.json().catch(()=>null) as {symbol?:unknown;exchange?:unknown;range?:unknown;interval?:unknown;seed?:unknown;horizons?:unknown;targetPrice?:unknown}|null;
    const symbol=typeof body?.symbol==="string"?body.symbol.trim().toUpperCase():"";
    const exchange=typeof body?.exchange==="string"?body.exchange.trim().toUpperCase():"PSX";
    const range=typeof body?.range==="string"?body.range:"5y";
    const interval=typeof body?.interval==="string"?body.interval:"1d";
    if(!/^\^?[A-Z0-9][A-Z0-9.&_-]{0,19}$/.test(symbol))return json({error:"Provide a valid ticker symbol."},400);
    if(!/^[A-Z0-9 _.-]{2,40}$/.test(exchange))return json({error:"Provide a valid exchange/provider."},400);
    if(!["1y","5y","max"].includes(range)||interval!=="1d")return json({error:"Choose a supported daily history range (1 year, 5 years, or maximum available)."},400);
    const tier=predictionEntitlement(plan);
    const allowed=tier.horizons;
    const requested=Array.isArray(body?.horizons)?body!.horizons.filter((x):x is number=>typeof x==="number"&&Number.isInteger(x)&&x>=1&&x<=Math.max(...allowed)):allowed;
    const horizons=[...new Set(requested)].sort((a,b)=>a-b);
    if(!horizons.length)return json({error:"No permitted forecast horizon was selected."},403);
    const targetPrice=typeof body?.targetPrice==="number"&&Number.isFinite(body.targetPrice)&&body.targetPrice>0?body.targetPrice:undefined;
    const seed=Number.isInteger(body?.seed)?Number(body!.seed)>>>0:((Date.now()^symbol.split("").reduce((a,c)=>a+c.charCodeAt(0),0))>>>0);
    const marketUrl=new URL("/api/market-data",request.url);marketUrl.searchParams.set("symbol",symbol);marketUrl.searchParams.set("exchange",exchange);marketUrl.searchParams.set("range",range);marketUrl.searchParams.set("interval",interval);
    const marketResponse=await fetch(marketUrl,{headers:{accept:"application/json"},cache:"no-store"});
    if(!marketResponse.ok){
       const unavailable=await marketResponse.json().catch(()=>({}));
       const status=marketResponse.status===404?404:marketResponse.status===400?400:503;
       return json({error:typeof unavailable.error==="string"?unavailable.error:`${exchange} historical data is currently unavailable.`,code:unavailable.code??(status===404?"INSTRUMENT_NOT_FOUND":"MARKET_DATA_UNAVAILABLE"),exchange,provider:unavailable.provider??unavailable.meta?.source??"Market data provider",requested_symbol:symbol,provider_status:marketResponse.status},status);
     }
    const payload=await marketResponse.json() as {points?:Array<{time:number;price:number}>;meta?:{fetchedAt?:string;freshness?:string;source?:string};error?:string};
    const points=(payload.points??[]).filter(p=>Number.isFinite(p.time)&&Number.isFinite(p.price)&&p.price>0).sort((a,b)=>a.time-b.time);
    if(points.length<60)return json({error:`At least 60 valid daily closes are required; received ${points.length}.`,sample_size:points.length},422);
    const bars:PredictionBar[]=points.map(p=>({time:p.time,close:p.price}));
    const lastBar=points.at(-1)!.time,cacheKey=`psxl:cache:v1:predictions:${exchange}:${symbol}:${range}:${horizons.join("-")}:${lastBar}:${PREDICTION_MODEL_VERSION}:${plan}:${targetPrice??"none"}`;
    const cached=plan==="free"?await redisGetJson<Record<string,unknown>>(cacheKey):null;
    if(cached)return json({...cached,cache:"HIT",tier:plan});
    const market=exchange==="PSX"?await getMarketStatus():null;
    try{
      const result=calculatePredictions({symbol,bars,horizons,paths:tier.paths,seed,targetPrice,marketSessionState:market?.session??"UNKNOWN",dataAsOf:Date.parse(payload.meta?.fetchedAt??"")||Date.now()});
      const output={...result,model_scope:"Generic statistical model fitted to the selected ticker historical price series for this run; not pretrained exclusively on HBL.",history_points:points.slice(-120),exchange,symbol,history_range:range,tier:plan,entitlements:{paths:tier.paths,horizons,backgroundRuns:plan==="tax_pro"||plan==="pro_plus",advancedTailRisk:plan==="tax_pro"||plan==="pro_plus",multiPortfolio:plan==="pro_plus"},data_source:payload.meta?.source??"PSX EOD",data_freshness:payload.meta?.freshness??"UNKNOWN",cache:"MISS"};
      if(plan==="free")await redisSetJson(cacheKey,output,15*60);
      // Audit is intentionally separate from FIFO/CGT tables. If migration has not
      // yet been applied, the forecast still succeeds and the audit failure is surfaced.
      const auditDb=db as unknown as {from:(table:string)=>{insert:(row:unknown)=>Promise<{error?:{message:string}}>}};
      const audit=await auditDb.from("psxl_prediction_runs").insert({user_id:auth.user.id,org_id:profile.org_id,symbol,model_version:result.model_version,seed,paths:result.paths,horizons,lookback:bars.length,last_bar_ts:new Date(lastBar).toISOString(),forecast:output,inputs:{exchange,range,freshness:payload.meta?.freshness,source:payload.meta?.source,plan}});
      if(audit.error)output.caveats.push("Prediction audit persistence is unavailable until the prediction-runs migration is applied.");
      return json(output);
    }catch(error){
      const e=error as Error&{code?:string;anomalies?:unknown};
      return json({error:e.message,code:e.code,anomalies:e.anomalies},422);
    }
  }}}
});
