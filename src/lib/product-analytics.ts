import { supabase } from "@/lib/supabase";

export type ProductEventName =
  | "signup_started"
  | "signup_completed"
  | "trade_added"
  | "trade_imported"
  | "portfolio_viewed"
  | "pnl_report_viewed"
  | "tax_export_generated";

type EventProperties = Record<string, string | number | boolean | null>;

/**
 * Product analytics deliberately contains only workflow metadata. Never pass
 * prices, quantities, holdings, statement contents, credentials, or PII here.
 * Tracking is best-effort and must never block a financial operation.
 */
export async function trackProductEvent(
  name: ProductEventName,
  properties: EventProperties = {},
  orgId?: string | null,
): Promise<void> {
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    await supabase.from("product_events").insert({
      event_name: name,
      user_id: user.id,
      org_id: orgId ?? null,
      properties,
      path: typeof window === "undefined" ? null : window.location.pathname,
    });
  } catch {
    // Analytics outages must never affect the product experience.
  }
}
