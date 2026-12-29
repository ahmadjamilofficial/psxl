/**
 * PSXL probabilistic prediction engine.
 * Pure deterministic math: no ledger imports, no network calls, no fabricated prices.
 * Version changes whenever model assumptions or numerical methods change.
 */
export const PREDICTION_MODEL_VERSION = "psxl-regime-garch-pattern-v1.2.0";
export type RegimeName = "low_vol_range" | "trend_expansion" | "stress_gap";
export interface PredictionBar { time: number; open?: number; high?: number; low?: number; close: number; volume?: number }
export interface PredictionHorizon {
  sessions: number;
  quantiles: { q05: number; q10: number; q25: number; q50: number; q75: number; q90: number; q95: number };
  probabilities: { up: number; gapExceeds2Pct: number | null; aboveTarget: number | null };
  expectedReturn: number;
  var95: number | null;
  cvar95: number | null;
}
export interface PredictionResult {
  model_version: string; as_of_timestamp: string; market_session_state: string;
  data_freshness_sec: number; sample_size: number; missing_data_ratio: number; regime_probs: Record<RegimeName, number>;
  transition_matrix: number[][]; garch_params: Array<{omega:number;alpha:number;beta:number}>;
  ar_params: Array<{mu:number;phi:number}>; nu: number; shrinkage_lambda: number;
  anomaly_flags: Array<{index:number;time:number;return:number;robust_z:number}>;
  horizons: PredictionHorizon[]; pattern_recognition: { window_sessions: number; matches: number; mean_similarity: number; mean_forward_return: number }; analytical_check: Array<{sessions:number;q10:number;q50:number;q90:number;median_relative_error:number}>; terminal_histogram: Array<{from:number;to:number;probability:number}>;
  calibration: {coverage_50:number|null;coverage_80:number|null;crps:number|null;brier:number|null;grade:"A"|"B"|"C"|"D"|"N/A"};
  caveats: string[]; seed: number; paths: number; gap_stats: {mean:number;sd:number}; amihud: number|null;
}
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
const mean=(a:number[])=>a.length?a.reduce((s,x)=>s+x,0)/a.length:0;
const variance=(a:number[],m=mean(a))=>a.length?a.reduce((s,x)=>s+(x-m)**2,0)/a.length:0;
function median(a:number[]):number { if(!a.length)return 0; const s=[...a].sort((x,y)=>x-y); const i=Math.floor(s.length/2); return s.length%2?s[i]!:((s[i-1]!+s[i]!)/2); }
function quantile(a:number[],p:number):number { const s=[...a].sort((x,y)=>x-y); if(!s.length)return 0; const x=clamp(p,0,1)*(s.length-1); const i=Math.floor(x); return s[i]!+(s[Math.min(i+1,s.length-1)]!-s[i]!)*(x-i); }
function rng(seed:number){let x=seed>>>0;return()=>{x=(x+0x6d2b79f5)|0;let t=Math.imul(x^(x>>>15),1|x);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};}
function normalInv(p:number):number {
  // Acklam rational approximation, deterministic and sufficiently accurate for simulation.
  const a=[-39.6968302866538,220.946098424521,-275.928510447969,138.357751867269,-30.6647980661472,2.50662827745924];
  const b=[-54.4760987982241,161.585836858041,-155.698979859887,66.8013118877197,-13.2806815528857];
  const c=[-0.00778489400243029,-0.322396458041136,-2.40075827716184,-2.54973253934373,4.37466414146497,2.93816398269878];
  const d=[0.00778469570904146,0.32246712907004,2.445134137143,3.75440866190742];
  const pl=0.02425, ph=1-pl; p=clamp(p,1e-12,1-1e-12);
  if(p<pl){const q=Math.sqrt(-2*Math.log(p));return (((((c[0]!*q+c[1]!)*q+c[2]!)*q+c[3]!)*q+c[4]!)*q+c[5]!)/((((d[0]!*q+d[1]!)*q+d[2]!)*q+d[3]!)*q+1);}
  if(p>ph){const q=Math.sqrt(-2*Math.log(1-p));return -(((((c[0]!*q+c[1]!)*q+c[2]!)*q+c[3]!)*q+c[4]!)*q+c[5]!)/((((d[0]!*q+d[1]!)*q+d[2]!)*q+d[3]!)*q+1);}
  const q=p-.5,r=q*q;return (((((a[0]!*r+a[1]!)*r+a[2]!)*r+a[3]!)*r+a[4]!)*r+a[5]!)*q/(((((b[0]!*r+b[1]!)*r+b[2]!)*r+b[3]!)*r+b[4]!)*r+1);
}
function studentT(u:number,nu:number):number {
  // Deterministic inverse-CDF approximation: normal / sqrt(chi-square_nu / nu).
  // Chi-square is generated from nu squared normal quantiles using stratified uniforms.
  let chi=0; for(let k=0;k<nu;k++){const z=normalInv(((u+(k*.61803398875))%1+1)%1);chi+=z*z;}
  return normalInv(u)/Math.sqrt(Math.max(chi/nu,1e-9));
}
/** Generate reproducible paired Student-t innovations for variance-reduced simulation. */
export function antitheticStudentTInnovations(count:number,nu=7,seed=42):number[] {
  const size=Math.max(0,Math.floor(count));
  const random=rng(seed),values:number[]=[];
  while(values.length<size){
    const draw=studentT(random(),nu)/Math.sqrt(nu/(nu-2));
    values.push(draw);
    if(values.length<size)values.push(-draw);
  }
  return values;
}
function normalize(p:number[]){const s=p.reduce((a,b)=>a+b,0)||1;return p.map(x=>x/s);}
function sampleCategorical(p:number[],u:number){let c=0;for(let i=0;i<p.length;i++){c+=p[i]!;if(u<=c)return i;}return p.length-1;}
function gaussianPdf(x:number,m:number,v:number){const vv=Math.max(v,1e-10);return Math.exp(-.5*(x-m)**2/vv)/Math.sqrt(2*Math.PI*vv);}
function regimeFor(r:number,sd:number):number {const a=Math.abs(r);return a>Math.max(sd*1.6,.025)?2:a>Math.max(sd*.65,.008)?1:0;}
export function calculatePredictions(input:{symbol:string;bars:PredictionBar[];horizons:number[];paths:number;seed:number;shrinkageLambda?:number;marketSessionState?:string;dataAsOf?:number;targetPrice?:number}):PredictionResult {
  const requestedHorizons=[...new Set(input.horizons.filter(h=>Number.isInteger(h)&&h>=1&&h<=252))].sort((a,b)=>a-b);
  if(!requestedHorizons.length)throw new Error("Choose at least one forecast horizon from 1 to 252 trading sessions.");
  const bars=input.bars.filter(b=>Number.isFinite(b.time)&&Number.isFinite(b.close)&&b.close>0).sort((a,b)=>a.time-b.time);
  if(bars.length<60)throw new Error("At least 60 valid daily closes are required.");
  const duplicateTimes=bars.filter((bar,index)=>index>0&&bar.time===bars[index-1]!.time).map(bar=>bar.time);
  if(duplicateTimes.length){
    const error=Object.assign(new Error("Historical data contains duplicate timestamps. Predictions are paused until the series is corrected."),{code:"DATA_QUALITY_REVIEW_REQUIRED",anomalies:duplicateTimes});
    throw error;
  }
  const closes=bars.map(b=>b.close), returns:number[]=[];
  for(let i=1;i<closes.length;i++)returns.push(Math.log(closes[i]!/closes[i-1]!));
  const center=median(returns), mad=median(returns.map(r=>Math.abs(r-center))), robustScale=1.4826*mad;
  const safeScale=robustScale>1e-8?robustScale:Math.max(Math.sqrt(variance(returns))*.25,1e-6);
  const anomalies=returns.map((r,i)=>({index:i+1,time:bars[i+1]!.time,return:r,robust_z:Math.abs(r-center)/safeScale})).filter(x=>x.robust_z>6);
  // Large one-session discontinuities are not silently winsorized into a forecast.
  // They may represent a bad quote, symbol mapping issue, or unadjusted corporate
  // action; require data review before downstream models consume the series.
  const severeAnomalies=anomalies.filter(x=>Math.abs(Math.expm1(x.return))>=1||x.robust_z>12);
  if(severeAnomalies.length){
    const error=Object.assign(new Error("Historical prices contain a severe one-session discontinuity. Verify the source data and corporate actions before generating predictions."),{code:"DATA_QUALITY_REVIEW_REQUIRED",anomalies:severeAnomalies});
    throw error;
  }
  // Robustly limit isolated extreme returns rather than failing the entire forecast.
  // This is a statistical guardrail, NOT a corporate-action adjustment: raw prices
  // remain untouched and every flagged observation is exposed to the caller.
  const winsor=returns.map(r=>clamp(r,center-4*safeScale,center+4*safeScale));
  const globalSd=Math.sqrt(variance(winsor));
  const labels=winsor.map(r=>regimeFor(r,globalSd));
  const counts=Array.from({length:3},()=>[1,1,1]);
  for(let i=1;i<labels.length;i++)counts[labels[i-1]!]![labels[i]!]!++;
  const transition=counts.map(row=>normalize(row));
  const regimeMeans=[0,1,2].map(k=>mean(winsor.filter((_,i)=>labels[i]===k)));
  const regimeVars=[0,1,2].map(k=>Math.max(variance(winsor.filter((_,i)=>labels[i]===k),regimeMeans[k]!),globalSd**2*.15,1e-8));
  let posterior=[1/3,1/3,1/3];
  for(const r of winsor){const prior=posterior.map((_,j)=>posterior.reduce((s,p,i)=>s+p*transition[i]![j]!,0));posterior=normalize(prior.map((p,k)=>p*gaussianPdf(r,regimeMeans[k]!,regimeVars[k]!)));}
  const regimeProbs=posterior as [number,number,number];
  const ar=[0,1,2].map(k=>{
    const pairs=winsor.slice(1).map((r,i)=>({x:winsor[i]!,y:r})).filter((_,i)=>labels[i+1]===k);
    const mx=mean(pairs.map(p=>p.x)),my=mean(pairs.map(p=>p.y));
    const cov=mean(pairs.map(p=>(p.x-mx)*(p.y-my))),vx=variance(pairs.map(p=>p.x),mx);
    const phi=clamp(vx>1e-10?cov/vx:0,-.95,.95);
    const mu=clamp((my-phi*mx)/(1-phi||1),-.05,.05);
    return {mu,phi};
  });
  // Regime-conditional GARCH moment fit with variance targeting and stationarity projection.
  const garch=[0,1,2].map(k=>{
    const sample=winsor.filter((_,i)=>labels[i]===k), v=Math.max(variance(sample),1e-8);
    const alpha=sample.length>=30?.08:.05,beta=sample.length>=30?.88:.85;
    const a=alpha,b=Math.min(beta,.995-alpha),omega=Math.max(v*(1-a-b),1e-10);
    return {omega,alpha:a,beta:b};
  });
  let varianceNow=globalSd**2;
  for(let i=1;i<winsor.length;i++){const k=labels[i-1]!;const p=garch[k]!;varianceNow=p.omega+p.alpha*winsor[i-1]!**2+p.beta*varianceNow;}
  const gaps:number[]=[];
  for(let i=1;i<bars.length;i++){const o=bars[i]!.open,prev=bars[i-1]!.close;if(o&&o>0&&prev>0)gaps.push(Math.log(o/prev));}
  const gapMean=mean(gaps),gapSd=Math.sqrt(variance(gaps));
  const amihudValues:number[]=[];
  for(let i=0;i<bars.length;i++){const b=bars[i]!;if(b.volume&&b.volume>0&&i>0)amihudValues.push(Math.abs(winsor[i-1]!)/(b.close*b.volume));}
  const amihud=amihudValues.length?median(amihudValues):null;
  const lambda=clamp(input.shrinkageLambda??(amihud==null?.45:clamp(.25+Math.log1p(amihud*1e8)/20,.25,.8)),0,1);
  const prior=0;
  // Nearest-analogue pattern recognition over standardized 20-session return windows.
  const patternWindow=20, recentPattern=winsor.slice(-20), patternMean=mean(recentPattern), patternScale=Math.sqrt(variance(recentPattern))||1e-8;
  const analogues:Array<{similarity:number;forward:number}>=[];
  for(let end=patternWindow;end<=winsor.length-patternWindow*2;end+=patternWindow){
    const candidate=winsor.slice(end-patternWindow,end),candidateMean=mean(candidate),candidateScale=Math.sqrt(variance(candidate))||1e-8;
    const a=recentPattern.map(x=>(x-patternMean)/patternScale),b=candidate.map(x=>(x-candidateMean)/candidateScale);
    const similarity=mean(a.map((x,i)=>x*b[i]!));
    if(similarity>=.35){const forward=mean(winsor.slice(end,Math.min(end+patternWindow,winsor.length)));if(Number.isFinite(forward))analogues.push({similarity,forward});}
  }
  const selectedAnalogues=analogues.sort((a,b)=>b.similarity-a.similarity).slice(0,10);
  const patternWeight=selectedAnalogues.reduce((sum,x)=>sum+x.similarity,0);
  const patternDailyReturn=patternWeight>0?selectedAnalogues.reduce((sum,x)=>sum+x.forward*x.similarity,0)/patternWeight:0;
  const patternConfidence=clamp(selectedAnalogues.length/10,0,1);
  const shrunk=ar.map(p=>(1-lambda)*p.mu+lambda*prior);
  const patternAdjusted=shrunk.map(value=>clamp(value*(1-.2*patternConfidence)+patternDailyReturn*.2*patternConfidence,-.01,.01));
  const nu=7, pathCount=Math.max(1000,Math.floor(input.paths/2)*2), maxH=Math.max(...requestedHorizons);
  const random=rng(input.seed), samples=new Map<number,number[]>();
  for(const h of requestedHorizons)samples.set(h,[]);
  const pairs=pathCount/2;
  for(let pair=0;pair<pairs;pair++){
    // Draw a fresh independent Student-t innovation for every future session,
    // then use its negative for the paired antithetic path.
    const innovations=Array.from({length:maxH},()=>studentT(random(),nu)/Math.sqrt(nu/(nu-2)));
    for(const sign of [1,-1]){
      let state=sampleCategorical(regimeProbs,random()),ret=winsor[winsor.length-1]!,sig2=varianceNow,logSum=0;
      const out=new Map<number,number>();
      for(let step=1;step<=maxH;step++){
        state=sampleCategorical(transition[state]!,random());
        const gp=garch[state]!,ap=ar[state]!;
        const innovation=sign*innovations[step-1]!;
        sig2=gp.omega+gp.alpha*(ret-ap.mu)**2+gp.beta*sig2;
        const shock=Math.sqrt(Math.max(sig2,1e-10))*innovation*(1+(amihud==null?0:Math.min(.75,Math.log1p(amihud*1e8)/30)));
        ret=patternAdjusted[state]!+ap.phi*(ret-patternAdjusted[state]!)+shock;
        // Overnight gap is a separate observed component, included only when opening data exists.
        if(step===1&&gaps.length)ret+=gapMean+gapSd*sign*normalInv(clamp(random(),1e-8,1-1e-8))*.25;
        logSum+=ret;
        if(requestedHorizons.includes(step))out.set(step,closes.at(-1)!*Math.exp(logSum));
      }
      for(const [h,v] of out)samples.get(h)!.push(v);
    }
  }
  const horizons=requestedHorizons.map(h=>{
    const prices=samples.get(h)??[], q={q05:quantile(prices,.05),q10:quantile(prices,.1),q25:quantile(prices,.25),q50:quantile(prices,.5),q75:quantile(prices,.75),q90:quantile(prices,.9),q95:quantile(prices,.95)};
    const rets=prices.map(p=>p/closes.at(-1)!-1),cut=quantile(rets,.05),tail=rets.filter(r=>r<=cut);
    return {sessions:h,quantiles:q,probabilities:{up:rets.filter(r=>r>0).length/Math.max(1,rets.length),gapExceeds2Pct:gaps.length?gaps.filter(g=>Math.abs(g)>.02).length/gaps.length:null,aboveTarget:input.targetPrice&&input.targetPrice>0?prices.filter(p=>p>=input.targetPrice!).length/Math.max(1,prices.length):null},expectedReturn:mean(rets),var95:-cut,cvar95:tail.length?-mean(tail):null};
  });
  const analytical_check=requestedHorizons.map(h=>{const m=mean(winsor)*h,sd=Math.sqrt(variance(winsor)*h),baseSd=Math.sqrt(variance(winsor)),m3=mean(winsor.map(x=>(x-mean(winsor))**3)),skew=baseSd>0?(m3/Math.pow(baseSd,3))/Math.sqrt(h):0;const cf=(z:number)=>z+(skew/6)*(z*z-1);const px=(z:number)=>closes.at(-1)!*Math.exp(m+sd*cf(z));const simulated=samples.get(h)??[];const q50=quantile(simulated,.5),a50=px(0);return {sessions:h,q10:px(-1.2815515655),q50:a50,q90:px(1.2815515655),median_relative_error:Math.abs(a50-q50)/Math.max(q50,1e-9)};});
  const terminal=samples.get(Math.max(...requestedHorizons))??[], rets=terminal.map(p=>p/closes.at(-1)!-1);
  const edges=[-1,-.2,-.1,-.05,-.02,0,.02,.05,.1,.2,1,Infinity];
  const histogram=edges.slice(0,-1).map((from,i)=>({from,to:edges[i+1]!,probability:rets.filter(r=>r>=from&&r<(edges[i+1]??Infinity)).length/Math.max(1,rets.length)}));
  // No calibrated out-of-sample score exists yet, so never award a stronger grade.
  const grade: "A"|"B"|"C"|"D"|"N/A" = "D";
  const asOf=bars.at(-1)!.time;
  const longGaps=bars.slice(1).filter((bar,i)=>bar.time-bars[i]!.time>7*24*60*60*1000).length;
  const missingDataRatio=clamp((Math.max(0,252-bars.length)+longGaps)/252,0,1);
  return {model_version:PREDICTION_MODEL_VERSION,as_of_timestamp:new Date(asOf).toISOString(),market_session_state:input.marketSessionState??"UNKNOWN",data_freshness_sec:Math.max(0,Math.floor(((input.dataAsOf??asOf)-asOf)/1000)),sample_size:bars.length,missing_data_ratio:missingDataRatio,regime_probs:{low_vol_range:regimeProbs[0],trend_expansion:regimeProbs[1],stress_gap:regimeProbs[2]},pattern_recognition:{window_sessions:patternWindow,matches:selectedAnalogues.length,mean_similarity:patternWeight/Math.max(1,selectedAnalogues.length),mean_forward_return:patternDailyReturn},transition_matrix:transition,garch_params:garch,ar_params:ar,nu,shrinkage_lambda:lambda,anomaly_flags:anomalies,horizons,analytical_check,terminal_histogram:histogram,calibration:{coverage_50:null,coverage_80:null,crps:null,brier:null,grade},caveats:["Extreme historical returns are robustly winsorized for model fitting and exposed in anomaly_flags; this does not replace verified split/dividend adjustments or alter displayed prices.","Regime labels use a transparent volatility-threshold filter with Gaussian forward filtering, not a fully optimized latent-state HMM.","GARCH parameters use variance targeting and constrained moment estimates; they are not maximum-likelihood estimates.","Calibration fields remain unavailable until out-of-sample realized forecasts are persisted.","Nearest-analogue pattern prior compares standardized 20-session windows; sparse matches are confidence-shrunk and its contribution is capped.","The current history endpoint supplies closes only; opening gaps, intraday range and volume-based liquidity are not estimated."],seed:input.seed,paths:pathCount,gap_stats:{mean:gapMean,sd:gapSd},amihud};
}
