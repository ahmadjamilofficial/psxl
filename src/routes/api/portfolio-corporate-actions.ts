import { createFileRoute } from "@tanstack/react-router";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabaseServerConfig } from "@/lib/env.server";
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
async function principal(request: Request) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  const config = supabaseServerConfig();
  if (!token || !config) return null;
  const client = createClient(config.url, config.key, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user) return null;
  const { data: profile } = await client.from("profiles").select("org_id,role").eq("user_id", user.id).maybeSingle();
  if (!profile?.org_id) return null;
  return { orgId: profile.org_id, role: String(profile.role ?? "viewer"), db: client as unknown as SupabaseClient };
}
const kinds = new Set(["split","reverse_split","cash_dividend","stock_dividend","rights_issue","merger","symbol_change","delisting"]);
export const Route = createFileRoute("/api/portfolio-corporate-actions")({
  server: { handlers: {
    GET: async ({ request }) => {
      const p = await principal(request);
      if (!p) return json({ error: "Unauthorized" }, 401);
      const url = new URL(request.url);
      const ticker = (url.searchParams.get("ticker") ?? "").toUpperCase();
      const exchange = (url.searchParams.get("exchange") ?? "").toUpperCase();
      let query = p.db.from("portfolio_corporate_actions").select("id,ticker,exchange,action_type,ex_date,record_date,payment_date,split_ratio,cash_per_share,currency,source,verification_status,notes").eq("org_id", p.orgId).order("ex_date", { ascending: false }).limit(500);
      if (ticker) query = query.eq("ticker", ticker);
      if (exchange) query = query.eq("exchange", exchange);
      const { data, error } = await query;
      if (error) return json({ error: error.message }, 500);
      return json({ actions: data ?? [] });
    },
    POST: async ({ request }) => {
      const p = await principal(request);
      if (!p) return json({ error: "Unauthorized" }, 401);
      if (!["owner","admin"].includes(p.role)) return json({ error: "Only organisation owners and admins can add corporate actions." }, 403);
      let body: Record<string, unknown>;
      try { body = await request.json(); } catch { return json({ error: "Invalid JSON body." }, 400); }
      const ticker = String(body.ticker ?? "").trim().toUpperCase();
      const exchange = String(body.exchange ?? "").trim().toUpperCase();
      const actionType = String(body.action_type ?? "");
      const exDate = String(body.ex_date ?? "");
      const currency = String(body.currency ?? "").toUpperCase();
      const splitRatio = body.split_ratio == null ? null : Number(body.split_ratio);
      const cashPerShare = body.cash_per_share == null ? null : Number(body.cash_per_share);
      if (!/^[A-Z0-9.^&_-]{1,20}$/.test(ticker) || !/^[A-Z0-9 _.-]{2,40}$/.test(exchange) || !kinds.has(actionType) || !/^\d{4}-\d{2}-\d{2}$/.test(exDate)) return json({ error: "Ticker, exchange, action type and ex-date are required and must be valid." }, 400);
      if (["split","reverse_split"].includes(actionType) && (!Number.isFinite(splitRatio) || splitRatio! <= 0)) return json({ error: "A positive split ratio is required for split events." }, 400);
      if (actionType === "cash_dividend" && (!Number.isFinite(cashPerShare) || cashPerShare! < 0 || !/^[A-Z]{3}$/.test(currency))) return json({ error: "Cash dividends require a non-negative per-share amount and ISO currency." }, 400);
      if (splitRatio != null && (!Number.isFinite(splitRatio) || splitRatio <= 0)) return json({ error: "Split ratio must be positive." }, 400);
      if (cashPerShare != null && (!Number.isFinite(cashPerShare) || cashPerShare < 0)) return json({ error: "Cash per share must be non-negative." }, 400);
      const row = {
        org_id: p.orgId, ticker, exchange, action_type: actionType, ex_date: exDate,
        record_date: typeof body.record_date === "string" ? body.record_date : null,
        payment_date: typeof body.payment_date === "string" ? body.payment_date : null,
        split_ratio: splitRatio, cash_per_share: cashPerShare, currency: currency || null,
        source: "manual_admin_entry", source_event_id: null, verification_status: "pending",
        notes: typeof body.notes === "string" ? body.notes.slice(0, 1000) : null,
      };
      const { data, error } = await p.db.from("portfolio_corporate_actions").upsert(row, { onConflict: "org_id,exchange,ticker,action_type,ex_date,source" }).select("*").single();
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true, action: data, warning: "Manually entered corporate actions remain pending and are not applied to holdings or tax lots until independently verified." }, 201);
    },
  } },
});
