// ─── Document Upload + Autonomous Ingestion ───────────────────────────────────
// Accepts a multipart upload, stores the file in Supabase Storage, records it
// in the documents table, and enqueues an agent_jobs row for autonomous
// extraction → reconciliation → anomaly detection.

import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { normalizePlanId, planOf } from "@/lib/plans";

const CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, content-type",
};

export const Route = createFileRoute("/api/documents/upload")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),

      POST: async ({ request }: { request: Request }) => {
        const auth = request.headers.get("authorization") ?? "";
        if (!auth.startsWith("Bearer ")) {
          return new Response("Unauthorized", { status: 401, headers: CORS });
        }

        const supabaseUrl =
          process.env["SUPABASE_URL"] ??
          (import.meta.env["VITE_SUPABASE_URL"] as string | undefined) ??
          "";
        const anonKey =
          process.env["SUPABASE_PUBLISHABLE_KEY"] ??
          (import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string | undefined) ??
          (import.meta.env["VITE_SUPABASE_ANON_KEY"] as string | undefined) ??
          "";

        const db = createClient<Database>(supabaseUrl, anonKey, {
          global: { headers: { Authorization: auth } },
          auth: { persistSession: false, autoRefreshToken: false },
        });

        const {
          data: { user },
          error: authErr,
        } = await db.auth.getUser();
        if (authErr || !user) {
          return new Response("Unauthorized", { status: 401, headers: CORS });
        }

        // Get org_id from profiles
        const { data: profile } = await db
          .from("profiles")
          .select("org_id")
          .eq("user_id", user.id)
          .maybeSingle();

        if (!profile?.org_id) {
          return new Response("Profile not found", { status: 404, headers: CORS });
        }
        const orgId = profile.org_id;

        // Resolve the active plan from the existing subscription row. This is
        // application-level metering only; no billing or schema writes occur.
        const { data: subscription } = await db
          .from("subscriptions")
          .select("plan, status, trial_end_at, charge_period, current_period_end, created_at, cancel_at_period_end")
          .eq("org_id", orgId)
          .maybeSingle();
        const subscriptionStatus = String(subscription?.status ?? "inactive").toLowerCase();
        const trialValid = subscriptionStatus === "trialing" &&
          Boolean(subscription?.trial_end_at) &&
          new Date(subscription!.trial_end_at!).getTime() > Date.now();
        const periodEnd = subscription?.current_period_end
          ? new Date(subscription.current_period_end).getTime()
          : Number.NaN;
        const activePaid = subscriptionStatus === "active" &&
          Number.isFinite(periodEnd) && periodEnd > Date.now();
        // Cancellation at period end stops renewal, not access already paid for.
        const plan = activePaid || trialValid ? normalizePlanId(subscription?.plan) : "free";
        const limits = planOf(plan);
        const uploadLimit = limits.uploadsPerMonth;
        const uploadSince = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

        // Parse multipart form
        let form: FormData;
        try {
          form = await request.formData();
        } catch {
          return new Response("Invalid form data", { status: 400, headers: CORS });
        }

        const uploaded: Array<{ document_id: string; filename: string; job_id: string | null }> =
          [];
        const files = [...form.values()].filter((value): value is File => value instanceof File);
        if (files.length === 0)
          return new Response("Select at least one file to upload", { status: 400, headers: CORS });
        if (files.length > limits.maxFilesPerMessage) {
          return new Response(JSON.stringify({
            code: "plan_file_count_limit",
            plan,
            max_files: limits.maxFilesPerMessage,
            message: `Your ${limits.name} plan allows up to ${limits.maxFilesPerMessage} attachments per message.`,
          }), { status: 413, headers: { ...CORS, "Content-Type": "application/json" } });
        }
        const combinedBytes = files.reduce((total, file) => total + file.size, 0);
        if (combinedBytes > limits.maxUploadBytes) {
          return new Response(JSON.stringify({
            code: "plan_upload_total_limit",
            plan,
            max_upload_bytes: limits.maxUploadBytes,
            message: `Your ${limits.name} plan allows up to ${Math.round(limits.maxUploadBytes / 1024 / 1024)} MB combined per message.`,
          }), { status: 413, headers: { ...CORS, "Content-Type": "application/json" } });
        }
        for (const file of files) {
          const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
          const method = ["png", "jpg", "jpeg", "webp"].includes(ext)
            ? "image"
            : ext === "pdf"
              ? "pdf"
              : ["xlsx", "xls"].includes(ext)
                ? "xlsx"
                : ["csv", "txt", "tsv"].includes(ext)
                  ? "csv"
                  : null;
          if (!method || !limits.importMethods.includes(method)) {
            return new Response(JSON.stringify({
              code: "plan_import_method_locked",
              plan,
              method: method ?? "unsupported",
              message: `${method ?? "This file type"} imports are not included in your ${limits.name} plan.`,
            }), { status: 403, headers: { ...CORS, "Content-Type": "application/json" } });
          }
          if (file.size === 0)
            return new Response(`The file ${file.name} is empty`, { status: 400, headers: CORS });
          if (file.size > limits.maxFileSizeBytes)
            return new Response(
              `${file.name} exceeds the ${Math.round(limits.maxFileSizeBytes / 1024 / 1024)} MB per-file limit for your ${limits.name} plan.`,
              { status: 413, headers: CORS },
            );
        }

        const { count: uploadsUsed, error: uploadCountError } = await db
          .from("documents")
          .select("id", { count: "exact", head: true })
          .eq("org_id", orgId)
          .gte("created_at", uploadSince);
        if (uploadCountError) {
          return new Response("Could not verify your statement upload allowance. Please retry.", {
            status: 503,
            headers: CORS,
          });
        }
        const used = uploadsUsed ?? 0;
        if (used + files.length > uploadLimit) {
          return new Response(JSON.stringify({
            code: "upload_quota_exceeded",
            plan,
            limit: uploadLimit,
            used,
            requested: files.length,
            message: `Your ${planOf(plan).name} plan allows ${uploadLimit} statement uploads per rolling 30 days. Upgrade for a higher allowance.`,
          }), {
            status: 429,
            headers: { ...CORS, "Content-Type": "application/json", "Retry-After": "2592000" },
          });
        }

        for (const value of files) {
          const filename = value.name;
          const ext = filename.split(".").pop()?.toLowerCase() ?? "";
          const mimeType = ext === "tsv" ? "text/csv" : value.type || "application/octet-stream";

          const bytes = await value.arrayBuffer();
          const storagePath = `${orgId}/${crypto.randomUUID()}-${filename.replace(/[^a-zA-Z0-9._-]/g, "_")}`;

          // Upload to Supabase Storage bucket "documents"
          const { error: storageErr } = await db.storage
            .from("documents")
            .upload(storagePath, bytes, { contentType: mimeType, upsert: false });

          if (storageErr) {
            console.error("[upload] storage error:", storageErr.message);
            return new Response(`Could not store ${filename}: ${storageErr.message}`, {
              status: 500,
              headers: CORS,
            });
          }

          // Insert document record
          const { data: doc, error: docErr } = await db
            .from("documents")
            .insert({
              org_id: orgId,
              storage_path: storagePath,
              doc_type: "trade_confirmation",
              status: "processing",
              uploaded_by: user.id,
            } as never)
            .select("id")
            .single();

          if (docErr || !doc) {
            console.error("[upload] document insert error:", docErr?.message);
            await db.storage.from("documents").remove([storagePath]);
            return new Response(
              `Could not register ${filename}: ${docErr?.message ?? "database error"}`,
              { status: 500, headers: CORS },
            );
          }

          // Enqueue autonomous extraction job
          const idempotencyKey = `upload:${orgId}:${doc.id}`;
          let jobId: string | null = null;

          const { data: job, error: jobErr } = await db
            .from("agent_jobs")
            .insert({
              org_id: orgId,
              trigger_type: "upload",
              trigger_payload: {
                document_id: doc.id,
                storage_path: storagePath,
                mime_type: mimeType,
                filename,
              } as never,
              idempotency_key: idempotencyKey,
            } as never)
            .select("id")
            .single();

          if (!jobErr && job) {
            jobId = job.id;

            // Poke the Edge Function runner (fire-and-forget)
            const serviceKey = process.env["SUPABASE_SERVICE_ROLE_KEY"] ?? "";
            if (serviceKey) {
              const runnerUrl = supabaseUrl.replace(
                ".supabase.co",
                ".supabase.co/functions/v1/agent-runner",
              );
              fetch(runnerUrl, {
                method: "POST",
                headers: {
                  Authorization: `Bearer ${serviceKey}`,
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({ job_id: jobId }),
              }).catch(() => undefined);
            }
          } else {
            console.error("[upload] job enqueue error:", jobErr?.message);
            await db
              .from("documents")
              .update({ status: "failed" } as never)
              .eq("id", doc.id)
              .eq("org_id", orgId);
            return new Response(
              `File stored, but extraction could not be queued: ${jobErr?.message ?? "job creation failed"}`,
              { status: 503, headers: CORS },
            );
          }

          uploaded.push({ document_id: doc.id, filename, job_id: jobId });
        }

        const body = JSON.stringify({ ok: true, uploaded });
        return new Response(body, {
          status: 200,
          headers: { ...CORS, "Content-Type": "application/json" },
        });
      },
    } as never,
  },
});
