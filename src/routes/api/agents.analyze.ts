import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { supabaseServerConfig } from "@/lib/env.server";
import { resolveAgentModel, selectWorkingModel } from "@/lib/audit-agent.server";
import { generateText } from "ai";

type AgentContext = {
  currency?: string;
  transactions?: Array<{
    ticker?: string; action?: string; quantity?: number; price?: number;
    fees?: number; wht?: number; trade_date?: string; ref_id?: string;
    broker?: string; exchange?: string; status?: string;
  }>;
  flags?: Array<{
    description?: string; severity?: string; expected?: number; actual?: number;
    flag_type?: string; ticker?: string;
  }>;
};

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export const Route = createFileRoute("/api/agents/analyze")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authorization = request.headers.get("authorization") ?? "";
        if (!authorization.startsWith("Bearer ")) return json({ error: "Sign in to run PSXL agents." }, 401);

        const config = supabaseServerConfig();
        if (!config) return json({ error: "Authentication service is not configured." }, 503);
        const authClient = createClient<Database>(config.url, config.key, {
          global: { headers: { Authorization: authorization } },
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const { data, error } = await authClient.auth.getUser();
        if (error || !data.user) return json({ error: "Your session expired. Sign in again." }, 401);

        const body = await request.json().catch(() => null) as AgentContext | null;
        if (!body || !Array.isArray(body.transactions) || !Array.isArray(body.flags)) {
          return json({ error: "A valid portfolio context is required." }, 400);
        }
        if (body.transactions.length > 2500 || body.flags.length > 500 ||
            JSON.stringify(body).length > 180_000) {
          return json({ error: "This analysis batch is too large. Narrow the date range and retry." }, 413);
        }

        try {
          const resolved = await resolveAgentModel();
          const { model, attempts } = await selectWorkingModel(resolved);
          if (!model) return json({
            error: "No configured AI provider is responding. Check your provider settings and retry.",
            providers: attempts.map(({ provider, modelId, status }) => ({ provider, modelId, status })),
          }, 503);

          const transactions = body.transactions.slice(0, 2500);
          const flags = body.flags.slice(0, 500);
          const result = await generateText({
            model: model.model,
            providerOptions: model.providerOptions as never,
            maxOutputTokens: 1200,
            maxRetries: 1,
            abortSignal: AbortSignal.timeout(45_000),
            system: [
              "You are PSXL's multi-specialist financial operations team.",
              "Analyse only the supplied user-owned ledger snapshot. Do not claim you accessed other data or performed external actions.",
              "Use evidence-based, concise findings. Distinguish confirmed data issues from possible risks.",
              "Do not recommend a specific buy/sell trade. Never execute trades, transfers, edits, or other financial actions.",
              "Prioritise reconciliation breaks, duplicates, missing references, review-required trades, fee/WHT anomalies, concentration signals if supported by the supplied ledger.",
              "Return a polished operator report with sections: Executive pulse, Priority findings, Data quality, Recommended next steps, Coverage and limitations.",
              "Quantify counts and cite ticker/reference/date where supplied. If the dataset is insufficient, say so.",
            ].join("\n"),
            prompt: JSON.stringify({
              currency: body.currency ?? "account currency",
              transactionCount: transactions.length,
              transactions,
              reconciliationFlagCount: flags.length,
              reconciliationFlags: flags,
            }),
          });
          return json({
            report: result.text,
            model: model.modelId,
            agents: ["Financial analyst", "Reconciliation specialist", "Compliance reviewer", "Quality control"],
            completedAt: new Date().toISOString(),
            context: { transactions: transactions.length, flags: flags.length },
          });
        } catch (cause) {
          console.error("[PSXL agents] analysis failed", cause);
          return json({ error: "The agent team could not complete this analysis. Your records were not changed." }, 503);
        }
      },
    },
  },
});
