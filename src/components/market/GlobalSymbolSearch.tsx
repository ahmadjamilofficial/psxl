import { useNavigate } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { searchPsxCompanies } from "@/lib/market/psx-universe";
import { useMarketUniverseAnalytics } from "@/lib/market/hooks";

export function GlobalSymbolSearch() {
  const nav = useNavigate();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const universe = useMarketUniverseAnalytics();

  const results = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return [];
    const master = universe.data?.symbols ?? [];
    if (!master.length) return searchPsxCompanies(q, 8);
    return master
      .filter((item) => item.symbol.toLowerCase().includes(needle) || item.name.toLowerCase().includes(needle))
      .slice(0, 8);
  }, [q, universe.data?.symbols]);

  useEffect(() => {
    if (mobileOpen) inputRef.current?.focus();
  }, [mobileOpen]);

  return (
    <div ref={boxRef} className="relative min-w-0 md:flex-1 md:max-w-md">
      <label className="sr-only" htmlFor="psxl-symbol-search">
        Search PSX ticker
      </label>
      <button
        type="button"
        aria-label="Open symbol search"
        onClick={() => { setMobileOpen((value) => !value); setOpen(true); }}
        className="flex size-9 items-center justify-center rounded-lg md:hidden"
        style={{ border: "1px solid var(--hairline)", background: "var(--surface-sunken)", color: "var(--ink-2)" }}
      >
        <Search size={17} />
      </button>
      <div
        className={`items-center gap-2 rounded-lg px-3 py-1.5 ${mobileOpen ? "absolute right-0 top-11 z-50 flex w-[min(84vw,340px)] shadow-lg md:static md:w-auto md:shadow-none" : "hidden md:flex"}`}
        style={{ border: "1px solid var(--hairline)", background: "var(--surface-sunken)" }}
      >
        <Search size={14} style={{ color: "var(--ink-3)" }} />
        <input
          ref={inputRef}
          id="psxl-symbol-search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 180)}
          placeholder="Search PSX ticker…"
          className="min-w-0 flex-1 bg-transparent text-sm outline-none"
          style={{ color: "var(--color-text)" }}
        />
      </div>
      {open && results.length > 0 ? (
        <ul
          className="absolute z-50 mt-1 w-full overflow-hidden rounded-lg py-1"
          style={{
            background: "var(--surface)",
            border: "1px solid var(--hairline)",
            boxShadow: "var(--shadow-card)",
          }}
        >
          {results.map((c) => (
            <li key={c.symbol}>
              <button
                type="button"
                className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-[var(--row-hover)]"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setQ("");
                  setOpen(false);
                  setMobileOpen(false);
                  void nav({ to: "/app/market", search: { symbol: c.symbol } as never });
                }}
              >
                <span className="font-semibold">{c.symbol}</span>
                <span className="truncate text-xs" style={{ color: "var(--ink-3)" }}>
                  {c.name}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
