import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";

type CompanyTab = { symbol: string; name: string };
const STORAGE_KEY = "psxl.company-catalog-tabs";
const CHANGE_EVENT = "psxl:company-catalog-tabs";

function readTabs(): CompanyTab[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((item): item is CompanyTab =>
          item && typeof item.symbol === "string" && typeof item.name === "string",
        ).slice(0, 8)
      : [];
  } catch {
    return [];
  }
}

function writeTabs(tabs: CompanyTab[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(tabs));
    window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch {
    // Catalog navigation remains available when storage is disabled.
  }
}

export function rememberCompanyTab(symbol: string, name: string) {
  if (typeof window === "undefined") return;
  const normalized = symbol.trim().toUpperCase();
  if (!normalized) return;
  const tabs = readTabs().filter((tab) => tab.symbol !== normalized);
  writeTabs([{ symbol: normalized, name: name.trim() || normalized }, ...tabs].slice(0, 8));
}

export function CompanyCatalogTabs({
  activeSymbol,
  activeName,
}: {
  activeSymbol?: string;
  activeName?: string;
}) {
  const [tabs, setTabs] = useState<CompanyTab[]>([]);

  useEffect(() => {
    const sync = () => setTabs(readTabs());
    sync();
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener("storage", sync);
    if (activeSymbol) rememberCompanyTab(activeSymbol, activeName ?? activeSymbol);
    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [activeSymbol, activeName]);

  const closeTab = (symbol: string) => writeTabs(readTabs().filter((tab) => tab.symbol !== symbol));

  if (!tabs.length) return null;
  return (
    <nav aria-label="Open company catalog tabs" className="flex min-w-0 items-center gap-1 overflow-x-auto border-b pb-2" style={{ borderColor: "var(--hairline)" }}>
      <span className="mr-2 shrink-0 text-[10px] font-semibold uppercase tracking-wider" style={{ color: "var(--ink-3)" }}>Open</span>
      {tabs.map((tab) => (
        <div key={tab.symbol} className="inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-1" style={{ borderColor: "var(--hairline)", background: activeSymbol === tab.symbol ? "var(--surface-sunken)" : "transparent" }}>
          <Link
            to="/app/companies/$symbol"
            params={{ symbol: tab.symbol }}
            onClick={() => rememberCompanyTab(tab.symbol, tab.name)}
            className="max-w-36 truncate text-xs font-medium"
            style={{ color: activeSymbol === tab.symbol ? "var(--color-text)" : "var(--ink-2)" }}
          >
            {tab.symbol}
          </Link>
          <button type="button" aria-label={`Close ${tab.symbol} tab`} title={`Close ${tab.symbol}`} onClick={() => closeTab(tab.symbol)} className="inline-flex size-4 items-center justify-center rounded" style={{ color: "var(--ink-3)" }}>
            ×
          </button>
        </div>
      ))}
    </nav>
  );
}
