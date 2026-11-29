// ─── Agent Heartbeat Route ────────────────────────────────────────────────────
// Called on app load (from useAgentHeartbeat hook).
// Invokes schedule_heartbeat() which idempotently enqueues nightly / monthly
// jobs when the clock window matches — no pg_cron required.
// Then pokes the agent-runner Edge Function to process any pending jobs.

import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export const Route = createFileRoute("/api/agent/heartbeat")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        const auth = request.headers.get("authorization") ?? "";
        if (!auth.startsWith("Bearer ")) {
          return new Response("Unauthorized", { status: 401 });
        }

        const supabaseUrl =
          process.env["SUPABASE_URL"] ??
          (import.meta.env["VITE_SUPABASE_URL"] as string | undefined) ??
          "";
        const supabaseKey =
          process.env["SUPABASE_PUBLISHABLE_KEY"] ??
          (import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string | undefined) ??
          (import.meta.env["VITE_SUPABASE_ANON_KEY"] as string | undefined) ??
          "";

        const db = createClient<Database>(supabaseUrl, supabaseKey, {
          global: { headers: { Authorization: auth } },
          auth: { persistSession: false, autoRefreshToken: false },
        });

        // Verify session
        const {
          data: { user },
          error: authErr,
        } = await db.auth.getUser();
        if (authErr || !user) return new Response("Unauthorized", { status: 401 });

        // Call the schedule function (idempotent — safe to call frequently)
        const { data: scheduleResult, error: schedErr } = await db.rpc("schedule_heartbeat");
        if (schedErr) {
          console.error("[PSXL heartbeat] schedule_heartbeat failed:", schedErr.message);
          return new Response(JSON.stringify({ ok: false, error: `Could not enqueue scheduled agent work: ${schedErr.message}` }), {
            status: 503,
            headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
          });
        }

        // Invoke the worker synchronously so failures are visible to the caller.
        const serviceKey = process.env["SUPABASE_SERVICE_ROLE_KEY"] ?? "";
        if (!serviceKey) {
          return new Response(JSON.stringify({ ok: false, error: "SUPABASE_SERVICE_ROLE_KEY is not configured; queued jobs cannot be processed." }), {
            status: 503,
            headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
          });
        }
        const runnerUrl = new URL("/functions/v1/agent-runner", supabaseUrl).toString();
        const runnerResponse = await fetch(runnerUrl, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${serviceKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ trigger: "heartbeat" }),
          signal: AbortSignal.timeout(20_000),
        });
        const runnerBody = await runnerResponse.text();
        if (!runnerResponse.ok) {
          console.error("[PSXL heartbeat] agent-runner failed:", runnerResponse.status, runnerBody);
          return new Response(JSON.stringify({ ok: false, schedule: scheduleResult ?? null, runner_status: runnerResponse.status, runner_error: runnerBody.slice(0, 500) }), {
            status: 502,
            headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
          });
        }

        return new Response(JSON.stringify({ ok: true, schedule: scheduleResult ?? null, runner: runnerBody ? JSON.parse(runnerBody) : null }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      },
    } as never,
  },
});
