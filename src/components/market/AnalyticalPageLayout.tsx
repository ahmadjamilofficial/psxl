import type { ReactNode } from "react";
import { MarketStatusBadge } from "./MarketStatusBadge";
import { DataFreshnessIndicator } from "./DataFreshnessIndicator";
import type { DataFreshness, MarketStatus } from "@/lib/market/types";

export function AnalyticalPageLayout({
  title,
  subtitle,
  status,
  freshness,
  source,
  fetchedAt,
  actions,
  children,
  fullBleed,
  hideMarketStatus = false,
}: {
  title: string;
  subtitle?: string;
  status?: MarketStatus | null;
  freshness?: DataFreshness;
  source?: string;
  fetchedAt?: string;
  actions?: ReactNode;
  children: ReactNode;
  fullBleed?: boolean;
  hideMarketStatus?: boolean;
}) {
  return (
    <div className={fullBleed ? "flex min-h-0 flex-1 flex-col" : "mx-auto w-full max-w-[1600px] space-y-5 p-4 sm:p-6"}>
      <header
        className={`flex flex-col gap-3 border-b pb-4 sm:flex-row sm:items-end sm:justify-between ${fullBleed ? "px-4 pt-4 sm:px-6" : ""}`}
        style={{ borderColor: "var(--hairline)" }}
      >
        <div className="min-w-0">
          <h1
            className="text-2xl font-semibold tracking-tight sm:text-[28px]"
            style={{ fontFamily: "var(--font-heading)", color: "var(--color-text)" }}
          >
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-1 max-w-3xl text-sm" style={{ color: "var(--ink-2)" }}>
              {subtitle}
            </p>
          ) : null}
          <div className="mt-3 flex flex-wrap items-center gap-3">
            {!hideMarketStatus ? {!hideMarketStatus ? <MarketStatusBadge status={status} /> : null} : null}
            {freshness ? (
              <DataFreshnessIndicator freshness={freshness} source={source} fetchedAt={fetchedAt} />
            ) : null}
          </div>
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
      </header>
      <div className={fullBleed ? "min-h-0 flex-1 overflow-auto px-4 pb-4 sm:px-6" : undefined}>
        {children}
      </div>
    </div>
  );
}

export function AnalyticalPanel({
  title,
  subtitle,
  actions,
  children,
  className = "",
  bodyClassName = "",
}: {
  title?: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section
      className={`flex min-h-0 flex-col overflow-hidden rounded-xl bg-surface ${className}`}
      style={{ border: "1px solid var(--hairline)" }}
    >
      {(title || actions) && (
        <div
          className="flex items-start justify-between gap-3 border-b px-4 py-3"
          style={{ borderColor: "var(--hairline)" }}
        >
          <div className="min-w-0">
            {title ? (
              <h2 className="text-sm font-semibold" style={{ color: "var(--color-text)" }}>
                {title}
              </h2>
            ) : null}
            {subtitle ? (
              <p className="mt-0.5 text-xs" style={{ color: "var(--ink-3)" }}>
                {subtitle}
              </p>
            ) : null}
          </div>
          {actions}
        </div>
      )}
      <div className={`min-h-0 flex-1 p-4 ${bodyClassName}`}>{children}</div>
    </section>
  );
}
