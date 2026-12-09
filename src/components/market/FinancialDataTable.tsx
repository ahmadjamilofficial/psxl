import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { DEMO_ORG_ID, useAuth } from "@/lib/auth-context";

export type Column<T> = {
  key: string;
  label: string;
  align?: "left" | "right";
  sortValue?: (row: T) => string | number;
  render: (row: T) => React.ReactNode;
};

export function FinancialDataTable<T extends { id: string }>({
  rows,
  columns,
  initialSortKey,
  pageSize = 50,
}: {
  rows: T[];
  columns: Column<T>[];
  initialSortKey?: string;
  pageSize?: number;
}) {
  const [sortKey, setSortKey] = useState(initialSortKey ?? columns[0]?.key);
  const [asc, setAsc] = useState(false);
  const [page, setPage] = useState(0);

  const sorted = useMemo(() => {
    const col = columns.find((c) => c.key === sortKey);
    if (!col?.sortValue) return rows;
    const copy = [...rows];
    copy.sort((a, b) => {
      const av = col.sortValue!(a);
      const bv = col.sortValue!(b);
      if (typeof av === "number" && typeof bv === "number") return asc ? av - bv : bv - av;
      return asc ? String(av).localeCompare(String(bv)) : String(bv).localeCompare(String(av));
    });
    return copy;
  }, [rows, columns, sortKey, asc]);

  const pageCount = Math.max(1, Math.ceil(sorted.length / pageSize));
  const slice = sorted.slice(page * pageSize, page * pageSize + pageSize);

  return (
    <div className="overflow-hidden rounded-xl" style={{ border: "1px solid var(--hairline)" }}>
      <div className="overflow-auto">
        <table className="w-full min-w-[720px] border-collapse text-sm">
          <thead>
            <tr style={{ background: "var(--surface-sunken)" }}>
              {columns.map((c) => (
                <th
                  key={c.key}
                  className={`px-3 py-2 text-[11px] font-semibold uppercase tracking-wide ${c.align === "right" ? "text-right" : "text-left"}`}
                  style={{ color: "var(--ink-3)", borderBottom: "1px solid var(--hairline)" }}
                >
                  <button
                    type="button"
                    className="inline-flex items-center gap-1"
                    onClick={() => {
                      if (sortKey === c.key) setAsc((v) => !v);
                      else {
                        setSortKey(c.key);
                        setAsc(false);
                      }
                      setPage(0);
                    }}
                  >
                    {c.label}
                    {sortKey === c.key ? (asc ? " ↑" : " ↓") : ""}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {slice.map((row) => (
              <tr key={row.id} className="hover:bg-[var(--row-hover)]">
                {columns.map((c) => (
                  <td
                    key={c.key}
                    className={`px-3 py-2 ${c.align === "right" ? "tnum text-right" : ""}`}
                    style={{ borderBottom: "1px solid var(--hairline)", color: "var(--color-text)" }}
                  >
                    {c.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between px-3 py-2 text-xs" style={{ color: "var(--ink-3)" }}>
        <span>
          {sorted.length} rows · page {page + 1}/{pageCount}
        </span>
        <div className="flex gap-2">
          <button type="button" disabled={page === 0} onClick={() => setPage((p) => p - 1)} className="disabled:opacity-40">
            Prev
          </button>
          <button
            type="button"
            disabled={page >= pageCount - 1}
            onClick={() => setPage((p) => p + 1)}
            className="disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}

export function SymbolLink({ symbol }: { symbol: string }) {
  const { profile } = useAuth();
  if (profile?.org_id === DEMO_ORG_ID) {
    return (
      <a
        href={"/demo?view=company&symbol=" + encodeURIComponent(symbol)}
        className="font-semibold hover:underline"
        style={{ color: "var(--color-text)" }}
      >
        {symbol}
      </a>
    );
  }
  return (
    <Link
      to="/app/companies/$symbol"
      params={{ symbol }}
      className="font-semibold hover:underline"
      style={{ color: "var(--color-text)" }}
    >
      {symbol}
    </Link>
  );
}
