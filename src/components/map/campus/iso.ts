/** Isometric drawing helpers for the campus map (2:1 tiles, drawn in SVG). */

export const TW = 32; // half a tile's width in px
export const TH = 16; // half a tile's height in px

export interface Pt {
  x: number;
  y: number;
}

/** Grid position (gx, gy) to screen position. */
export const iso = (gx: number, gy: number): Pt => ({ x: (gx - gy) * TW, y: (gx + gy) * TH });

export const pts = (...p: Pt[]) => p.map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(" ");

export const up = (p: Pt, h: number): Pt => ({ x: p.x, y: p.y - h });

export const lerp = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/** The four corners of a square footprint of half-size `a` (grid units) around the origin. */
export function footprint(a: number) {
  return { n: iso(-a, -a), e: iso(a, -a), s: iso(a, a), w: iso(-a, a) };
}

/** Deterministic 0..1 noise for a grid cell, so scenery is the same on every render. */
export function noise(gx: number, gy: number, salt = 0): number {
  let h = (gx * 374761393 + gy * 668265263 + salt * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}
