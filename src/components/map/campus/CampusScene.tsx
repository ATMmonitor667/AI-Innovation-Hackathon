"use client";

import type { ReactNode } from "react";
import { Building, NamePlate } from "./Building";
import { iso, noise, type Pt } from "./iso";
import { CAMPUS } from "./palette";
import { Bush, Flowers, Gate, Ground, Lamp, Tree } from "./Scenery";
import { layoutPlots, pathCells, PLOT_MARGIN, PLOT_SPACING, type CampusTopic, type Plot } from "./topic-state";

const center = (p: Plot): Pt => iso(p.gx + 0.5, p.gy + 0.5);

/** The isometric campus: island, footpath, scenery and one building per topic, painted back to front. */
export function CampusScene({
  topics,
  selectedId,
  nextId,
  reduceMotion,
  onSelect,
}: {
  topics: CampusTopic[];
  selectedId: string | null;
  nextId?: string;
  reduceMotion: boolean;
  onSelect: (id: string) => void;
}) {
  const perRow = topics.length > 12 ? 4 : 3;
  const plots = layoutPlots(topics.length, perRow);
  const span = (n: number) => PLOT_MARGIN + (n - 1) * PLOT_SPACING + PLOT_MARGIN + 1;
  const cols = span(perRow);
  const rows = Math.max(cols - 2, span(Math.ceil(topics.length / perRow)));

  // Footpath: from the gate at the island's edge, through every building in order.
  const entry: Plot = { gx: plots[0]?.gx ?? PLOT_MARGIN, gy: -1 };
  const route: Plot[] = [entry, ...plots];
  const walk: Plot[] = [];
  route.forEach((p, i) => {
    if (i === 0) return walk.push(p);
    walk.push(...pathCells(route[i - 1], p), p);
  });
  const taken = new Set(walk.map((c) => `${c.gx},${c.gy}`));
  const nearPlot = (gx: number, gy: number) => plots.some((p) => Math.abs(p.gx - gx) <= 1 && Math.abs(p.gy - gy) <= 1);

  /** Corner points of the route, for drawing it as one smooth line. */
  const routePts: Pt[] = [];
  route.forEach((p, i) => {
    if (i > 0) {
      const prev = route[i - 1];
      if (prev.gx !== p.gx && prev.gy !== p.gy) routePts.push(center({ gx: p.gx, gy: prev.gy }));
    }
    routePts.push(i === 0 ? iso(p.gx + 0.5, 0) : center(p));
  });
  const line = (ps: Pt[]) => ps.map((p, i) => `${i ? "L" : "M"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");

  /** One path segment per building, leading into it, so it can glow by progress. */
  const segments = plots.map((p, i) => {
    const prev = i === 0 ? { gx: entry.gx, gy: 0 } : plots[i - 1];
    const a = i === 0 ? iso(prev.gx + 0.5, 0) : center(prev);
    const mid = prev.gx !== p.gx && prev.gy !== p.gy ? [center({ gx: p.gx, gy: prev.gy })] : [];
    return { d: line([a, ...mid, center(p)]), into: topics[i] };
  });

  // Everything that stands up is depth-sorted (by gx + gy) so nearer things cover farther ones.
  const items: { depth: number; key: string; node: ReactNode }[] = [];
  for (let gx = 0; gx < cols; gx++)
    for (let gy = 0; gy < rows; gy++) {
      if (taken.has(`${gx},${gy}`) || nearPlot(gx, gy)) continue;
      const r = noise(gx, gy);
      const at = iso(gx + 0.5, gy + 0.5);
      const v = Math.floor(noise(gx, gy, 5) * 4);
      if (r < 0.26) items.push({ depth: gx + gy + 0.5, key: `t${gx}-${gy}`, node: <Tree at={at} size={0.85 + noise(gx, gy, 9) * 0.35} variant={v} /> });
      else if (r < 0.36) items.push({ depth: gx + gy + 0.5, key: `b${gx}-${gy}`, node: <Bush at={at} variant={v} /> });
      else if (r < 0.46) items.push({ depth: gx + gy, key: `f${gx}-${gy}`, node: <Flowers at={at} variant={v} /> });
    }
  plots.forEach((p, i) => {
    if (i % 2 === 1) items.push({ depth: p.gx + p.gy + 2.5, key: `lamp${i}`, node: <Lamp at={iso(p.gx + 2.1, p.gy + 0.4)} /> });
    const ct = topics[i];
    items.push({
      depth: p.gx + p.gy + 1,
      key: ct.topic.id,
      node: <Building ct={ct} at={center(p)} selected={selectedId === ct.topic.id} isNext={nextId === ct.topic.id} appear={i} reduceMotion={reduceMotion} onSelect={() => onSelect(ct.topic.id)} />,
    });
  });
  items.push({ depth: entry.gx + 0.5, key: "gate", node: <Gate at={iso(entry.gx + 0.5, 0.45)} /> });
  items.sort((a, b) => a.depth - b.depth);

  const left = iso(0, rows).x - 30;
  const right = iso(cols, 0).x + 30;
  const top = iso(0, 0).y - 115;
  const bottom = iso(cols, rows).y + 90;

  return (
    <svg viewBox={`${left} ${top} ${right - left} ${bottom - top}`} className="block h-auto w-full" role="group" aria-label="Campus map of your course. Each building is a topic.">
      <defs>
        <filter id="campus-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="10" />
        </filter>
      </defs>
      <Ground cols={cols} rows={rows} />
      <g aria-hidden>
        <path d={line(routePts)} fill="none" stroke={CAMPUS.path} strokeWidth={18} strokeLinecap="round" strokeLinejoin="round" opacity={0.95} />
        {segments.map((s) => {
          const done = s.into.score !== undefined;
          const next = s.into.topic.id === nextId;
          if (!done && !next) return null;
          return <path key={s.into.topic.id} d={s.d} fill="none" stroke={next ? CAMPUS.lavender : CAMPUS.window} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" opacity={0.5} filter="url(#campus-glow)" />;
        })}
        <path d={line(routePts)} fill="none" stroke={CAMPUS.pathDot} strokeWidth={3.5} strokeLinecap="round" strokeDasharray="0.5 11" opacity={0.9} />
        {segments
          .filter((s) => s.into.topic.id === nextId)
          .map((s) => (
            <path key="flow" d={s.d} fill="none" stroke={CAMPUS.lavender} strokeWidth={3.5} strokeLinecap="round" strokeDasharray="0.5 11" className={reduceMotion ? undefined : "campus-flow"} />
          ))}
      </g>
      {items.map((it) => (
        <g key={it.key}>{it.node}</g>
      ))}
      {/* Name plates sit above the buildings so they are never hidden. */}
      <g>
        {plots.map((p, i) => (
          <NamePlate key={topics[i].topic.id} ct={topics[i]} at={center(p)} onSelect={() => onSelect(topics[i].topic.id)} />
        ))}
      </g>
    </svg>
  );
}
