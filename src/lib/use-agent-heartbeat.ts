// ─── useAgentHeartbeat ────────────────────────────────────────────────────────
// Keeps the authenticated workspace worker nudged while the app is open.
// Durable always-on scheduling is handled separately by the server scheduler.

import { useEffect } from "react";
import { supabase } from "./supabase";

const HEARTBEAT_INTERVAL_MS = 60_000;

export function useAgentHeartbeat(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;

    let stopped = false;
    let inFlight = false;

    const heartbeat = async () => {
      if (stopped || inFlight) return;
      inFlight = true;
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!session?.access_token || stopped) return;

        const response = await fetch("/api/agent/heartbeat", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${session.access_token}`,
            "Content-Type": "application/json",
          },
          body: "{}",
          cache: "no-store",
        });
        if (!response.ok) {
          console.warn("[PSXL] Agent heartbeat failed:", response.status, await response.text());
        }
      } catch (error) {
        console.warn("[PSXL] Agent heartbeat request failed:", error);
      } finally {
        inFlight = false;
      }
    };

    void heartbeat();
    const interval = window.setInterval(() => void heartbeat(), HEARTBEAT_INTERVAL_MS);
    return () => {
      stopped = true;
      window.clearInterval(interval);
    };
  }, [enabled]);
}
