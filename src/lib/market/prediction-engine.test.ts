import { describe, expect, it } from "vitest";
import { antitheticStudentTInnovations, calculatePredictions } from "./prediction-engine";
import { PREDICTION_ENTITLEMENTS } from "./prediction-entitlements";

function bars(n=252){
  let price=100;const out=[];
  for(let i=0;i<n;i++){const r=Math.sin(i*.71)*.009+Math.cos(i*.17)*.003;price*=Math.exp(r);out.push({time:Date.UTC(2025,0,1+i),open:price*.999,high:price*1.01,low:price*.99,close:price,volume:100000+i*100});}
  return out;
}
describe("PSXL probabilistic prediction engine",()=>{
  it("returns positive and monotonic price quantiles",()=>{
    const result=calculatePredictions({symbol:"TEST",bars:bars(),horizons:[1,5,20],paths:1000,seed:42});
    for(const h of result.horizons){const q=Object.values(h.quantiles);expect(q.every(x=>x>0)).toBe(true);for(let i=1;i<q.length;i++)expect(q[i]!).toBeGreaterThanOrEqual(q[i-1]!);}
    expect(result.analytical_check).toHaveLength(3);
    expect(result.pattern_recognition.window_sessions).toBe(20);
    expect(result.pattern_recognition.matches).toBeGreaterThanOrEqual(0);
    expect(result.analytical_check.every(x=>Number.isFinite(x.q10)&&x.q10>0&&x.q50>0&&x.q90>x.q10)).toBe(true);
  });
  it("reports the age of the newest market bar rather than fetch-to-bar latency",()=>{
    const data=bars();
    const result=calculatePredictions({symbol:"TEST",bars:data,horizons:[1],paths:1000,seed:7});
    expect(result.data_freshness_sec).toBeGreaterThan(60*60*24);
  });
  it("is reproducible for a fixed seed",()=>{
    const input={symbol:"TEST",bars:bars(),horizons:[1,5],paths:1000,seed:12345};
    expect(calculatePredictions(input)).toEqual(calculatePredictions(input));
  });
  it("uses antithetic innovations with zero paired mean",()=>{
    const values=antitheticStudentTInnovations(1000,7);
    expect(values.length).toBe(1000);
    expect(values.reduce((s,x)=>s+x,0)/values.length).toBeCloseTo(0,12);
    for(let i=0;i<values.length;i+=2)expect(values[i]!+values[i+1]!).toBeCloseTo(0,12);
  });
  it("enforces exact tier path and horizon quotas",()=>{
    expect(PREDICTION_ENTITLEMENTS.free.paths).toBe(1000);
    expect(PREDICTION_ENTITLEMENTS.free.horizons).toEqual([1,5,21,126,252]);
    expect(PREDICTION_ENTITLEMENTS.investor.paths).toBe(5000);
    expect(PREDICTION_ENTITLEMENTS.tax_pro.horizons).toEqual([1,5,21,126,252]);
    expect(PREDICTION_ENTITLEMENTS.pro_plus.paths).toBe(20000);
    expect(PREDICTION_ENTITLEMENTS.pro_plus.horizons).toEqual([1,5,21,126,252]);
  });
  it("blocks severe one-session price discontinuities pending data review",()=>{
    const data=bars();data[150]!.close*=4;data[151]!.open=data[150]!.close;
    expect(()=>calculatePredictions({symbol:"TEST",bars:data,horizons:[1],paths:1000,seed:1}))
      .toThrow(/severe one-session discontinuity/i);
  });
  it("blocks duplicate historical timestamps",()=>{
    const data=bars();data[100]!.time=data[99]!.time;
    expect(()=>calculatePredictions({symbol:"TEST",bars:data,horizons:[1],paths:1000,seed:1}))
      .toThrow(/duplicate timestamps/i);
  });
});
