// PSXL notification email delivery.
// Invoke from a Supabase Database Webhook on public.notifications INSERT.
// Gmail credentials stay in Supabase Edge Function secrets, never in source.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6.10.1";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const GMAIL_USER = Deno.env.get("GMAIL_USER") ?? "";
const APP_PASSWORD = (Deno.env.get("APP_PASSWORD") ?? "").replace(/\\s/g, "");
const WEBHOOK_SECRET = Deno.env.get("NOTIFICATION_WEBHOOK_SECRET") ?? "";
const APP_URL = "https://psxl.live";

const db = createClient(SUPABASE_URL, SUPABASE_SERVICE, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char] ?? char);

function safeAppLink(link: unknown): string {
  if (typeof link !== "string" || !link.startsWith("/") || link.startsWith("//")) {
    return `${APP_URL}/app/activity`;
  }
  return new URL(link, APP_URL).toString();
}

async function sendEmail(to: string, subject: string, title: string, message: string, link: unknown, actionLabel = "Open workspace") {
  if (!GMAIL_USER || !APP_PASSWORD) {
    throw new Error("GMAIL_USER and APP_PASSWORD must be configured as Supabase Edge Function secrets.");
  }

  const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user: GMAIL_USER, pass: APP_PASSWORD },
    connectionTimeout: 15000,
    greetingTimeout: 10000,
    socketTimeout: 20000,
  });

  const safeTitle = escapeHtml(title);
  const safeMessage = escapeHtml(message);
  const actionUrl = safeAppLink(link);
  try {
    await transporter.sendMail({
      from: { name: "PSXL", address: GMAIL_USER },
      to,
      subject,
      text: `${title}\n\n${message}\n\nOpen PSXL: ${actionUrl}\n\nManage your workspace notifications in PSXL settings.`,
      html: `<!doctype html>
<html lang="en"><body style="margin:0;padding:32px 16px;background:#f5f6f8;font-family:Arial,sans-serif;color:#15171b">
  <main style="max-width:520px;margin:0 auto;background:#fff;border:1px solid #e8eaee;border-radius:14px;padding:30px">
    <div style="font-size:20px;font-weight:750;letter-spacing:-.5px;margin-bottom:26px">PSXL</div>
    <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#717783;margin-bottom:10px">Workspace notification</div>
    <h1 style="font-size:20px;line-height:1.35;margin:0 0 12px;color:#15171b">${safeTitle}</h1>
    <p style="font-size:14px;line-height:1.7;color:#515865;margin:0 0 24px;white-space:pre-wrap">${safeMessage}</p>
    <a href="${escapeHtml(actionUrl)}" style="display:inline-block;padding:11px 17px;background:#15171b;color:#fff;text-decoration:none;border-radius:8px;font-size:13px;font-weight:600">${escapeHtml(actionLabel)}</a>
    <p style="font-size:11px;line-height:1.6;color:#9298a2;margin:28px 0 0">You received this email because workspace email notifications are enabled for your PSXL account.</p>
  </main>
</body></html>`,
    });
  } finally {
    transporter.close();
  }
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  if (!SUPABASE_URL || !SUPABASE_SERVICE || !GMAIL_USER || !APP_PASSWORD) {
    console.error("[send-notification] Required Supabase/Gmail secrets are missing.");
    return new Response("Notification delivery is not configured.", { status: 503 });
  }

  const body = await req.json().catch(() => null) as Record<string, unknown> | null;
  if (!body) return new Response("Invalid request body", { status: 400 });

  // Authenticated workspace invitation delivery. The invite and inviter are
  // re-validated here; client-supplied recipient addresses are never trusted.
  if (body["action"] === "send_invite") {
    const authorization = req.headers.get("authorization") ?? "";
    if (!authorization.startsWith("Bearer ")) return new Response("Unauthorized", { status: 401 });
    const token = authorization.slice(7);
    const { data: authData, error: authError } = await db.auth.getUser(token);
    if (authError || !authData.user) return new Response("Unauthorized", { status: 401 });

    const { data: profile } = await db
      .from("profiles")
      .select("org_id,role")
      .eq("user_id", authData.user.id)
      .maybeSingle();
    if (!profile?.org_id || !["owner", "admin"].includes(profile.role)) {
      return new Response("Only workspace owners and admins can send invitations.", { status: 403 });
    }

    const inviteId = typeof body["invite_id"] === "string" ? body["invite_id"] : "";
    if (!inviteId) return new Response("Missing invitation id.", { status: 400 });
    const { data: invite } = await db
      .from("org_invites")
      .select("id,org_id,email,role,token,status,expires_at")
      .eq("id", inviteId)
      .eq("org_id", profile.org_id)
      .maybeSingle();
    if (!invite || invite.status !== "pending" || new Date(invite.expires_at).getTime() <= Date.now()) {
      return new Response("Pending invitation not found or expired.", { status: 404 });
    }
    const { data: org } = await db
      .from("organizations")
      .select("name")
      .eq("id", invite.org_id)
      .maybeSingle();
    if (!org) return new Response("Workspace not found.", { status: 404 });

    const acceptUrl = `${APP_URL}/signup?invite=${encodeURIComponent(invite.token)}`;
    const expires = new Date(invite.expires_at).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
    await sendEmail(
      invite.email,
      `You're invited to join ${org.name} on PSXL`,
      "You're invited to PSXL",
      `You have been invited to join ${org.name} as a ${invite.role}. Use the secure invitation link to sign up or sign in and join the workspace. This invitation expires on ${expires}.`,
      acceptUrl.replace(APP_URL, ""),
      "Accept invitation",
    );
    return Response.json({ sent: true });
  }

  if (!WEBHOOK_SECRET || req.headers.get("x-psxl-webhook-secret") !== WEBHOOK_SECRET) {
    return new Response("Unauthorized", { status: 401 });
  }
  if (body["type"] !== "INSERT" || body["table"] !== "notifications" || body["schema"] !== "public") {
    return new Response("Unsupported event", { status: 400 });
  }

  const record = body["record"] as Record<string, unknown> | null;
  const notificationId = typeof record?.["id"] === "string" ? record["id"] : "";
  if (!notificationId) return new Response("Missing notification id", { status: 400 });

  // Read the canonical row instead of trusting webhook-supplied notification content.
  const { data: notification, error: notificationError } = await db
    .from("notifications")
    .select("id,user_id,org_id,severity,title,message,link,metadata")
    .eq("id", notificationId)
    .maybeSingle();

  if (notificationError || !notification?.user_id || !notification.org_id) {
    console.error("[send-notification] Notification lookup failed:", notificationError?.message ?? "row not found");
    return new Response("Notification not found", { status: 404 });
  }

  const notificationMetadata = (notification.metadata ?? {}) as Record<string, unknown>;
  if (typeof notificationMetadata["email_sent_at"] === "string") {
    return Response.json({ skipped: true, reason: "already_sent" });
  }

  const severity = String(notification.severity ?? "info").toLowerCase();
  // Routine success/info events remain in-app; email is reserved for items needing attention.
  if (!["warning", "error"].includes(severity)) {
    return Response.json({ skipped: true, reason: "routine_notification" });
  }

  const { data: prefs, error: prefsError } = await db
    .from("notification_prefs")
    .select("email_notify,email_on_notify,email_on_stop")
    .eq("user_id", notification.user_id)
    .maybeSingle();

  if (prefsError) {
    console.error("[send-notification] Preference lookup failed:", prefsError.message);
    return new Response("Could not load notification preferences.", { status: 503 });
  }

  const enabled = prefs?.email_notify !== false &&
    (severity === "warning" ? prefs?.email_on_notify !== false : prefs?.email_on_stop !== false);
  if (!enabled) return Response.json({ skipped: true, reason: "user_preference" });

  const { data: authData, error: userError } = await db.auth.admin.getUserById(notification.user_id);
  if (userError || !authData.user?.email) {
    console.error("[send-notification] User email lookup failed:", userError?.message ?? "email unavailable");
    return new Response("Recipient unavailable.", { status: 200 });
  }

  const title = String(notification.title || "Workspace notification").slice(0, 180);
  const message = String(notification.message || "").slice(0, 4000);
  try {
    if (!authData.user.email_confirmed_at) {
      return Response.json({ skipped: true, reason: "unverified_email" });
    }
    await sendEmail(authData.user.email, `PSXL: ${title}`, title, message, notification.link);
    const { error: markError } = await db
      .from("notifications")
      .update({ metadata: { ...notificationMetadata, email_sent_at: new Date().toISOString() } })
      .eq("id", notification.id);
    if (markError) console.error("[send-notification] Could not mark delivery:", markError.message);
    return Response.json({ sent: true });
  } catch (error) {
    console.error("[send-notification] Gmail delivery failed:", error instanceof Error ? error.message : "unknown error");
    return new Response("Email delivery failed.", { status: 502 });
  }
});
