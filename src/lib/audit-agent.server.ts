// ─── AI provider resolution ─────────────────────────────────────────────────
// Server only. Builds an ordered cascade of every provider that has a usable
// key. The chat route tries the primary provider and safely fails over before
// exposing any response output.
//
// Provider order is cost/latency aware: configured OpenAI mini → Groq 8B →
// Gemini Flash-Lite → OpenRouter → larger Gemini → Lovable gateway.

import { createOpenAI } from "@ai-sdk/openai";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import type { LanguageModel } from "ai";
import { serverEnv, type EnvBag } from "./env.server";

export const AI_MODEL = "openai/gpt-6-astra";
const GATEWAY = "https://ai.gateway.lovable.dev/v1";

/** Required request options for Lovable's /v1/responses models. */
const LOVABLE_PROVIDER_OPTIONS = {
  openai: {
    forceReasoning: true,
    reasoningEffort: "low",
    reasoningSummary: "auto",
    store: false,
    include: ["reasoning.encrypted_content"],
  },
} as const;

/** Empty options for non-Lovable providers (they don't support reasoning_content). */
const DEFAULT_PROVIDER_OPTIONS = {} as const;

// Gemini 3 Flash supports controllable thinking. Keep ordinary chat responsive;
// the model still reasons as needed, but avoids spending time at high effort.
const GEMINI_FAST_PROVIDER_OPTIONS = {
  google: {
    thinkingConfig: {
      thinkingLevel: "low",
    },
  },
} as const;

export interface ResolvedModel {
  provider: "lovable" | "gemini" | "openai" | "openrouter" | "groq";
  modelId: string;
  model: LanguageModel;
  providerOptions: Record<string, unknown>;
  cascade: Array<{
    id: string;
    model: LanguageModel;
    provider: ResolvedModel["provider"];
    modelId: string;
    providerOptions: Record<string, unknown>;
  }>;
}

/** Groq retired these model IDs for free/developer use on 2026-08-16. */
const RETIRED_GROQ_MODEL_IDS = new Set([
  "llama-3.1-8b-instant",
  "llama-3.3-70b-versatile",
]);

/** Build a deduplicated Groq cascade without retired model IDs. */
export function getGroqModelIds(configuredModel?: string): string[] {
  const preferred = configuredModel && !RETIRED_GROQ_MODEL_IDS.has(configuredModel)
    ? configuredModel
    : "openai/gpt-oss-20b";
  return [...new Set([
    preferred,
    "openai/gpt-oss-20b",
    "openai/gpt-oss-120b",
    "qwen/qwen3.8-27b",
  ])];
}

/** Gemini 2.x is closed to new Google AI Studio users. Never send these IDs. */
const RETIRED_GEMINI_IDS = new Set([
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.5-pro",
  "gemini-2.0-flash",
  "gemini-2.0-flash-exp",
  "gemini-2.0-flash-001",
  "gemini-2.0-flash-lite-001",
  "gemini-1.5-flash",
  "gemini-1.5-pro",
  "gemini-1.0-pro",
]);

/** Hardcoded chat model — env cannot point us back at Gemini 2.5. */
const GEMINI_CHAT_MODEL = "gemini-3.8-flash";

function geminiModelId(env?: EnvBag): string {
  const configured = serverEnv("GEMINI_MODEL", env);
  if (configured && configured.startsWith("gemini-3") && !RETIRED_GEMINI_IDS.has(configured)) {
    return configured;
  }
  return GEMINI_CHAT_MODEL;
}

function isUnusableGemini(modelId: string, message?: string): boolean {
  if (RETIRED_GEMINI_IDS.has(modelId) || /gemini-2\.[05]|gemini-1\./i.test(modelId)) return true;
  if (message && /no longer available|not found|is not found/i.test(message)) return true;
  return false;
}

/**
 * Builds the provider cascade. Returns null only when no provider has a key —
 * callers turn that into a configuration error the operator can act on.
 */
export async function resolveAgentModel(env?: EnvBag): Promise<ResolvedModel | null> {
  const cascade: ResolvedModel["cascade"] = [];

  const geminiKey =
    serverEnv("GEMINI_API_KEY", env) ?? serverEnv("GOOGLE_GENERATIVE_AI_API_KEY", env);
  if (geminiKey) {
    const provider = createGoogleGenerativeAI({ apiKey: geminiKey });
    const seen = new Set<string>();
    // Keep a lighter Gemini fallback behind the primary model. It shares
    // the same project key but has a separate model quota/capacity profile.
    for (const modelId of [geminiModelId(env), "gemini-3.5-flash-lite", GEMINI_CHAT_MODEL]) {
      if (seen.has(modelId) || isUnusableGemini(modelId)) continue;
      seen.add(modelId);
      cascade.push({
        id: modelId,
        model: provider(modelId) as unknown as LanguageModel,
        provider: "gemini",
        modelId,
        providerOptions: GEMINI_FAST_PROVIDER_OPTIONS as unknown as Record<string, unknown>,
      });
    }
  }


  const lovableKey = serverEnv("LOVABLE_API_KEY", env);
  if (lovableKey) {
    const provider = createOpenAI({
      baseURL: GATEWAY,
      apiKey: lovableKey,
      headers: { "Lovable-API-Key": lovableKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
    });
    const modelId = serverEnv("LOVABLE_AI_MODEL", env) ?? AI_MODEL;
    cascade.push({
      id: modelId,
      model: provider.responses(modelId) as unknown as LanguageModel,
      provider: "lovable",
      modelId,
      providerOptions: LOVABLE_PROVIDER_OPTIONS as unknown as Record<string, unknown>,
    });
  }


  const openAIKey = serverEnv("OPENAI_API_KEY", env);
  if (openAIKey) {
    const modelId = serverEnv("OPENAI_MODEL", env) ?? "gpt-4o-mini";
    const provider = createOpenAI({ apiKey: openAIKey });
    cascade.push({
      id: modelId,
      model: provider.chat(modelId) as unknown as LanguageModel,
      provider: "openai",
      modelId,
      providerOptions: DEFAULT_PROVIDER_OPTIONS as unknown as Record<string, unknown>,
    });
  }


  const openRouterKey = serverEnv("OPENROUTER_API_KEY", env);
  if (openRouterKey) {
    const modelId = serverEnv("OPENROUTER_MODEL", env) ?? "openai/gpt-4o-mini";
    const provider = createOpenAICompatible({
      name: "openrouter",
      baseURL: "https://openrouter.ai/api/v1",
      apiKey: openRouterKey,
      headers: {
        "HTTP-Referer": serverEnv("VITE_APP_URL", env) ?? "https://psxl.live",
        "X-Title": "PSXL",
      },
    });
    cascade.push({
      id: modelId,
      model: provider.chatModel(modelId) as unknown as LanguageModel,
      provider: "openrouter",
      modelId,
      providerOptions: DEFAULT_PROVIDER_OPTIONS as unknown as Record<string, unknown>,
    });
  }

  // Groq last: llama-3.3-70b often returns "high demand" even after a healthy probe.
  const groqKey = serverEnv("GROQ_API_KEY", env);
  if (groqKey) {
    // GPT-OSS on Groq returns a reasoning payload by default. During a
    // multi-step tool cycle the AI SDK can carry that payload into the next
    // assistant history message, where Groq rejects reasoning_content (HTTP 400).
    // Disable reasoning in the actual outbound body for every model step/probe.
    const groqFetch: typeof fetch = async (input, init) => {
      const body = init?.body;
      if (typeof body === "string") {
        try {
          const payload = JSON.parse(body) as Record<string, unknown>;
          if (
            typeof payload["model"] === "string" &&
            payload["model"].startsWith("openai/gpt-oss-")
          ) {
            payload["include_reasoning"] = false;
            delete payload["reasoning_format"];
          }
          return fetch(input, { ...init, body: JSON.stringify(payload) });
        } catch {
          // Preserve non-JSON request bodies.
        }
      }
      return fetch(input, init);
    };
    const provider = createOpenAICompatible({
      name: "groq",
      baseURL: "https://api.groq.com/openai/v1",
      apiKey: groqKey,
      fetch: groqFetch,
    });
    const groqModels = getGroqModelIds(serverEnv("GROQ_MODEL", env));
    const seen = new Set<string>();
    for (const modelId of groqModels) {
      if (seen.has(modelId)) continue;
      seen.add(modelId);
      cascade.push({
        id: modelId,
        model: provider.chatModel(modelId) as unknown as LanguageModel,
        provider: "groq",
        modelId,
        providerOptions: DEFAULT_PROVIDER_OPTIONS as unknown as Record<string, unknown>,
      });
    }
  }

  if (cascade.length === 0) return null;

  // Prefer low-latency, lower-cost routes when their credentials are configured.
  // OpenAI is used only when OPENAI_API_KEY exists; no key is created or assumed.
  const providerRank = (entry: (typeof cascade)[number]) => {
    if (entry.provider === "openai") return 0;
    if (entry.provider === "groq" && /gpt-oss-20b/i.test(entry.modelId)) return 1;
    if (entry.provider === "gemini" && /flash-lite/i.test(entry.modelId)) return 2;
    if (entry.provider === "openrouter") return 3;
    if (entry.provider === "groq" && /gpt-oss-120b|qwen\/qwen3\.8-27b/i.test(entry.modelId)) return 4;
    if (entry.provider === "groq") return 5;
    if (entry.provider === "gemini") return 5;
    return 6;
  };
  cascade.sort((left, right) => providerRank(left) - providerRank(right));

  const first = cascade[0]!;
  return {
    provider: first.provider,
    modelId: first.modelId,
    model: first.model,
    providerOptions: first.providerOptions,
    cascade,
  };
}

// ── Reachability probing ────────────────────────────────────────────────────

export interface ProviderAttempt {
  provider: string;
  modelId: string;
  ok: boolean;
  status?: number;
  message?: string;
}

/**
 * Build a stream order from probe results. The selected model goes first,
 * followed by other healthy models in configured priority order; models that
 * already failed their probe are kept only as last-resort fallbacks.
 */
export function orderModelCascade<T extends Pick<ProviderAttempt, "provider" | "modelId">>(
  cascade: T[],
  attempts: ProviderAttempt[],
  preferred?: Pick<ProviderAttempt, "provider" | "modelId">,
): T[] {
  const isSame = (
    entry: Pick<ProviderAttempt, "provider" | "modelId">,
    other: Pick<ProviderAttempt, "provider" | "modelId">,
  ) => entry.provider === other.provider && entry.modelId === other.modelId;
  const isHealthy = (entry: T) => attempts.some((attempt) => attempt.ok && isSame(attempt, entry));
  const preferredEntry = preferred
    ? cascade.find((entry) =>
        isSame(entry, preferred) &&
        !attempts.some((attempt) => !attempt.ok && isSame(attempt, entry)),
      )
    : undefined;
  const isPreferred = (entry: T) => preferredEntry !== undefined && isSame(entry, preferredEntry);

  return [
    ...(preferredEntry ? [preferredEntry] : []),
    ...cascade.filter((entry) => isHealthy(entry) && !isPreferred(entry)),
    ...cascade.filter((entry) => !isHealthy(entry) && !isPreferred(entry)),
  ];
}

interface ProbeResult {
  ok: boolean;
  until: number;
  status?: number;
  message?: string;
}

/** Per-isolate memory so a dead provider is not re-probed on every message. */
const probeCache = new Map<string, ProbeResult>();
const HEALTHY_TTL_MS = 15 * 60_000; // 15 min — don't re-probe a working provider too often
const UNHEALTHY_TTL_MS = 60_000; // 1 min — retry a failing provider more quickly
const CAPACITY_TTL_MS = 5 * 60_000; // 5 min — skip models that are overloaded

export function isCapacityError(error: unknown): boolean {
  const status =
    (error as { statusCode?: number }).statusCode ?? (error as { status?: number }).status;
  const message = [
    (error as Error).message,
    (error as { responseBody?: string }).responseBody,
    (error as { cause?: { message?: string; responseBody?: string } }).cause?.message,
    (error as { cause?: { responseBody?: string } }).cause?.responseBody,
  ]
    .filter(Boolean)
    .join(" ");
  // Provider quota/billing exhaustion is not a short-lived capacity event.
  // Do not mislabel a daily/monthly quota as a 60-second rate limit.
  if (/quota[_ ]exceeded|daily limit|per.day.{0,40}quota|quota.{0,40}per.day|billing.{0,40}(disabled|not enabled|inactive)|limit:\s*0|free tier.{0,40}(quota|limit)/i.test(message)) {
    return false;
  }
  if (status === 429 || status === 503) return true;
  return /high demand|overloaded|capacity|rate.?limit|try again later|resource exhausted|temporarily unavailable|unavailable for|Failed after \d+ attempts/i.test(
    message,
  );
}

export function markProviderUnhealthy(
  provider: string,
  modelId: string,
  message: string,
  status?: number,
): void {
  const ttl = isCapacityError({ message, status }) ? CAPACITY_TTL_MS : UNHEALTHY_TTL_MS;
  probeCache.set(`${provider}:${modelId}`, {
    ok: false,
    until: Date.now() + ttl,
    message,
    ...(status === undefined ? {} : { status }),
  });
}

function describeProbeError(error: unknown): { status?: number; message: string } {
  const status =
    (error as { statusCode?: number }).statusCode ??
    (error as { status?: number }).status ??
    (error as { cause?: { status?: number } }).cause?.status;

  const raw =
    (error as { responseBody?: string }).responseBody ??
    (error as { cause?: { message?: string } }).cause?.message ??
    (error as Error).message ??
    "Unknown provider error";

  let message = String(raw);
  try {
    const parsed = JSON.parse(message) as {
      error?: { message?: string } | string;
      message?: string;
    };
    const nested = typeof parsed.error === "string" ? parsed.error : parsed.error?.message;
    message = nested ?? parsed.message ?? message;
  } catch {
    // plain text body — keep it
  }
  return status === undefined
    ? { message: message.slice(0, 300) }
    : { status, message: message.slice(0, 300) };
}

async function probe(entry: ResolvedModel["cascade"][number]): Promise<ProbeResult> {
  const cacheKey = `${entry.provider}:${entry.modelId}`;
  const cached = probeCache.get(cacheKey);
  if (cached && cached.until > Date.now()) return cached;

  try {
    await generateText({
      model: entry.model,
      prompt: "Reply with OK.",
      maxOutputTokens: 4,
      maxRetries: 0,
      abortSignal: AbortSignal.timeout(8_000),
      providerOptions: entry.providerOptions as never,
    });
    const result: ProbeResult = { ok: true, until: Date.now() + HEALTHY_TTL_MS };
    probeCache.set(cacheKey, result);
    return result;
  } catch (error) {
    const described = describeProbeError(error);
    const ttl = isCapacityError(error) ? CAPACITY_TTL_MS : UNHEALTHY_TTL_MS;
    const result: ProbeResult = {
      ok: false,
      until: Date.now() + ttl,
      ...(described.status === undefined ? {} : { status: described.status }),
      message: described.message,
    };
    probeCache.set(cacheKey, result);
    return result;
  }
}

export interface WorkingModel extends ResolvedModel {
  attempts: ProviderAttempt[];
}

/**
 * Select a configured provider without making extra billable "health check"
 * requests. Earlier implementations sent a separate generateText probe to
 * every model on cold serverless instances; those probes consumed quota and
 * could rate-limit the real user request before it even began.
 *
 * Providers are tested by the actual user request. A failure before the first
 * useful stream chunk is circuit-broken briefly and the same request moves to
 * the next configured provider. No user prompt or tool action is replayed
 * after useful output has started.
 */
export async function selectWorkingModel(resolved: ResolvedModel | null): Promise<{
  model: WorkingModel | null;
  attempts: ProviderAttempt[];
}> {
  if (!resolved || resolved.cascade.length === 0) {
    return { model: null, attempts: [] };
  }

  const now = Date.now();
  const attempts: ProviderAttempt[] = [];
  const available = resolved.cascade.filter((entry) => {
    const cached = probeCache.get(`${entry.provider}:${entry.modelId}`);
    if (!cached || cached.until <= now) {
      if (cached) probeCache.delete(`${entry.provider}:${entry.modelId}`);
      return true;
    }
    if (!cached.ok) {
      attempts.push({
        provider: entry.provider,
        modelId: entry.modelId,
        ok: false,
        ...(cached.status === undefined ? {} : { status: cached.status }),
        ...(cached.message === undefined ? {} : { message: cached.message }),
      });
      return false;
    }
    return true;
  });

  // If every route is temporarily circuit-broken, let the earliest-expiring
  // route have one real request rather than returning a false permanent outage.
  const first = available[0] ?? resolved.cascade[0]!;
  return {
    model: {
      provider: first.provider,
      modelId: first.modelId,
      model: first.model,
      providerOptions: first.providerOptions,
      cascade: resolved.cascade,
      attempts,
    },
    attempts,
  };
}

/** One-line operator-facing reason for a failed probe run. */
export function describeAttempts(attempts: ProviderAttempt[]): string {
  if (attempts.length === 0) {
    return "No AI provider key is configured. Add GEMINI_API_KEY (or OPENAI_API_KEY, OPENROUTER_API_KEY, GROQ_API_KEY) to your environment and redeploy.";
  }
  return attempts
    .map(
      (a) =>
        `${a.provider}/${a.modelId}: ${a.status ? `HTTP ${a.status} — ` : ""}${a.message ?? "failed"}`,
    )
    .join(" • ");
}

/** Friendly message for gateway failures (credits, rate limit, etc). */
export function describeAiError(e: unknown): { status: number; message: string } {
  const status =
    (e as { statusCode?: number })?.statusCode ?? (e as { status?: number })?.status ?? 500;
  if (status === 402)
    return {
      status,
      message: "AI credits are used up. Add credits in your workspace settings to continue.",
    };
  if (status === 429)
    return {
      status,
      message: "An upstream AI provider is temporarily rate-limited. PSXL is online; please try again in a moment.",
    };
  if (status === 403) return { status, message: "AI access is blocked for this workspace." };
  return { status, message: "Wab AI is temporarily unavailable. Your data was not changed." };
}

export function isProviderError(e: unknown): boolean {
  const s =
    (e as { statusCode?: number; status?: number })?.statusCode ??
    (e as { status?: number })?.status;
  return isCapacityError(e) || s === 429 || (typeof s === "number" && s >= 500);
}
export const isQuotaError = isProviderError;
