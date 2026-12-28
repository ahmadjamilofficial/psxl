import { normalizePlanId, planOf } from "./plans";

/**
 * The dashboard workspace tabs are available on every plan. Plan tiers change
 * the depth, quotas and workflows inside those tabs; they do not hide the
 * baseline workspace navigation. Other specialist modules continue to follow
 * the plan's explicit module allow-list.
 */
export const BASELINE_DASHBOARD_ROUTES = new Set([
  "parser", // Ask PSXL
  "overview",
  "market-intelligence", // Global Markets
  "market-distribution",
  "companies", // Company Directory
  "quantitative-lab",
  "predictions",
  "market-analysis",
  "portfolio",
  "ledger",
  "tax", // Tax Center
  "broker-desk",
  "reconciliation", // Exceptions
  "billing",
  "settings",
]);

export function canAccessDashboardRoute(
  plan: string | null | undefined,
  routeKey: string,
): boolean {
  if (BASELINE_DASHBOARD_ROUTES.has(routeKey)) return true;
  return planOf(normalizePlanId(plan)).modules.includes(routeKey);
}
