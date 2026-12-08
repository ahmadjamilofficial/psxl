import type { DataFreshness } from "@/lib/market/types";

const LABELS: Record<DataFreshness, string> = {
  LIVE: "Live",
  DELAYED: "Delayed",
  END_OF_DAY: "End of day",
  HISTORICAL: "Historical",
  CACHED: "Cached EOD",
  MODEL_GENERATED: "Model generated",
  STALE: "Stale",
  UNAVAILABLE: "Unavailable",
};

export function DataFreshnessIndicator({
  freshness,
  source,
  fetchedAt,
  compact,
}: {
  freshness: DataFreshness;
  source?: string;
  fetchedAt?: string;
  compact?: boolean;
}) {
  const tone =
    freshness === "LIVE"
      ? "var(--ok)"
      : freshness === "STALE" || freshness === "UNAVAILABLE"
        ? "var(--bad)"
        : freshness === "MODEL_GENERATED" || freshness === "DELAYED" || freshness === "CACHED"
          ? "var(--warn)"
          : "var(--ink-3)";

  return (
    <span
      className={`inline-flex items-center gap-1.5 ${compact ? "text-[10px]" : "text-xs"}`}
      style={{ color: tone }}
      title={[source, fetchedAt ? `Fetched ${new Date(fetchedAt).toLocaleString()}` : null]
        .filter(Boolean)
        .join(" · ")}
    >
      <span className="size-1.5 rounded-full" style={{ background: tone }} />
      {LABELS[freshness]}
      {!compact && source ? <span style={{ color: "var(--ink-3)" }}>· {source}</span> : null}
    </span>
  );
}
