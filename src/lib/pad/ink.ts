/**
 * Ink geometry for the ruled pad (M1.1). Pure functions, so they are tested
 * without a canvas. A point is [x, y, pressure], in pad pixels.
 */
export type Point = [number, number, number];
export type Stroke = Point[];

export interface Ruling {
  /** Height of one ruled line in px. */
  rowHeight: number;
  /** Space above the first line in px. */
  top: number;
  rows: number;
}

/**
 * The 0-based row a stroke belongs to: the row its vertical middle falls on.
 * The middle of the bounding box, not the first point, so a tall ∫ or a
 * limit written slightly above the line still lands on its own row.
 */
export function rowForStroke(stroke: Stroke, ruling: Ruling): number {
  if (stroke.length === 0) return 0;
  let min = Infinity;
  let max = -Infinity;
  for (const [, y] of stroke) {
    min = Math.min(min, y);
    max = Math.max(max, y);
  }
  const middle = (min + max) / 2;
  const row = Math.floor((middle - ruling.top) / ruling.rowHeight);
  return Math.min(ruling.rows - 1, Math.max(0, row));
}

/**
 * Palm rejection: while a pen is in use, touches are ignored; a touch that is
 * much larger than a fingertip is ignored too.
 */
export function acceptPointer(e: { pointerType: string; width?: number; height?: number }, penSeen: boolean): boolean {
  if (e.pointerType === "pen" || e.pointerType === "mouse") return true;
  if (penSeen) return false;
  const size = Math.max(e.width ?? 0, e.height ?? 0);
  return size < 40;
}

export interface InkState {
  /** Strokes per row, in drawing order. */
  strokes: Map<number, Stroke[]>;
  /** Undo history: the row each stroke went to, newest last. */
  history: number[];
}

export function emptyInk(): InkState {
  return { strokes: new Map(), history: [] };
}

export function addStroke(state: InkState, stroke: Stroke, ruling: Ruling): { state: InkState; row: number } {
  const row = rowForStroke(stroke, ruling);
  const strokes = new Map(state.strokes);
  strokes.set(row, [...(strokes.get(row) ?? []), stroke]);
  return { state: { strokes, history: [...state.history, row] }, row };
}

/** Removes the newest stroke. Returns the row it came from, or undefined if there was nothing to undo. */
export function undoStroke(state: InkState): { state: InkState; row?: number } {
  const row = state.history.at(-1);
  if (row === undefined) return { state };
  const strokes = new Map(state.strokes);
  const rowStrokes = (strokes.get(row) ?? []).slice(0, -1);
  if (rowStrokes.length) strokes.set(row, rowStrokes);
  else strokes.delete(row);
  return { state: { strokes, history: state.history.slice(0, -1) }, row };
}

export function clearRow(state: InkState, row: number): InkState {
  const strokes = new Map(state.strokes);
  strokes.delete(row);
  return { strokes, history: state.history.filter((r) => r !== row) };
}

/** Rows below `row` move down by one (insert a line). */
export function shiftRowsDown(state: InkState, fromRow: number): InkState {
  const strokes = new Map<number, Stroke[]>();
  for (const [r, s] of state.strokes) strokes.set(r >= fromRow ? r + 1 : r, s);
  return { strokes, history: state.history.map((r) => (r >= fromRow ? r + 1 : r)) };
}

/** Strokes of one row, shifted so the row's top is y = 0 (what the recognizer gets). */
export function rowStrokesLocal(state: InkState, row: number, ruling: Ruling): Stroke[] {
  const offset = ruling.top + row * ruling.rowHeight;
  return (state.strokes.get(row) ?? []).map((s) => s.map(([x, y, p]) => [x, y - offset, p] as Point));
}
