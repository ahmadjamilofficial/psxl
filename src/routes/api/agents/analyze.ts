import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { supabaseServerConfig } from "@/lib/env.server";
import { resolveAgentModel, selectWorkingModel } from "@/lib/audit-agent.server";
import { generateText } from "ai";
import { normalizePlanId, planOf } from "@/lib/plans";

type AgentContext = {
  currency?: string;
  investigationPrompt?: string;
  jurisdiction?: string;
  taxYear?: number;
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
        if (!body || !Array.isArray(body.transactions) || !Array.isArray(body.flags) ||
            (body.investigationPrompt !== undefined && (typeof body.investigationPrompt !== "string" || body.investigationPrompt.length > 4000))) {
          return json({ error: "A valid portfolio context is required." }, 400);
        }
        if (body.transactions.length > 2500 || body.flags.length > 500 ||
            JSON.stringify(body).length > 180_000) {
          return json({ error: "This analysis batch is too large. Narrow the date range and retry." }, 413);
        }

        const { data: profile } = await authClient.from("profiles").select("org_id").eq("user_id", data.user.id).maybeSingle();
        if (!profile?.org_id) return json({ error: "Workspace not found." }, 404);
        const { data: subscription } = await authClient.from("subscriptions")
          .select("plan,status,trial_end_at,current_period_end,cancel_at_period_end")
          .eq("org_id", profile.org_id).maybeSingle();
        const status = String(subscription?.status ?? "inactive").toLowerCase();
        const trialValid = status !== "trialing" || (!!subscription?.trial_end_at && new Date(subscription.trial_end_at).getTime() > Date.now());
        const periodValid = !subscription?.current_period_end || new Date(subscription.current_period_end).getTime() > Date.now();
        const active = ["active", "trialing"].includes(status) && !subscription?.cancel_at_period_end && trialValid && periodValid;
        const plan = active ? normalizePlanId(subscription?.plan) : "free";
        const limits = planOf(plan);
        if (!limits.features.specialistAgents) {
          return json({ code: "plan_feature_locked", plan, error: "The specialist agent team is available on Tax Pro and Pro Plus." }, 403);
        }
        const contextCharacters = JSON.stringify(body).length;
        if (contextCharacters > limits.maxInputCharacters) {
          return json({ code: "plan_input_limit", plan, max_characters: limits.maxInputCharacters, error: "Your " + limits.name + " plan has a " + limits.maxInputCharacters.toLocaleString() + " character context limit per analysis." }, 413);
        }

        const usageSince = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
        const pendingSince = new Date(Date.now() - 15 * 60 * 1000).toISOString();
        const { data: usageRows, error: usageReadError } = await authClient.from("ai_usage")
          .select("credits_used,created_at").eq("user_id", data.user.id).eq("plan", plan)
          .or(`status.eq.ok,and(status.eq.pending,created_at.gte.${pendingSince})`).gte("created_at", usageSince);
        if (usageReadError) return json({ code: "quota_check_unavailable", error: "Could not verify your AI allowance." }, 503);
        const creditsUsed = (usageRows ?? []).reduce((sum, row) => sum + Number(row.credits_used ?? 0), 0);
        const analysisCredits = 4;
        if (creditsUsed + analysisCredits > limits.monthlyAiCredits) {
          return json({ code: "quota_exceeded", plan, monthly_limit: limits.monthlyAiCredits, credits_used: creditsUsed, error: "This specialist analysis requires 4 AI credits. Upgrade or wait for your rolling 30-day allowance to renew." }, 429);
        }
        const usageId = crypto.randomUUID();
        const { error: usageWriteError } = await authClient.from("ai_usage").insert({
          id: usageId, user_id: data.user.id, org_id: profile.org_id, plan,
          model: "specialist-analysis", inference_requests: 4, credits_used: analysisCredits, status: "pending",
        } as never);
        if (usageWriteError) return json({ code: "quota_accounting_unavailable", error: "AI usage could not be recorded, so this analysis was not started." }, 503);

        try {
          const resolved = await resolveAgentModel();
          const { model, attempts } = await selectWorkingModel(resolved);
          if (!model) {
            await authClient.from("ai_usage").update({ status: "failed", credits_used: 0 }).eq("id", usageId);
            return json({
              error: "No configured AI provider is responding. Check your provider settings and retry.",
              providers: attempts.map(({ provider, modelId, status }) => ({ provider, modelId, status })),
            }, 503);
          }

          const transactions = body.transactions.slice(0, 2500);
          const flags = body.flags.slice(0, 500);
          const context = JSON.stringify({
            currency: body.currency ?? "account currency",
            transactionCount: transactions.length,
            transactions,
            reconciliationFlagCount: flags.length,
            reconciliationFlags: flags,
            investigationScope: body.investigationPrompt ?? "Perform a comprehensive workspace investigation.",
            jurisdiction: body.jurisdiction ?? "unspecified",
            taxYear: body.taxYear ?? null,
          });
          const specialists = [
            {
              name: "Financial analyst",
              system: "You are PSXL's financial analyst. Analyse transaction mix, BUY/SELL activity, portfolio exposure signals that can be proven from this ledger, and record completeness. Quantify claims and cite ticker/date/reference. Do not infer live market prices or recommend trades.",
            },
            {
              name: "Reconciliation specialist",
              system: "You are PSXL's reconciliation specialist. Review supplied flags and ledger rows for duplicates, unmatched records, missing references, review-required trades, and numeric mismatches. Prioritise by severity and quantify exact differences where possible. Never invent broker-side records that were not supplied.",
            },
            {
              name: "Compliance reviewer",
              system: "You are PSXL's financial controls and compliance reviewer. Inspect fees, withholding tax fields, missing evidence, unusual values, and auditability. Separate confirmed anomalies from items that merely need human review. Do not give jurisdiction-specific legal or tax conclusions without supporting inputs.",
            },
          ] as const;
          const findings = await Promise.all(specialists.map(async (agent) => {
            const result = await generateText({
              model: model.model,
              providerOptions: model.providerOptions as never,
              maxOutputTokens: Math.min(520, limits.maxOutputTokens),
              maxRetries: 1,
              abortSignal: AbortSignal.timeout(45_000),
              system: agent.system + " Investigation scope: " + (body.investigationPrompt ?? "Perform a comprehensive workspace investigation.") + " Jurisdiction: " + (body.jurisdiction ?? "unspecified") + "; tax year: " + (body.taxYear ?? "unspecified") + ". Analyse only the supplied snapshot. Do not claim external access or take actions. Return concise evidence-led Markdown with a short heading, bullets where useful, bold labels for key findings, and a final limitations note.",
              prompt: context,
            });
            return { specialist: agent.name, findings: result.text };
          }));
          const verified = await generateText({
            model: model.model,
            providerOptions: model.providerOptions as never,
            maxOutputTokens: Math.min(1400, limits.maxOutputTokens),
            maxRetries: 1,
            abortSignal: AbortSignal.timeout(45_000),
            system: [
              "You are PSXL's independent quality-control lead. Review specialist reports for contradictions, arithmetic errors, unsupported claims, and overstatement.",
              "User investigation scope: " + (body.investigationPrompt ?? "Perform a comprehensive workspace investigation.") + " Jurisdiction: " + (body.jurisdiction ?? "unspecified") + "; tax year: " + (body.taxYear ?? "unspecified") + ". Follow this scope while producing a polished Markdown operator report using these exact sections: ## Executive pulse, ## Priority findings, ## Data quality, ## Recommended next steps, ## Coverage and limitations.",
              "Analyse only the supplied ledger snapshot and specialist reports. Quantify counts and cite ticker/reference/date where supplied. Clearly label uncertainty. Return valid GitHub-flavoured Markdown only, with concise paragraphs, bullet lists for findings and actions, bold labels for severity and key metrics, and tables only when comparing multiple records. Keep spacing consistent and avoid walls of text.",
              "Never recommend a specific buy/sell trade. Never execute or imply execution of trades, transfers, edits, or other financial actions.",
            ].join("\n"),
            prompt: JSON.stringify({ sourceContext: context, specialistReports: findings }),
          });
          await authClient.from("ai_usage").update({ status: "ok", credits_used: analysisCredits, model: model.modelId }).eq("id", usageId).eq("user_id", data.user.id);
          return json({
            report: verified.text,
            specialistReports: findings,
            model: model.modelId,
            agents: [...specialists.map((agent) => agent.name), "Independent quality control"],
            completedAt: new Date().toISOString(),
            context: { transactions: transactions.length, flags: flags.length },
          });
        } catch (cause) {
          await authClient.from("ai_usage").update({ status: "failed", credits_used: 0 }).eq("id", usageId).eq("user_id", data.user.id);
          console.error("[PSXL agents] analysis failed", cause);
          return json({ error: "The agent team could not complete this analysis. Your records were not changed." }, 503);
        }
      },
    },
  },
});
