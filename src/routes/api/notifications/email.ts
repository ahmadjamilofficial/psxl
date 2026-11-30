import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { sendPsxlEmail } from "@/lib/email.server";

export const Route = createFileRoute("/api/notifications/email")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        const authorization = request.headers.get("authorization") ?? "";
        if (!authorization.startsWith("Bearer ")) {
          return Response.json({ error: "Sign in to receive workspace email notifications." }, { status: 401 });
        }

        const supabaseUrl =
          process.env["SUPABASE_URL"] ??
          (import.meta.env["VITE_SUPABASE_URL"] as string | undefined) ?? "";
        const publishableKey =
          process.env["SUPABASE_PUBLISHABLE_KEY"] ??
          (import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string | undefined) ??
          (import.meta.env["VITE_SUPABASE_ANON_KEY"] as string | undefined) ?? "";
        if (!supabaseUrl || !publishableKey) {
          return Response.json({ error: "Notification service is not configured." }, { status: 503 });
        }

        const client = createClient<Database>(supabaseUrl, publishableKey, {
          global: { headers: { Authorization: authorization } },
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const { data: { user }, error: authError } = await client.auth.getUser();
        if (authError || !user) {
          return Response.json({ error: "Your session expired. Sign in again." }, { status: 401 });
        }
        if (!user.email || !user.email_confirmed_at) {
          return Response.json({ error: "Verify your account email before enabling email notifications." }, { status: 403 });
        }

        let body: { notification_id?: string };
        try {
          body = await request.json() as { notification_id?: string };
        } catch {
          return Response.json({ error: "Invalid request body." }, { status: 400 });
        }
        if (!body.notification_id) {
          return Response.json({ error: "notification_id is required." }, { status: 400 });
        }

        const { data: notification, error } = await client
          .from("notifications")
          .select("id, user_id, title, message, severity, link, metadata")
          .eq("id", body.notification_id)
          .eq("user_id", user.id)
          .maybeSingle();
        if (error || !notification) {
          return Response.json({ error: "Notification not found." }, { status: 404 });
        }
        if (notification.severity === "info") {
          return Response.json({ ok: true, skipped: "low_priority" });
        }

        const metadata = (notification.metadata ?? {}) as Record<string, unknown>;
        if (typeof metadata["email_sent_at"] === "string") {
          return Response.json({ ok: true, duplicate: true });
        }

        const appUrl = (process.env["VITE_APP_URL"] ?? "https://psxl.live").replace(/\/$/, "");
        const title = notification.title || "Workspace update";
        const message = notification.message || "There is an update in your PSXL workspace.";
        const link = notification.link
          ? appUrl + (notification.link.startsWith("/") ? notification.link : "/" + notification.link)
          : appUrl;
        const safe = (value: string) => value.replace(/[&<>"']/g, (char) => ({
          "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
        })[char] ?? char);
        const html = '<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#171717"><p style="font-size:12px;letter-spacing:.12em;color:#777">PSXL · WORKSPACE NOTIFICATION</p><h2>' +
          safe(title) + '</h2><p style="line-height:1.6">' + safe(message) +
          '</p><p><a href="' + safe(link) +
          '" style="display:inline-block;background:#171717;color:#fff;padding:11px 18px;border-radius:8px;text-decoration:none">Open workspace</a></p><p style="font-size:12px;color:#777">You received this email because an important event occurred in your PSXL workspace.</p></div>';

        try {
          await sendPsxlEmail({
            to: user.email,
            subject: "PSXL: " + title,
            text: title + "\n\n" + message + "\n\nOpen your workspace: " + link,
            html,
          });
          await client.from("notifications").update({
            metadata: { ...metadata, email_sent_at: new Date().toISOString() },
          } as never).eq("id", notification.id).eq("user_id", user.id);
          return Response.json({ ok: true });
        } catch (cause) {
          console.error("[PSXL email notification] Delivery failed:", cause);
          return Response.json({ error: "Email delivery failed. The in-app notification is still available." }, { status: 502 });
        }
      },
    } as never,
  },
});
