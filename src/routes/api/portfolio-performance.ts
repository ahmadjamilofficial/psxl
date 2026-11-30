import { createFileRoute } from "@tanstack/react-router";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabaseServerConfig } from "@/lib/env.server";
import { calculateTimeWeightedReturn } from "@/lib/portfolio-performance";

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
async function principal(request: Request) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  const config = supabaseServerConfig();
  if (!token || !config) return null;
  const authClient = createClient(config.url, config.key, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: { user }, error } = await authClient.auth.getUser();
  if (error || !user) return null;
  const { data: profile } = await authClient.from("profiles").select("org_id,role").eq("user_id", user.id).maybeSingle();
  if (!profile?.org_id) return null;
  return { user, orgId: profile.org_id, role: profile.role ?? "viewer", db: authClient as unknown as SupabaseClient };
}
export const Route = createFileRoute("/api/portfolio-performance")({
  server: { handlers: {
    GET: async ({ request }) => {
      const p = await principal(request);
      if (!p) return json({ error: "Unauthorized" }, 401);
      const currency = new URL(request.url).searchParams.get("currency")?.toUpperCase() ?? "";
      if (!/^[A-Z]{3}$/.test(currency)) return json({ error: "A three-letter currency is required." }, 400);
      const { data, error } = await p.db.from("portfolio_valuation_snapshots")
        .select("snapshot_date,portfolio_value,external_flow,cash_value,holdings_value,valuation_complete,source")
        .eq("org_id", p.orgId).eq("currency", currency).eq("valuation_complete", true)
        .order("snapshot_date", { ascending: true }).limit(2000);
      if (error) return json({ error: error.message }, 500);
      const snapshots = (data ?? []).map(row => ({ date: row.snapshot_date, value: Number(row.portfolio_value), externalFlow: Number(row.external_flow ?? 0), cashValue: row.cash_value == null ? null : Number(row.cash_value), holdingsValue: row.holdings_value == null ? null : Number(row.holdings_value), source: row.source }));
      return json({ currency, snapshots, twrr: calculateTimeWeightedReturn(snapshots), observations: snapshots.length, methodology: "Geometrically linked daily returns after signed external cash flows. Only explicitly complete, same-currency valuations are included." });
    },
    POST: async ({ request }) => {
      const p = await principal(request);
      if (!p) return json({ error: "Unauthorized" }, 401);
      if (!["owner", "admin"].includes(String(p.role))) return json({ error: "Only organisation owners and admins can record valuation snapshots." }, 403);
      let body: { date?: string; currency?: string; value?: number; externalFlow?: number; cashValue?: number; holdingsValue?: number; confirmComplete?: boolean };
      try { body = await request.json(); } catch { return json({ error: "Invalid JSON body." }, 400); }
      const date = body.date ?? "";
      const currency = (body.currency ?? "").toUpperCase();
      const value = Number(body.value);
      const flow = Number(body.externalFlow ?? 0);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date + "T00:00:00Z")) || !/^[A-Z]{3}$/.test(currency) || !Number.isFinite(value) || value <= 0 || !Number.isFinite(flow) || body.confirmComplete !== true) {
        return json({ error: "Provide a valid date, ISO currency, positive total value, signed external flow, and explicitly confirm the valuation is complete." }, 400);
      }
      const cash = body.cashValue == null ? null : Number(body.cashValue);
      const holdings = body.holdingsValue == null ? null : Number(body.holdingsValue);
      if ((cash != null && (!Number.isFinite(cash) || cash < 0)) || (holdings != null && (!Number.isFinite(holdings) || holdings < 0))) return json({ error: "Cash and holdings values must be non-negative numbers." }, 400);
      if (cash != null && holdings != null && Math.abs(cash + holdings - value) > Math.max(0.01, value * 0.0001)) return json({ error: "Cash plus holdings must reconcile to total portfolio value." }, 400);
      const { data, error } = await p.db.from("portfolio_valuation_snapshots").upsert({
        org_id: p.orgId, snapshot_date: date, currency, portfolio_value: value,
        external_flow: flow, cash_value: cash, holdings_value: holdings,
        valuation_complete: true, source: "manual_owner_confirmed",
        metadata: { recorded_by: p.user.id, methodology: "owner-confirmed total valuation" },
      }, { onConflict: "org_id,snapshot_date,currency" }).select("snapshot_date,portfolio_value,currency").single();
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true, snapshot: data }, 201);
    },
  } },
});
