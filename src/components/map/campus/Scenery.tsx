import { iso, noise, pts, type Pt } from "./iso";
import { CAMPUS } from "./palette";

/** The floating island the campus sits on: a grass top and two soil sides. */
export function Ground({ cols, rows }: { cols: number; rows: number }) {
  const n = iso(0, 0);
  const e = iso(cols, 0);
  const s = iso(cols, rows);
  const w = iso(0, rows);
  const d = 26;
  const down = (p: Pt) => ({ x: p.x, y: p.y + d });
  const tufts = [];
  for (let gx = 0; gx < cols; gx++)
    for (let gy = 0; gy < rows; gy++)
      if (noise(gx, gy, 3) < 0.28) {
        const c = iso(gx + 0.5, gy + 0.5);
        tufts.push(<polygon key={`${gx}-${gy}`} points={pts({ x: c.x, y: c.y - 8 }, { x: c.x + 16, y: c.y }, { x: c.x, y: c.y + 8 }, { x: c.x - 16, y: c.y })} fill={CAMPUS.grassLight} opacity={0.45} />);
      }
  return (
    <g aria-hidden>
      <ellipse cx={(w.x + e.x) / 2} cy={s.y + d + 30} rx={(e.x - w.x) / 2.2} ry={26} fill="#000" opacity={0.35} filter="url(#campus-glow)" />
      <polygon points={pts(w, s, down(s), down(w))} fill={CAMPUS.soil} />
      <polygon points={pts(s, e, down(e), down(s))} fill={CAMPUS.soilDark} />
      <polygon points={pts(n, e, s, w)} fill={CAMPUS.grass} />
      <polyline points={pts(w, s, e)} fill="none" stroke={CAMPUS.grassEdge} strokeWidth={3} />
      {tufts}
    </g>
  );
}

export function Tree({ at, size = 1, variant = 0 }: { at: Pt; size?: number; variant?: number }) {
  const leaf = CAMPUS.leaf[variant % CAMPUS.leaf.length];
  const leaf2 = CAMPUS.leaf[(variant + 1) % CAMPUS.leaf.length];
  const k = size;
  return (
    <g transform={`translate(${at.x} ${at.y}) scale(${k})`} aria-hidden>
      <ellipse cx={4} cy={2} rx={13} ry={6} fill="#000" opacity={0.18} />
      <rect x={-2} y={-14} width={4} height={15} fill={CAMPUS.trunk} />
      {variant % 2 === 0 ? (
        <>
          <circle cx={0} cy={-24} r={12} fill={leaf} />
          <circle cx={-6} cy={-18} r={8} fill={leaf2} />
          <circle cx={5} cy={-30} r={6} fill={leaf2} opacity={0.8} />
        </>
      ) : (
        <>
          <polygon points="0,-46 13,-14 -13,-14" fill={leaf} />
          <polygon points="0,-46 13,-14 0,-14" fill="#000" opacity={0.12} />
        </>
      )}
    </g>
  );
}

export function Bush({ at, variant = 0 }: { at: Pt; variant?: number }) {
  return (
    <g transform={`translate(${at.x} ${at.y})`} aria-hidden>
      <ellipse cx={0} cy={-4} rx={9} ry={6} fill={CAMPUS.leaf[(variant + 2) % CAMPUS.leaf.length]} />
      <ellipse cx={6} cy={-2} rx={6} ry={4} fill={CAMPUS.leaf[variant % CAMPUS.leaf.length]} />
    </g>
  );
}

const PETALS = ["#e9c6d6", "#f1e3a8", "#cfc3ee", "#f5f1e8"];

export function Flowers({ at, variant = 0 }: { at: Pt; variant?: number }) {
  return (
    <g transform={`translate(${at.x} ${at.y})`} aria-hidden>
      {[-8, -2, 5, 10].map((dx, i) => (
        <circle key={dx} cx={dx} cy={(i % 2) * 3 - 2} r={1.8} fill={PETALS[(variant + i) % PETALS.length]} />
      ))}
    </g>
  );
}

export function Lamp({ at }: { at: Pt }) {
  return (
    <g transform={`translate(${at.x} ${at.y})`} aria-hidden>
      <circle cx={0} cy={-22} r={10} fill={CAMPUS.window} opacity={0.18} filter="url(#campus-glow)" />
      <rect x={-1} y={-20} width={2} height={20} fill="#3b3a40" />
      <circle cx={0} cy={-22} r={3} fill={CAMPUS.window} />
    </g>
  );
}

/** An arch where the path enters the campus. */
export function Gate({ at }: { at: Pt }) {
  return (
    <g transform={`translate(${at.x} ${at.y})`} aria-hidden>
      <rect x={-22} y={-34} width={6} height={34} fill={CAMPUS.wallShade} />
      <rect x={16} y={-34} width={6} height={34} fill={CAMPUS.wallShade} />
      <path d="M -24 -32 Q 0 -50 24 -32 L 24 -38 Q 0 -56 -24 -38 Z" fill={CAMPUS.wallLight} />
      <text x={0} y={-38} textAnchor="middle" fontSize={7.5} fontWeight={700} fill="#4b4236">
        START
      </text>
    </g>
  );
}
