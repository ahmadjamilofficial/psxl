// Secure inbound statement webhook for Mailgun / SendGrid / Postmark multipart relays.
// Configure EMAIL_WEBHOOK_SECRET, EMAIL_WEBHOOK_ORG_ID and SUPABASE_SERVICE_ROLE_KEY.
// The organisation is pinned server-side; never accept an arbitrary org from the caller.
import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { timingSafeEqual } from "node:crypto";
import { serverEnv } from "@/lib/env.server";
import type { Database } from "@/integrations/supabase/types";

const MAX_REQUEST_BYTES = 25 * 1024 * 1024;
const MAX_FILE_BYTES = 12 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set(["pdf", "png", "jpg", "jpeg", "xlsx", "xls", "csv"]);

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}
function equalSecret(a: string, b: string): boolean {
  const left = Buffer.from(a), right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
function safeName(value: string): string {
  return value.normalize("NFKC").replace(/[^a-zA-Z0-9._-]/g, "_").replace(/^\.+/, "").slice(-120) || "statement";
}

export const Route = createFileRoute("/api/webhooks/email")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        const expectedSecret = serverEnv("EMAIL_WEBHOOK_SECRET");
        const allowedOrg = serverEnv("EMAIL_WEBHOOK_ORG_ID");
        const supabaseUrl = serverEnv("SUPABASE_URL") ?? serverEnv("VITE_SUPABASE_URL");
        const serviceKey = serverEnv("SUPABASE_SERVICE_ROLE_KEY");
        if (!expectedSecret || !allowedOrg || !supabaseUrl || !serviceKey) {
          return json({ error: "Inbound email is not configured. Set EMAIL_WEBHOOK_SECRET, EMAIL_WEBHOOK_ORG_ID and SUPABASE_SERVICE_ROLE_KEY." }, 503);
        }
        if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(allowedOrg)) {
          return json({ error: "EMAIL_WEBHOOK_ORG_ID is invalid." }, 503);
        }
        const suppliedSecret = request.headers.get("x-email-webhook-secret") ?? request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
        if (!equalSecret(suppliedSecret, expectedSecret)) return json({ error: "Unauthorized" }, 401);
        const contentLength = Number(request.headers.get("content-length") ?? 0);
        if (contentLength > MAX_REQUEST_BYTES) return json({ error: "Request exceeds the 25 MB limit." }, 413);
        if (!(request.headers.get("content-type") ?? "").toLowerCase().includes("multipart/form-data")) {
          return json({ error: "Send attachments as multipart/form-data." }, 415);
        }

        const db = createClient<Database>(supabaseUrl, serviceKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const { data: owner, error: ownerError } = await db.from("profiles")
          .select("user_id").eq("org_id", allowedOrg).in("role", ["owner", "admin"]).limit(1).maybeSingle();
        if (ownerError || !owner?.user_id) return json({ error: "No valid organisation owner is available for document attribution." }, 503);

        let form: FormData;
        try {
          const reader = request.body?.getReader();
          if (!reader) return json({ error: "Request body is required." }, 400);
          const chunks: Uint8Array[] = [];
          let total = 0;
          while (true) {
            const part = await reader.read();
            if (part.done) break;
            total += part.value.byteLength;
            if (total > MAX_REQUEST_BYTES) {
              await reader.cancel();
              return json({ error: "Request exceeds the 25 MB limit." }, 413);
            }
            chunks.push(part.value);
          }
          const payload = new Uint8Array(total);
          let offset = 0;
          for (const chunk of chunks) { payload.set(chunk, offset); offset += chunk.byteLength; }
          form = await new Response(payload, { headers: { "content-type": request.headers.get("content-type") ?? "" } }).formData();
        } catch { return json({ error: "Malformed multipart request." }, 400); }

        let accepted = 0;
        const rejected: string[] = [];
        let attachmentFields = 0;
        for (const [field, value] of form.entries()) {
          if (!(value instanceof File)) continue;
          attachmentFields++;
          if (attachmentFields > 20) { rejected.push("Attachment limit is 20 files per message"); break; }
          if (value.size <= 0 || value.size > MAX_FILE_BYTES) { rejected.push(field + ": file size must be 1 byte–12 MB"); continue; }
          const originalName = value.name || field;
          const extension = originalName.split(".").pop()?.toLowerCase() ?? "";
          if (!ALLOWED_EXTENSIONS.has(extension)) { rejected.push(field + ": unsupported file type"); continue; }
          const filename = safeName(originalName);
          const storagePath = `${allowedOrg}/email-inbox/${crypto.randomUUID()}-${filename}`;
          const bytes = await value.arrayBuffer();
          const { error: uploadError } = await db.storage.from("documents").upload(storagePath, bytes, {
            contentType: value.type || "application/octet-stream", upsert: false,
          });
          if (uploadError) { rejected.push(filename + ": storage upload failed"); continue; }

          const { data: doc, error: docError } = await db.from("documents").insert({
            org_id: allowedOrg,
            storage_path: storagePath,
            doc_type: "trade_confirmation",
            status: "processing",
            uploaded_by: owner.user_id,
          }).select("id").single();
          if (docError || !doc) {
            await db.storage.from("documents").remove([storagePath]);
            rejected.push(filename + ": document record could not be created");
            continue;
          }

          const { error: jobError } = await db.from("agent_jobs").insert({
            org_id: allowedOrg,
            trigger_type: "email",
            trigger_payload: { document_id: doc.id, storage_path: storagePath },
            idempotency_key: `email-upload:${allowedOrg}:${doc.id}`,
          } as never);
          if (jobError && jobError.code !== "23505") {
            rejected.push(filename + ": extraction job could not be queued");
            continue;
          }
          accepted++;
        }
        return json({ ok: rejected.length === 0, attachments_enqueued: accepted, rejected }, rejected.length && !accepted ? 422 : 200);
      },
    },
  },
});
