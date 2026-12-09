import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { rateLimitAuthAttempt } from "@/lib/redis.server";
import { serverEnv, supabaseServerConfig } from "@/lib/env.server";

const Body = z.object({
  action: z.enum(["signin", "signup", "otp", "recovery", "oauth"]),
  email: z.string().trim().email().max(254).optional(),
  password: z.string().min(1).max(128).optional(),
  full_name: z.string().trim().min(2).max(100).optional(),
  org_name: z.string().trim().min(2).max(120).optional(),
  workspace_type: z.enum(["business", "individual"]).optional(),
  jurisdiction: z.string().trim().max(16).optional(),
});

export const Route = createFileRoute("/api/auth/attempt")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const parsed = Body.safeParse(await request.json().catch(() => null));
        if (!parsed.success) {
          return Response.json({ error: "Invalid authentication request." }, { status: 400 });
        }
        const body = parsed.data;
        if (body.action !== "oauth" && !body.email) {
          return Response.json({ error: "A valid email address is required." }, { status: 400 });
        }
        if ((body.action === "signin" || body.action === "signup") && !body.password) {
          return Response.json({ error: "Password is required." }, { status: 400 });
        }
        if (body.action === "signup" && (!body.full_name || !body.org_name)) {
          return Response.json({ error: "Name and workspace details are required." }, { status: 400 });
        }

        try {
          const limit = await rateLimitAuthAttempt(request, body.action, body.email);
          if (!limit.allowed) {
            return Response.json(
              { code: "auth_rate_limited", error: "Too many attempts. Please wait before trying again." },
              { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
            );
          }
        } catch (error) {
          console.error("[PSXL Auth] Rate-limit service unavailable:", error instanceof Error ? error.message : "unknown");
          return Response.json(
            { code: "auth_protection_unavailable", error: "Sign-in protection is temporarily unavailable. Please retry shortly." },
            { status: 503 },
          );
        }

        if (body.action === "oauth") return Response.json({ allowed: true });

        const config = supabaseServerConfig();
        if (!config) {
          return Response.json({ error: "Authentication service is unavailable." }, { status: 503 });
        }
        const auth = createClient(config.url, config.key, {
          auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
        });

        try {
          if (body.action === "signin") {
            const { data, error } = await auth.auth.signInWithPassword({
              email: body.email!,
              password: body.password!,
            });
            if (error) return Response.json({ error: error.message }, { status: 401 });
            return Response.json({ data });
          }

          if (body.action === "signup") {
            const redirectTo = new URL("/signin?next=/app/overview", request.url).toString();
            const { data, error } = await auth.auth.signUp({
              email: body.email!,
              password: body.password!,
              options: {
                data: {
                  full_name: body.full_name,
                  org_name: body.org_name,
                  jurisdiction: body.jurisdiction ?? "PSX",
                  workspace_type: body.workspace_type ?? "individual",
                },
                emailRedirectTo: redirectTo,
              },
            });
            if (error) return Response.json({ error: error.message }, { status: 400 });
            return Response.json({ data });
          }

          if (body.action === "otp") {
            const redirectTo = new URL("/signin?next=/app/overview", request.url).toString();
            const { error } = await auth.auth.signInWithOtp({
              email: body.email!,
              options: { emailRedirectTo: redirectTo },
            });
            if (error) return Response.json({ error: error.message }, { status: 400 });
            return Response.json({ sent: true });
          }

          const redirectTo = new URL("/reset-password", request.url).toString();
          const { error } = await auth.auth.resetPasswordForEmail(body.email!, { redirectTo });
          if (error) return Response.json({ error: error.message }, { status: 400 });
          return Response.json({ sent: true });
        } catch (error) {
          console.error("[PSXL Auth] Authentication request failed:", error instanceof Error ? error.message : "unknown");
          return Response.json({ error: "Authentication could not be completed. Please retry." }, { status: 503 });
        }
      },
    },
  },
});
