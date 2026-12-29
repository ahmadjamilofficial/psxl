import type { PlanId } from "@/lib/plans";
export interface PredictionEntitlement { paths:number; horizons:number[]; preview:boolean; fanChart:boolean; regimeSummary:boolean; tailRisk:boolean; backgroundRuns:boolean; multiPortfolio:boolean; askContextChars:number }
export const PREDICTION_ENTITLEMENTS:Record<PlanId,PredictionEntitlement>={
  free:{paths:1000,horizons:[1,5,21,126,252],preview:true,fanChart:true,regimeSummary:false,tailRisk:false,backgroundRuns:false,multiPortfolio:false,askContextChars:8000},
  investor:{paths:5000,horizons:[1,5,21,126,252],preview:false,fanChart:true,regimeSummary:true,tailRisk:false,backgroundRuns:false,multiPortfolio:false,askContextChars:24000},
  tax_pro:{paths:10000,horizons:[1,5,21,126,252],preview:false,fanChart:true,regimeSummary:true,tailRisk:true,backgroundRuns:true,multiPortfolio:false,askContextChars:48000},
  pro_plus:{paths:20000,horizons:[1,5,21,126,252],preview:false,fanChart:true,regimeSummary:true,tailRisk:true,backgroundRuns:true,multiPortfolio:true,askContextChars:80000},
};
export function predictionEntitlement(plan:PlanId){return PREDICTION_ENTITLEMENTS[plan];}
