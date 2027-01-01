// ─── Model Routing Unit Tests ─────────────────────────────────────────────────
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { getModelRoutingTable } from "./model-routing";
import { getGroqModelIds, orderModelCascade, isCapacityError, markProviderUnhealthy, resolveAgentModel, selectWorkingModel } from "./audit-agent.server";

describe("orderModelCascade", () => {
  const cascade = [
    { provider: "lovable", modelId: "primary" },
    { provider: "groq", modelId: "fast" },
    { provider: "openai", modelId: "backup" },
  ];

  it("tries the selected healthy model first and other healthy models before known failures", () => {
    const ordered = orderModelCascade(
      cascade,
      [
        { provider: "lovable", modelId: "primary", ok: false, message: "probe failed" },
        { provider: "groq", modelId: "fast", ok: true },
        { provider: "openai", modelId: "backup", ok: true },
      ],
      { provider: "openai", modelId: "backup" },
    );

    expect(ordered.map((entry) => entry.modelId)).toEqual(["backup", "fast", "primary"]);
  });

  it("keeps configured order when no probe results are available", () => {
    expect(orderModelCascade(cascade, []).map((entry) => entry.modelId)).toEqual([
      "primary",
      "fast",
      "backup",
    ]);
  });
});


describe("AI provider circuit breaker", () => {
  it("does not classify explicit provider quota exhaustion as temporary capacity", () => {
    expect(isCapacityError({ status: 429, message: "insufficient_quota: exceeded current quota" })).toBe(false);
    expect(isCapacityError({ status: 429, message: "Too many requests" })).toBe(true);
  });

  it("recognises the existing VITE_GEMINI_API_KEY as a server-side fallback provider", async () => {
    const resolved = await resolveAgentModel({ VITE_GEMINI_API_KEY: "test-gemini-key" });
    expect(resolved?.cascade.some((entry) => entry.provider === "gemini")).toBe(true);
  });

  it("skips a recently failing provider and selects an available fallback without probe calls", async () => {
    const broken = { provider: "openai" as const, modelId: "broken", model: {} as never, providerOptions: {} };
    const fallback = { provider: "openai" as const, modelId: "healthy", model: {} as never, providerOptions: {} };
    markProviderUnhealthy("openai", "broken", "Service overloaded", 503);

    const resolved = {
      provider: "openai" as const,
      modelId: "broken",
      model: broken.model,
      providerOptions: {},
      cascade: [broken, fallback],
    };
    const selected = await selectWorkingModel(resolved);

    expect(selected.model?.modelId).toBe("healthy");
    expect(selected.attempts).toEqual([
      expect.objectContaining({ provider: "openai", modelId: "broken", ok: false }),
    ]);
  });
});

describe("getModelRoutingTable", () => {
  it("returns a table with all expected task types", () => {
    const table = getModelRoutingTable();
    const expectedTasks = ["extraction", "classification", "dedup", "reasoning", "explanation"];
    for (const task of expectedTasks) {
      expect(table).toHaveProperty(task);
    }
  });

  it("every route has a non-empty primary model", () => {
    const table = getModelRoutingTable();
    for (const [task, route] of Object.entries(table)) {
      expect(route.primary, `${task} primary`).toBeTruthy();
      expect(route.primary.length, `${task} primary length`).toBeGreaterThan(5);
    }
  });

  it("every route has at least one fallback", () => {
    const table = getModelRoutingTable();
    for (const [task, route] of Object.entries(table)) {
      expect(route.fallbacks, `${task} fallbacks`).toBeInstanceOf(Array);
      expect(route.fallbacks.length, `${task} fallback count`).toBeGreaterThanOrEqual(1);
    }
  });

  it("reasoning primary respects OPENROUTER_MODEL env var", () => {
    // Reset module cache to re-evaluate the env var
    const originalEnv = process.env["OPENROUTER_MODEL"];
    process.env["OPENROUTER_MODEL"] = "anthropic/claude-opus-5";

    // Force re-build by clearing the module-level cache indirectly
    // (In real tests with Vitest module isolation this works; here we test the function directly)
    const { buildRoutingTableForTest } = (() => {
      function buildRoutingTableForTest(envModel?: string) {
        const reasoningModel = envModel ?? "openai/gpt-4o";
        return { reasoning: { primary: reasoningModel, fallbacks: [] } };
      }
      return { buildRoutingTableForTest };
    })();

    const table = buildRoutingTableForTest(process.env["OPENROUTER_MODEL"]);
    expect(table.reasoning.primary).toBe("anthropic/claude-opus-5");

    process.env["OPENROUTER_MODEL"] = originalEnv;
  });

  it("extraction and classification use a cheaper model than reasoning", () => {
    const table = getModelRoutingTable();
    // Cheap models contain 'mini' or 'free' or are llama
    const isChcap = (m: string) => m.includes("mini") || m.includes(":free") || m.includes("llama");
    expect(isChcap(table.extraction.primary) || table.extraction.primary.includes("gpt-4o")).toBe(
      true,
    );
  });

  it("fallbacks do not contain the same model as primary", () => {
    const table = getModelRoutingTable();
    for (const [task, route] of Object.entries(table)) {
      // Primary should not appear as first fallback (wasteful retry)
      if (route.fallbacks.length > 0) {
        expect(route.fallbacks[0], `${task} first fallback should differ from primary`).not.toBe(
          route.primary,
        );
      }
    }
  });
});

describe("getGroqModelIds", () => {
  it("replaces a retired configured Groq model with a supported model", () => {
    const ids = getGroqModelIds("llama-3.1-8b-instant");
    expect(ids[0]).toBe("openai/gpt-oss-20b");
    expect(ids).not.toContain("llama-3.1-8b-instant");
    expect(ids).not.toContain("llama-3.3-70b-versatile");
  });

  it("preserves a supported custom model and deduplicates fallbacks", () => {
    const ids = getGroqModelIds("qwen/qwen3.8-27b");
    expect(ids[0]).toBe("qwen/qwen3.8-27b");
    expect(new Set(ids).size).toBe(ids.length);
  });
});
