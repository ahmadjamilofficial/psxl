import { useNavigate } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { searchPsxCompanies } from "@/lib/market/psx-universe";

export function GlobalSymbolSearch() {
  const nav = useNavigate();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  const results = useMemo(() => (q.trim() ? searchPsxCompanies(q, 8) : []), [q]);

  return (
    <div ref={boxRef} className="relative min-w-0 flex-1 max-w-md">
      <label className="sr-only" htmlFor="psxl-symbol-search">
        Search PSX ticker
      </label>
      <div
        className="flex items-center gap-2 rounded-lg px-3 py-1.5"
        style={{ border: "1px solid var(--hairline)", background: "var(--surface-sunken)" }}
      >
        <Search size={14} style={{ color: "var(--ink-3)" }} />
        <input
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
                  void nav({ to: "/app/companies/$symbol", params: { symbol: c.symbol } });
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
