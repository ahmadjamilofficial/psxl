import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { normalizePlanId, planOf } from "@/lib/plans";
import { supabaseServerConfig } from "@/lib/env.server";

// Fetches a Google Sheet shared as "Anyone with the link" and returns it as CSV.
const Body = z.object({
  url: z.string().url().max(500),
  gid: z.string().regex(/^\d+$/).optional(),
});

export const Route = createFileRoute("/api/sheets-import")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authorization = request.headers.get("authorization") ?? "";
        if (!authorization.startsWith("Bearer ")) {
          return Response.json({ error: "Sign in to use Google Sheets import." }, { status: 401 });
        }
        const config = supabaseServerConfig();
        if (!config) return Response.json({ error: "Import service is unavailable." }, { status: 503 });
        const db = createClient<Database>(config.url, config.key, {
          global: { headers: { Authorization: authorization } },
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const { data: authData, error: authError } = await db.auth.getUser();
        if (authError || !authData.user) return Response.json({ error: "Unauthorized." }, { status: 401 });
        const { data: profile } = await db.from("profiles").select("org_id").eq("user_id", authData.user.id).maybeSingle();
        if (!profile?.org_id) return Response.json({ error: "Workspace not found." }, { status: 404 });
        const { data: sub } = await db.from("subscriptions")
          .select("plan,status,trial_end_at,current_period_end,cancel_at_period_end")
          .eq("org_id", profile.org_id).maybeSingle();
        const status = String(sub?.status ?? "inactive").toLowerCase();
        const trialValid = status === "trialing" && Boolean(sub?.trial_end_at) && new Date(sub!.trial_end_at!).getTime() > Date.now();
        const periodEnd = sub?.current_period_end ? new Date(sub.current_period_end).getTime() : Number.NaN;
        const activePaid = status === "active" && Number.isFinite(periodEnd) && periodEnd > Date.now();
        // Cancellation at period end stops renewal, not access already paid for.
        const plan = activePaid || trialValid ? normalizePlanId(sub?.plan) : "free";
        if (!planOf(plan).importMethods.includes("google_sheets")) {
          return Response.json({
            code: "plan_feature_locked",
            error: "Google Sheets import is available on Investor and higher plans.",
            plan,
          }, { status: 403 });
        }

        const parsed = Body.safeParse(await request.json().catch(() => null));
        if (!parsed.success)
          return Response.json({ error: "Paste a valid Google Sheets link." }, { status: 400 });
        const m = parsed.data.url.match(/docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
        if (!m)
          return Response.json({ error: "That isn't a Google Sheets link." }, { status: 400 });
        const gid = parsed.data.gid ?? parsed.data.url.match(/[#&?]gid=(\d+)/)?.[1] ?? "0";
        const res = await fetch(
          `https://docs.google.com/spreadsheets/d/${m[1]}/export?format=csv&gid=${gid}`,
          { redirect: "follow" },
        );
        const type = res.headers.get("content-type") ?? "";
        if (!res.ok || !type.includes("csv")) {
          return Response.json(
            {
              error:
                "Couldn't open this sheet. In Google Sheets choose Share → 'Anyone with the link' and try again.",
            },
            { status: 400 },
          );
        }
        const csv = await res.text();
        if (csv.length > 5_000_000)
          return Response.json({ error: "Sheet is too large (5 MB max)." }, { status: 400 });
        return Response.json({ csv });
      },
    },
  },
});
