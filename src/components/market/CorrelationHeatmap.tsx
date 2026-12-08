export function CorrelationHeatmap({
  labels,
  matrix,
}: {
  labels: string[];
  matrix: Array<Array<number | null>>;
}) {
  if (!labels.length) {
    return (
      <div className="flex h-64 items-center justify-center text-sm" style={{ color: "var(--ink-3)" }}>
        Select symbols with overlapping history to compute correlations.
      </div>
    );
  }

  const cell = (v: number | null) => {
    if (v == null) return "var(--surface-sunken)";
    if (v >= 0) return `color-mix(in srgb, var(--ok) ${Math.round(v * 70)}%, var(--surface))`;
    return `color-mix(in srgb, var(--bad) ${Math.round(Math.abs(v) * 70)}%, var(--surface))`;
  };

  return (
    <div className="overflow-auto">
      <table className="border-collapse text-[11px]">
        <thead>
          <tr>
            <th className="p-1" />
            {labels.map((l) => (
              <th key={l} className="p-1 font-semibold" style={{ color: "var(--ink-2)" }}>
                {l}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {labels.map((row, i) => (
            <tr key={row}>
              <th className="p-1 text-left font-semibold" style={{ color: "var(--ink-2)" }}>
                {row}
              </th>
              {labels.map((col, j) => {
                const v = matrix[i]?.[j] ?? null;
                return (
                  <td
                    key={col}
                    className="tnum h-10 w-10 text-center font-medium"
                    style={{ background: cell(v), color: "var(--color-text)", border: "1px solid var(--hairline)" }}
                    title={`${row} × ${col}: ${v == null ? "n/a" : v.toFixed(3)}`}
                  >
                    {v == null ? "—" : v.toFixed(2)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
