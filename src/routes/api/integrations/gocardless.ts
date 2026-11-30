import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { supabaseServerConfig } from "@/lib/env.server";
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
async function authenticate(request: Request) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  const config = supabaseServerConfig();
  if (!token || !config) return null;
  const client = createClient(config.url, config.key, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user) return null;
  const { data: profile } = await client.from("profiles").select("org_id,role").eq("user_id", user.id).maybeSingle();
  if (!profile?.org_id) return null;
  return { user, orgId: profile.org_id, role: String(profile.role ?? "viewer") };
}
export const Route = createFileRoute("/api/integrations/gocardless")({
  server: { handlers: {
    POST: async ({ request }) => {
      const principal = await authenticate(request);
      if (!principal) return json({ error: "Unauthorized" }, 401);
      if (!["owner","admin"].includes(principal.role)) return json({ error: "Only organisation owners and admins can create bank consent links." }, 403);
      let body: Record<string, unknown>;
      try { body = await request.json(); } catch { return json({ error: "Invalid JSON body." }, 400); }
      const secretId = typeof body.secret_id === "string" ? body.secret_id.trim() : "";
      const secretKey = typeof body.secret_key === "string" ? body.secret_key.trim() : "";
      const action = body.action;
      if (!secretId || !secretKey || secretId.length > 256 || secretKey.length > 512) return json({ error: "GoCardless Secret ID and Secret Key are required." }, 400);
      if (action !== "institutions" && action !== "create_requisition") return json({ error: "Unsupported action." }, 400);
      try {
        const tokenResponse = await fetch("https://bankaccountdata.gocardless.com/api/v2/token/new/", {
          method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ secret_id: secretId, secret_key: secretKey }), signal: AbortSignal.timeout(12000),
        });
        const tokenPayload = await tokenResponse.json() as { access?: string; detail?: string; summary?: string };
        if (!tokenResponse.ok || !tokenPayload.access) return json({ error: "GoCardless credential verification failed. " + (tokenPayload.detail ?? tokenPayload.summary ?? "") }, 400);
        const headers = { Authorization: `Bearer ${tokenPayload.access}`, Accept: "application/json", "Content-Type": "application/json" };
        if (action === "institutions") {
          const country = String(body.country ?? "GB").toUpperCase();
          if (!/^[A-Z]{2}$/.test(country)) return json({ error: "Country must be a two-letter ISO country code." }, 400);
          const response = await fetch(`https://bankaccountdata.gocardless.com/api/v2/institutions/?country=${encodeURIComponent(country)}`, { headers, signal: AbortSignal.timeout(12000) });
          const payload = await response.json();
          if (!response.ok) return json({ error: "Could not retrieve institutions from GoCardless." }, response.status);
          return json({ institutions: payload });
        }
        const institutionId = typeof body.institution_id === "string" ? body.institution_id.trim() : "";
        const redirect = typeof body.redirect_url === "string" ? body.redirect_url.trim() : "";
        if (!institutionId || institutionId.length > 180) return json({ error: "Select a bank institution first." }, 400);
        let redirectUrl: URL;
        try { redirectUrl = new URL(redirect); } catch { return json({ error: "A valid redirect URL is required." }, 400); }
        if (redirectUrl.protocol !== "https:" || redirectUrl.origin !== new URL(request.url).origin) return json({ error: "The bank consent redirect must be HTTPS and return to this PSXL deployment." }, 400);
        const response = await fetch("https://bankaccountdata.gocardless.com/api/v2/requisitions/", {
          method: "POST", headers,
          body: JSON.stringify({ redirect: redirectUrl.toString(), institution_id: institutionId, reference: `psxl-${principal.orgId}`, user_language: "en" }),
          signal: AbortSignal.timeout(12000),
        });
        const payload = await response.json() as { id?: string; link?: string; detail?: string; summary?: string };
        if (!response.ok || !payload.id || !payload.link) return json({ error: "GoCardless could not create a bank consent link. " + (payload.detail ?? payload.summary ?? "") }, response.status || 502);
        return json({ requisition_id: payload.id, link: payload.link, message: "Consent link created. The account owner must complete bank authorisation before this requisition can sync." }, 201);
      } catch (error) {
        return json({ error: error instanceof Error ? error.message : "GoCardless request failed." }, 502);
      }
    },
  } },
});
