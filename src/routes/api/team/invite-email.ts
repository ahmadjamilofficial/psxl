import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export const Route = createFileRoute("/api/team/invite-email")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        const authorization = request.headers.get("authorization") ?? "";
        if (!authorization.startsWith("Bearer ")) {
          return Response.json({ error: "Sign in to send an invitation." }, { status: 401 });
        }

        const supabaseUrl =
          process.env["SUPABASE_URL"] ??
          (import.meta.env["VITE_SUPABASE_URL"] as string | undefined) ??
          "";
        const publishableKey =
          process.env["SUPABASE_PUBLISHABLE_KEY"] ??
          (import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string | undefined) ??
          (import.meta.env["VITE_SUPABASE_ANON_KEY"] as string | undefined) ??
          "";

        if (!supabaseUrl || !publishableKey) {
          return Response.json({ error: "Invitation service is not configured." }, { status: 503 });
        }

        const client = createClient<Database>(supabaseUrl, publishableKey, {
          global: { headers: { Authorization: authorization } },
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const { data: { user }, error: authError } = await client.auth.getUser();
        if (authError || !user) {
          return Response.json({ error: "Your session expired. Sign in again." }, { status: 401 });
        }

        let body: { invite_id?: string };
        try {
          body = await request.json() as { invite_id?: string };
        } catch {
          return Response.json({ error: "Invalid JSON body." }, { status: 400 });
        }
        if (!body.invite_id) {
          return Response.json({ error: "invite_id is required." }, { status: 400 });
        }

        const { data: profile, error: profileError } = await client
          .from("profiles")
          .select("org_id,role")
          .eq("user_id", user.id)
          .maybeSingle();
        if (profileError || !profile?.org_id || !["owner", "admin"].includes(profile.role)) {
          return Response.json({ error: "Only workspace owners and admins can send invitations." }, { status: 403 });
        }

        const { data: invite, error: inviteError } = await client
          .from("org_invites")
          .select("id,org_id,status,expires_at")
          .eq("id", body.invite_id)
          .eq("org_id", profile.org_id)
          .maybeSingle();
        if (inviteError || !invite || invite.status !== "pending" || new Date(invite.expires_at).getTime() <= Date.now()) {
          return Response.json({ error: "Pending invitation not found or it has expired." }, { status: 404 });
        }

        const response = await fetch(`${supabaseUrl.replace(/\/$/, "")}/functions/v1/send-notification`, {
          method: "POST",
          headers: {
            Authorization: authorization,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ action: "send_invite", invite_id: invite.id }),
        });

        const result = await response.json().catch(() => ({})) as { error?: string; message?: string };
        if (!response.ok) {
          return Response.json(
            { error: result.error ?? result.message ?? "Gmail could not deliver the invitation. Check the notification function configuration." },
            { status: response.status >= 500 ? 502 : response.status },
          );
        }
        return Response.json({ ok: true });
      },
    } as never,
  },
});
