/**
 * Draws an array as a binary heap (M5.2): node i has children 2i+1 and 2i+2.
 * Nodes listed in `highlight` are marked (where your heap and the correct
 * heap differ). Values are also listed as text for screen readers.
 */
export function HeapView({ values, highlight = [], title }: { values: number[]; highlight?: number[]; title: string }) {
  const levels = Math.max(1, Math.floor(Math.log2(Math.max(1, values.length))) + 1);
  const W = 320;
  const LEVEL_H = 56;
  const R = 15;
  const pos = (i: number) => {
    const level = Math.floor(Math.log2(i + 1));
    const first = 2 ** level - 1;
    const slots = 2 ** level;
    return { x: ((i - first + 0.5) / slots) * W, y: 24 + level * LEVEL_H };
  };
  const marked = new Set(highlight);

  return (
    <figure className="rounded-lg border border-line bg-white p-2">
      <figcaption className="mb-1 text-sm font-semibold">{title}</figcaption>
      <svg viewBox={`0 0 ${W} ${24 + levels * LEVEL_H}`} className="w-full" role="img" aria-label={`${title}: ${values.join(", ")}`}>
        {values.map((_, i) =>
          [2 * i + 1, 2 * i + 2]
            .filter((c) => c < values.length)
            .map((c) => {
              const a = pos(i);
              const b = pos(c);
              return <line key={`${i}-${c}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#cbd5e1" />;
            }),
        )}
        {values.map((v, i) => {
          const p = pos(i);
          const hot = marked.has(i);
          return (
            <g key={i}>
              <circle cx={p.x} cy={p.y} r={R} fill={hot ? "#fde68a" : "#f8fafc"} stroke={hot ? "#d97706" : "#64748b"} strokeWidth={hot ? 2.5 : 1} />
              <text x={p.x} y={p.y + 4} textAnchor="middle" fontSize="12" fill="#0f172a">
                {v}
              </text>
            </g>
          );
        })}
      </svg>
      <p className="mt-1 font-mono text-xs text-muted">[{values.join(", ")}]</p>
    </figure>
  );
}
