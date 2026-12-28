// ─── Plan definitions, pricing, checkout, and entitlement checks ─────────────

export type PlanId = "free" | "investor" | "tax_pro" | "pro_plus";

export type ChargePeriod = "monthly" | "yearly";

export interface PlanLimits {
  id: PlanId;
  name: string;
  note: string;
  kelviqPlan: "free-plan" | "standard-plan" | "pro-plan" | "pro-plus";
  monthlyPrice: number;
  yearlyPrice: number;
  trialDays: number;
  popular: boolean;
  /** null = unlimited */
  transactionsPerMonth: number | null;
  taxProfiles: number | null;
  brokerAccounts: number | null;
  monthlyAiCredits: number;
  uploadsPerMonth: number;
  maxAgentSteps: number;
  /** Per-message attachment and prompt ceilings. */
  maxFilesPerMessage: number;
  maxFileSizeBytes: number;
  maxUploadBytes: number;
  /** Per-request context and response ceilings; monthlyAiCredits meters requests. */
  maxInputCharacters: number;
  maxOutputTokens: number;
  maxRowsPerExport: number | null;
  maxExportCharacters: number;
  maxWatchlistItems: number | null;
  maxTeamMembers: number | null;
  importMethods: Array<"manual" | "csv" | "xlsx" | "pdf" | "image" | "google_sheets" | "broker_sync" | "api">;
  exportFormats: Array<"csv" | "pdf" | "xlsx" | "json" | "markdown" | "text">;
  modules: string[];
  aiQuality: "limited" | "standard" | "high";
  features: {
    csvExport: boolean;
    pdfExport: boolean;
    anomalyDetection: boolean;
    taxLossHarvesting: boolean;
    multiAccount: boolean;
    teamRoles: boolean;
    apiAccess: boolean;
    backgroundTasks: boolean;
    advancedIntegrations: boolean;
    specialistAgents: boolean;
  };
  highlights: string[];
}

export const TRIAL_DAYS = 7;

export const KELVIQ_CHECKOUT_URL =
  (typeof import.meta !== "undefined" &&
    (import.meta.env?.["VITE_KELVIQ_CHECKOUT_URL"] as string | undefined)) ||
  "https://www.kelviq.com/buy/ac42e10b-db2e-44ca-b212-6d4f0429b6e3/?enabled=free-plan%2Cstandard-plan%2Cpro-plan%2Cpro-plus&plan_identifier=free-plan&charge_period=ONE_TIME";

const KELVIQ_PLAN_CHECKOUT_URLS: Partial<Record<PlanId, string>> = {
  investor: "https://www.kelviq.com/buy/ac42e10b-db2e-44ca-b212-6d4f0429b6e3/?enabled=standard-plan&plan_identifier=standard-plan&charge_period=MONTHLY",
  tax_pro: "https://www.kelviq.com/buy/ac42e10b-db2e-44ca-b212-6d4f0429b6e3/?enabled=pro-plan&plan_identifier=pro-plan&charge_period=MONTHLY",
  pro_plus: "https://www.kelviq.com/buy/ac42e10b-db2e-44ca-b212-6d4f0429b6e3/?enabled=pro-plus&plan_identifier=pro-plus&charge_period=MONTHLY",
};

export const PLANS: Record<PlanId, PlanLimits> = {
  free: {
    id: "free",
    name: "Starter",
    note: "Track your PSX trades without spreadsheets.",
    kelviqPlan: "free-plan",
    monthlyPrice: 0,
    yearlyPrice: 0,
    trialDays: 0,
    popular: false,
    transactionsPerMonth: 500,
    taxProfiles: 1,
    brokerAccounts: 1,
    monthlyAiCredits: 30,
    uploadsPerMonth: 2,
    maxAgentSteps: 4,
    maxFilesPerMessage: 2,
    maxFileSizeBytes: 2 * 1024 * 1024,
    maxUploadBytes: 4 * 1024 * 1024,
    maxInputCharacters: 8000,
    maxOutputTokens: 900,
    maxRowsPerExport: 500,
    maxExportCharacters: 100000,
    maxWatchlistItems: 10,
    maxTeamMembers: 1,
    importMethods: ["manual", "csv"],
    exportFormats: ["csv", "text"],
    modules: ["overview", "portfolio", "ledger", "watchlists", "tax", "parser", "market-distribution", "market-intelligence", "companies", "quantitative-lab", "predictions", "market-analysis", "broker-desk", "reconciliation", "settings", "billing"], 
    aiQuality: "limited",
    features: {
      csvExport: true,
      pdfExport: false,
      anomalyDetection: true,
      taxLossHarvesting: false,
      multiAccount: false,
      teamRoles: false,
      apiAccess: false,
      backgroundTasks: false,
      advancedIntegrations: false,
      specialistAgents: false,
    },
    highlights: [
      "Completely free — no card required",
      "500 ledger transactions / month",
      "30 AI prompts / credits per month",
      "2 statement uploads / month",
      "Basic anomaly detection and CSV export",
      "1 tax profile · 1 broker account",
    ],
  },
  investor: {
    id: "investor",
    name: "Investor",
    note: "Know your true returns, holdings, and dividend history.",
    kelviqPlan: "standard-plan",
    monthlyPrice: 3.99,
    yearlyPrice: 29,
    trialDays: TRIAL_DAYS,
    popular: false,
    transactionsPerMonth: 10000,
    taxProfiles: 2,
    brokerAccounts: 3,
    monthlyAiCredits: 300,
    uploadsPerMonth: 30,
    maxAgentSteps: 8,
    maxFilesPerMessage: 5,
    maxFileSizeBytes: 8 * 1024 * 1024,
    maxUploadBytes: 20 * 1024 * 1024,
    maxInputCharacters: 24000,
    maxOutputTokens: 1800,
    maxRowsPerExport: 10000,
    maxExportCharacters: 1000000,
    maxWatchlistItems: 100,
    maxTeamMembers: 3,
    importMethods: ["manual", "csv", "xlsx", "pdf", "google_sheets"],
    exportFormats: ["csv", "pdf", "markdown", "text"],
    modules: ["overview", "portfolio", "ledger", "watchlists", "tax", "parser", "market-distribution", "market-intelligence", "companies", "quantitative-lab", "predictions", "market-analysis", "broker-desk", "reconciliation", "financial-world", "activity", "review", "settings", "billing"],
    aiQuality: "standard",
    features: {
      csvExport: true,
      pdfExport: true,
      anomalyDetection: true,
      taxLossHarvesting: false,
      multiAccount: true,
      teamRoles: true,
      apiAccess: false,
      backgroundTasks: false,
      advancedIntegrations: false,
      specialistAgents: false,
    },
    highlights: [
      "10,000 ledger transactions / month",
      "300 AI credits / month",
      "30 statement uploads / month",
      "Standard AI quality",
      "Natural conversations and memory",
      "Document and transaction analysis",
      "PDF tax summary",
      "Anomaly detection",
    ],
  },
  tax_pro: {
    id: "tax_pro",
    name: "Tax Pro",
    note: "Keep clean records and generate tax-ready reports.",
    kelviqPlan: "pro-plan",
    monthlyPrice: 7.99,
    yearlyPrice: 54,
    trialDays: 0,
    popular: false,
    transactionsPerMonth: 100000,
    taxProfiles: null,
    brokerAccounts: 10,
    monthlyAiCredits: 1500,
    uploadsPerMonth: 1000,
    maxAgentSteps: 12,
    maxFilesPerMessage: 10,
    maxFileSizeBytes: 12 * 1024 * 1024,
    maxUploadBytes: 30 * 1024 * 1024,
    maxInputCharacters: 48000,
    maxOutputTokens: 3200,
    maxRowsPerExport: 100000,
    maxExportCharacters: 5000000,
    maxWatchlistItems: 500,
    maxTeamMembers: 10,
    importMethods: ["manual", "csv", "xlsx", "pdf", "image", "google_sheets", "broker_sync"],
    exportFormats: ["csv", "pdf", "xlsx", "json", "markdown", "text"],
    modules: ["overview", "portfolio", "ledger", "watchlists", "tax", "parser", "market-distribution", "market-intelligence", "companies", "predictions", "market-analysis", "quantitative-lab", "broker-desk", "financial-world", "agent", "integrations", "sources", "reconciliation", "activity", "audit-trail", "review", "settings", "billing"],
    aiQuality: "high",
    features: {
      csvExport: true,
      pdfExport: true,
      anomalyDetection: true,
      taxLossHarvesting: true,
      multiAccount: true,
      teamRoles: true,
      apiAccess: false,
      backgroundTasks: true,
      advancedIntegrations: true,
      specialistAgents: true,
    },
    highlights: [
      "Up to 100,000 ledger transactions / month",
      "1,500 AI credits / month",
      "1,000 statement uploads / 30 days",
      "Highest AI quality and variety",
      "Everything in Standard",
      "Advanced portfolio and risk intelligence",
      "Tax-loss harvesting",
      "Background agent tasks",
      "Advanced integrations",
      "Priority processing",
    ],
  },
  pro_plus: {
    id: "pro_plus",
    name: "Pro Plus",
    note: "Manage multiple portfolios with advanced reporting.",
    kelviqPlan: "pro-plus",
    monthlyPrice: 12.99,
    yearlyPrice: 99,
    trialDays: 0,
    popular: true,
    transactionsPerMonth: null,
    taxProfiles: null,
    brokerAccounts: null,
    monthlyAiCredits: 3000,
    uploadsPerMonth: 10000,
    maxAgentSteps: 20,
    maxFilesPerMessage: 20,
    maxFileSizeBytes: 15 * 1024 * 1024,
    maxUploadBytes: 30 * 1024 * 1024,
    maxInputCharacters: 80000,
    maxOutputTokens: 5000,
    maxRowsPerExport: null,
    maxExportCharacters: 20000000,
    maxWatchlistItems: null,
    maxTeamMembers: null,
    dataQuality: "advanced",
    importMethods: ["manual", "csv", "xlsx", "pdf", "image", "google_sheets", "broker_sync", "api"],
    exportFormats: ["csv", "pdf", "xlsx", "json", "markdown", "text"],
    modules: ["overview", "portfolio", "ledger", "watchlists", "tax", "parser", "market-distribution", "market-intelligence", "predictions", "market-analysis", "quantitative-lab", "financial-world", "agent", "integrations", "reconciliation", "activity", "audit-trail", "review", "settings", "billing", "companies", "broker-desk", "investor-intelligence", "operations", "insights", "investigations", "sources", "timeline"],
    aiQuality: "high",
    features: {
      csvExport: true, pdfExport: true, anomalyDetection: true, taxLossHarvesting: true,
      multiAccount: true, teamRoles: true, apiAccess: true, backgroundTasks: true,
      advancedIntegrations: true, specialistAgents: true,
    },
    highlights: ["Unlimited ledger records", "10,000 statement uploads / 30 days", "Multiple portfolios and broker accounts", "Advanced reporting", "Priority processing and specialist agents"],
  },
};

export const PLAN_ORDER: PlanId[] = ["free", "investor", "tax_pro", "pro_plus"];

export type FeatureKey = keyof PlanLimits["features"];

export function normalizePlanId(plan: string | null | undefined): PlanId {
  const id = (plan ?? "free").toLowerCase();
  if (id === "pro_plus" || id === "pro-plus" || id === "pro-plus-plan" || id === "enterprise" || id === "pro") return "pro_plus";
  if (id === "tax_pro" || id === "tax-pro" || id === "tax-pro-plan" || id === "taxpro") return "tax_pro";
  if (id === "investor" || id === "standard" || id === "standard-plan") return "investor";
  return "free";
}

export function planOf(plan: string | null | undefined): PlanLimits {
  return PLANS[normalizePlanId(plan)];
}

export function hasFeature(plan: string | null | undefined, feature: FeatureKey): boolean {
  return planOf(plan).features[feature];
}

export function withinLimit(
  plan: string | null | undefined,
  limit: "transactionsPerMonth" | "taxProfiles" | "brokerAccounts",
  current: number,
): boolean {
  const max = planOf(plan)[limit];
  return max === null || current < max;
}

export function limitLabel(
  plan: string | null | undefined,
  limit: "transactionsPerMonth" | "taxProfiles" | "brokerAccounts",
): string {
  const max = planOf(plan)[limit];
  return max === null ? "Unlimited" : String(max);
}

export function priceLabel(plan: PlanLimits, period: ChargePeriod): string {
  if (plan.monthlyPrice === 0) return "$0";
  const amount = period === "yearly" ? plan.yearlyPrice : plan.monthlyPrice;
  return `$${amount}`;
}

export function periodSuffix(plan: PlanLimits, period: ChargePeriod): string {
  if (plan.monthlyPrice === 0) return "";
  return period === "yearly" ? "/yr" : "/mo";
}

export function kelviqCheckoutUrl(opts: {
  plan: PlanId;
  period?: ChargePeriod | undefined;
  orgId?: string | null | undefined;
  checkoutBase?: string | undefined;
}): string {
  const base =
    opts.plan === "free"
      ? opts.checkoutBase || KELVIQ_CHECKOUT_URL
      : KELVIQ_PLAN_CHECKOUT_URLS[opts.plan]!;
  const url = new URL(base);
  if (opts.plan !== "free") {
    url.searchParams.set("charge_period", opts.period === "yearly" ? "YEARLY" : "MONTHLY");
    if (opts.plan === "investor") url.searchParams.set("trial_days", String(TRIAL_DAYS));
  }
  if (opts.orgId) url.searchParams.set("metadata[org_id]", opts.orgId);
  return url.toString();
}

/** Prefer cheaper cascade entries for Basic; keep full quality for Pro. */
export function pickCascadeForPlan<
  T extends { modelId: string },
>(cascade: T[], plan: string | null | undefined, fallback: T): T {
  const id = normalizePlanId(plan);
  if (id === "pro_plus" || cascade.length === 0) return fallback;
  const lowCost = (m: string) =>
    /mini|flash-lite|haiku|:free|8b|7b|small|lite/i.test(m);
  const premium = (m: string) =>
    /gpt-6|gpt-4o(?!-mini)|claude-3-5|claude-3-7|deepseek-r1|70b|pro/i.test(m);
  if (id === "free") {
    return cascade.find((c) => lowCost(c.modelId)) ?? fallback;
  }
  if (id === "investor") {
    return cascade.find((c) => !lowCost(c.modelId) && !/flash-lite|:free|8b|7b/i.test(c.modelId))
      ?? cascade.find((c) => /flash|mini/i.test(c.modelId))
      ?? fallback;
  }
  return cascade.find((c) => premium(c.modelId)) ?? fallback;
}
