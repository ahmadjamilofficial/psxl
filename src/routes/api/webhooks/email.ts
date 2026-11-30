// External email relays are intentionally disabled.
// Use the authenticated in-app document upload flow instead:
// POST /api/documents/upload with the signed-in user's Supabase access token.
// This keeps document writes under the existing Supabase Auth + RLS policies
// and avoids introducing a service-role credential or a second import pipeline.
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/webhooks/email")({
  server: {
    handlers: {
      POST: async () => Response.json(
        {
          error: "Email-forwarded imports are disabled. Sign in to PSXL and import the statement from the existing Documents / Import workflow.",
          code: "EMAIL_IMPORT_DISABLED_USE_AUTHENTICATED_IMPORT",
          import_endpoint: "/api/documents/upload",
        },
        {
          status: 410,
          headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
        },
      ),
    },
  },
});
