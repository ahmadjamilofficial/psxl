import type { MarketStatus } from "@/lib/market/types";

export function MarketStatusBadge({ status }: { status?: MarketStatus | null }) {
  if (!status) {
    return (
      <span className="text-xs" style={{ color: "var(--ink-3)" }}>
        Market status loading…
      </span>
    );
  }
  const open = status.session === "OPEN";
  const color = open ? "var(--ok)" : status.session === "PRE_OPEN" ? "var(--warn)" : "var(--ink-3)";
  const exchangeTime = new Intl.DateTimeFormat("en-PK", {
    timeZone: status.localTimeZone,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(status.asOf));
  return (
    <span className="inline-flex items-center gap-2 text-xs" title={status.note}>
      <span
        className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 font-medium"
        style={{ color, background: `color-mix(in srgb, ${color} 12%, transparent)` }}
      >
        <span className="size-1.5 rounded-full" style={{ background: color }} />
        PSX {status.session.replaceAll("_", " ")}
      </span>
      <span style={{ color: "var(--ink-3)" }}>{exchangeTime} · {status.localTimeZone}</span>
    </span>
  );
}
