import type { CSSProperties } from "react";
import { RefreshCw } from "lucide-react";
import type { ChartRange } from "@/lib/market/types";

export const CHART_RANGES: { id: ChartRange; label: string }[] = [
  { id: "1d", label: "1D" },
  { id: "5d", label: "1W" },
  { id: "1mo", label: "1M" },
  { id: "3mo", label: "3M" },
  { id: "6mo", label: "6M" },
  { id: "1y", label: "1Y" },
  { id: "5y", label: "5Y" },
  { id: "max", label: "MAX" },
];

export type ChartKind = "candle" | "line" | "area";

export function ChartToolbar({
  range,
  onRange,
  kind,
  onKind,
  indicators,
  onToggleIndicator,
  onFullscreen,
  onRefresh,
  refreshing = false,
}: {
  range: ChartRange;
  onRange: (r: ChartRange) => void;
  kind?: ChartKind;
  onKind?: (k: ChartKind) => void;
  indicators?: Record<string, boolean>;
  onToggleIndicator?: (key: string) => void;
  onFullscreen?: () => void;
  onRefresh?: () => void;
  refreshing?: boolean;
}) {
  const btn = (active: boolean): CSSProperties => ({
    background: active ? "var(--sidebar-accent)" : "transparent",
    color: active ? "var(--sidebar-primary)" : "var(--ink-2)",
    border: "1px solid var(--hairline)",
  });

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex flex-wrap gap-1">
        {CHART_RANGES.map((r) => (
          <button
            key={r.id}
            type="button"
            className="rounded-md px-2 py-1 text-[11px] font-semibold"
            style={btn(range === r.id)}
            onClick={() => onRange(r.id)}
          >
            {r.label}
          </button>
        ))}
      </div>
      {onKind && kind ? (
        <div className="flex gap-1">
          {(["candle", "line", "area"] as ChartKind[]).map((k) => (
            <button
              key={k}
              type="button"
              className="rounded-md px-2 py-1 text-[11px] font-semibold capitalize"
              style={btn(kind === k)}
              onClick={() => onKind(k)}
            >
              {k}
            </button>
          ))}
        </div>
      ) : null}
      {indicators && onToggleIndicator ? (
        <div className="flex flex-wrap gap-1">
          {Object.keys(indicators).map((key) => (
            <button
              key={key}
              type="button"
              className="rounded-md px-2 py-1 text-[11px] font-semibold uppercase"
              style={btn(!!indicators[key])}
              onClick={() => onToggleIndicator(key)}
            >
              {key}
            </button>
          ))}
        </div>
      ) : null}
      {onRefresh ? (
        <button type="button" aria-label="Refresh chart data" title="Refresh chart data" disabled={refreshing}
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold disabled:opacity-50"
          style={btn(false)} onClick={onRefresh}>
          <RefreshCw size={13} className={refreshing ? "animate-spin" : ""} />
          <span>Refresh</span>
        </button>
      ) : null}
      {onFullscreen ? (
        <button
          type="button"
          className="rounded-md px-2 py-1 text-[11px] font-semibold"
          style={btn(false)}
          onClick={onFullscreen}
        >
          Fullscreen
        </button>
      ) : null}
    </div>
  );
}
