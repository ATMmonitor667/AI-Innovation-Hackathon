"use client";

import { getStroke } from "perfect-freehand";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { VerdictStatus } from "@/lib/contracts";
import type { SessionBus } from "@/lib/session/bus";
import {
  acceptPointer,
  addStroke,
  clearRow,
  emptyInk,
  rowForStroke,
  rowStrokesLocal,
  shiftRowsDown,
  undoStroke,
  type InkState,
  type Ruling,
  type Stroke,
} from "@/lib/pad/ink";
import { PadController, type CheckFn, type PadRow } from "@/lib/pad/pad-controller";
import { RecognizerUnavailable, recognizeRow } from "@/lib/pad/recognizer";
import { MathField } from "./MathField";
import { Tex } from "./Tex";

/**
 * The ruled pad (M1.1, M2.1, M2.2, M3.2, M4.2). One row is one step. Each row
 * is handwritten (read after a 1-second pause, then confirmed or fixed) or
 * typed. Labels show a word and an icon; a screen reader hears each check
 * result once. In a Test there are no labels and no Check button.
 */
const ROW_H = 88;
const NUM_W = 40;
const READ_DELAY_MS = 1000;
const TYPING_EVENT_MS = 500;

const LABELS: Record<VerdictStatus, { icon: string; word: string; tone: string }> = {
  verified: { icon: "✓", word: "Checked", tone: "text-emerald-700 bg-emerald-50 border-emerald-200" },
  "needs-revision": { icon: "✗", word: "Take another look", tone: "text-amber-800 bg-amber-50 border-amber-200" },
  incomplete: { icon: "…", word: "Unfinished", tone: "text-slate-700 bg-slate-50 border-slate-200" },
  unsupported: { icon: "?", word: "Can't check this form yet", tone: "text-slate-700 bg-slate-50 border-slate-200" },
  "cant-read": { icon: "?", word: "Confirm the reading first", tone: "text-slate-700 bg-slate-50 border-slate-200" },
};

type RowMode = "ink" | "typed";

const PHONE = "(max-width: 640px)";
function subscribePhone(fn: () => void) {
  const mq = window.matchMedia(PHONE);
  mq.addEventListener("change", fn);
  return () => mq.removeEventListener("change", fn);
}

function strokePath(stroke: Stroke): Path2D {
  const outline = getStroke(stroke, { size: 3.2, thinning: 0.55, smoothing: 0.5, streamline: 0.4, simulatePressure: stroke.every(([, , p]) => p === 0.5) });
  const path = new Path2D();
  outline.forEach(([x, y], i) => (i === 0 ? path.moveTo(x, y) : path.lineTo(x, y)));
  path.closePath();
  return path;
}

export function MathPad({
  bus,
  problemLatex,
  mode = "practice",
  rows: rowCount = 6,
  check,
  idPrefix,
  onReady,
}: {
  bus: SessionBus;
  problemLatex: string;
  mode?: "practice" | "test";
  rows?: number;
  check?: CheckFn;
  /** Prefix for line IDs (e.g. the problem ID), so lines in the session log stay distinct. */
  idPrefix?: string;
  /** Hands the controller to the parent (the Test collects answer lines from it). */
  onReady?: (pad: PadController) => void;
}) {
  const pad = useMemo(
    () => new PadController({ bus, problemLatex, rows: rowCount, check, showLabels: mode !== "test", idPrefix }),
    [bus, problemLatex, rowCount, check, mode, idPrefix],
  );
  const rows = useSyncExternalStore(pad.subscribe, pad.getRows, pad.getRows);
  useEffect(() => onReady?.(pad), [pad, onReady]);

  const [modes, setModes] = useState<Record<string, RowMode>>({});
  // Phones open in typed mode (M3.2); the student can switch either way.
  const isPhone = useSyncExternalStore(subscribePhone, () => window.matchMedia(PHONE).matches, () => false);
  const [chosenMode, setDefaultMode] = useState<RowMode | null>(null);
  const defaultMode: RowMode = chosenMode ?? (isPhone ? "typed" : "ink");
  const [ink, setInk] = useState<InkState>(emptyInk);
  const [reading, setReading] = useState<Record<string, "reading" | "error">>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [mouseOffer, setMouseOffer] = useState(false);
  const [announce, setAnnounce] = useState("");
  const [scratch, setScratch] = useState("");

  const modeOf = useCallback((id: string): RowMode => modes[id] ?? defaultMode, [modes, defaultMode]);
  const setMode = (id: string, m: RowMode) => setModes((prev) => ({ ...prev, [id]: m }));

  // ---------- ink ----------
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const current = useRef<Stroke | null>(null);
  const penSeen = useRef(false);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const [width, setWidth] = useState(0);
  const ruling: Ruling = useMemo(() => ({ rowHeight: ROW_H, top: 0, rows: rows.length }), [rows.length]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const h = rows.length * ROW_H;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(h * dpr);
    const g = canvas.getContext("2d");
    if (!g) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, width, h);
    g.strokeStyle = "#dbe3ef";
    g.lineWidth = 1;
    for (let r = 1; r <= rows.length; r++) {
      g.beginPath();
      g.moveTo(0, r * ROW_H - 0.5);
      g.lineTo(width, r * ROW_H - 0.5);
      g.stroke();
    }
    g.fillStyle = "#1e293b";
    for (const strokes of ink.strokes.values()) for (const s of strokes) g.fill(strokePath(s));
    if (current.current) g.fill(strokePath(current.current));
  }, [ink, rows.length, width]);

  useEffect(draw, [draw]);

  const readRow = useCallback(
    async (rowIndex: number, state: InkState) => {
      const row = pad.getRows()[rowIndex];
      if (!row) return;
      const strokes = rowStrokesLocal(state, rowIndex, ruling);
      if (strokes.length === 0) {
        pad.setTyped(row.id, "");
        return;
      }
      setReading((p) => ({ ...p, [row.id]: "reading" }));
      try {
        const r = await recognizeRow(strokes);
        pad.setReading(row.id, r.latex, r.confidence, strokes);
        setReading((p) => {
          const { [row.id]: _done, ...rest } = p;
          return rest;
        });
      } catch (err) {
        setReading((p) => ({ ...p, [row.id]: "error" }));
        if (err instanceof RecognizerUnavailable) {
          setNotice(err.message);
          setDefaultMode("typed");
        }
      }
    },
    [pad, ruling],
  );

  const scheduleRead = (rowIndex: number, state: InkState) => {
    const t = timers.current.get(rowIndex);
    if (t) clearTimeout(t);
    timers.current.set(rowIndex, setTimeout(() => readRow(rowIndex, state), READ_DELAY_MS));
  };

  useEffect(() => {
    const all = timers.current;
    return () => all.forEach(clearTimeout);
  }, []);

  const point = (e: React.PointerEvent<HTMLCanvasElement>): [number, number, number] => {
    const rect = e.currentTarget.getBoundingClientRect();
    return [e.clientX - rect.left, e.clientY - rect.top, e.pointerType === "pen" ? e.pressure : 0.5];
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === "pen") penSeen.current = true;
    if (!acceptPointer(e, penSeen.current)) return;
    const p = point(e);
    const row = pad.getRows()[Math.min(rows.length - 1, Math.floor(p[1] / ROW_H))];
    if (!row || modeOf(row.id) !== "ink") return;
    if (e.pointerType === "mouse" && !mouseOffer) setMouseOffer(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    current.current = [p];
    pad.penDown();
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!current.current) return;
    current.current.push(point(e));
    draw();
  };

  const onPointerUp = () => {
    const stroke = current.current;
    current.current = null;
    if (!stroke) return;
    pad.penUp();
    if (stroke.length < 2) stroke.push([stroke[0][0] + 0.5, stroke[0][1] + 0.5, stroke[0][2]]);
    const { state, row } = addStroke(ink, stroke, ruling);
    setInk(state);
    scheduleRead(row, state);
  };

  const undo = () => {
    const { state, row } = undoStroke(ink);
    setInk(state);
    if (row !== undefined) scheduleRead(row, state);
  };

  // ---------- rows ----------
  const lastTyping = useRef(0);
  const typing = () => {
    const now = Date.now();
    if (now - lastTyping.current > TYPING_EVENT_MS) {
      lastTyping.current = now;
      bus.emit("typing", {});
    }
  };

  const onTyped = (row: PadRow, latex: string) => {
    if (row.source === "ink" && !row.confirmed) pad.confirm(row.id, latex);
    else pad.setTyped(row.id, latex);
    pad.ensureSpareRow();
  };

  const runCheck = (row: PadRow) => {
    const result = pad.checkRow(row.id);
    const status: VerdictStatus | undefined = result?.status ?? (row.latex && !row.confirmed ? "cant-read" : undefined);
    if (status) setAnnounce(`Line ${row.row}: ${LABELS[status].word}.`);
  };

  const insertBelow = (row: PadRow, index: number) => {
    pad.insertRowAfter(row.id);
    setInk((s) => shiftRowsDown(s, index + 1));
  };

  const clearInkRow = (row: PadRow, index: number) => {
    const state = clearRow(ink, index);
    setInk(state);
    pad.setTyped(row.id, "");
  };

  const hasInk = rows.some((r) => modeOf(r.id) === "ink");

  return (
    <section aria-label="Work pad" className="study-surface p-3">
      <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted">One step per line.</span>
        {hasInk && (
          <button type="button" onClick={undo} className="min-h-11 rounded-md border border-line px-3">
            Undo stroke
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            setDefaultMode(defaultMode === "ink" ? "typed" : "ink");
            setModes({});
          }}
          className="min-h-11 rounded-md border border-line px-3"
        >
          {defaultMode === "ink" ? "Type all lines" : "Write by hand"}
        </button>
      </div>
      {notice && <p className="mb-2 rounded-md bg-amber-50 p-2 text-sm text-amber-900">{notice}</p>}
      {mouseOffer && defaultMode === "ink" && (
        <p className="mb-2 flex items-center gap-2 rounded-md bg-sky-50 p-2 text-sm text-sky-900">
          Using a mouse? Typing is usually easier.
          <button type="button" className="min-h-11 rounded-md border border-sky-300 px-3" onClick={() => (setDefaultMode("typed"), setModes({}), setMouseOffer(false))}>
            Type instead
          </button>
        </p>
      )}

      <div className="relative" ref={wrapRef} style={{ height: rows.length * ROW_H }}>
        <canvas
          ref={canvasRef}
          className="absolute inset-0 touch-none"
          style={{ width: "100%", height: rows.length * ROW_H }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          aria-hidden
        />
        {rows.map((row, i) => {
          const m = modeOf(row.id);
          const label = row.status && mode !== "test" ? LABELS[row.status] : undefined;
          return (
            <div key={row.id} className="absolute inset-x-0 flex items-center gap-2 pr-1" style={{ top: i * ROW_H, height: ROW_H, pointerEvents: "none" }}>
              <span className="shrink-0 text-right text-xs text-muted" style={{ width: NUM_W }}>
                {row.row}
              </span>
              <div className="min-w-0 flex-1" style={{ pointerEvents: m === "typed" ? "auto" : "none" }}>
                {m === "typed" && (
                  <MathField label={`Line ${row.row}`} value={row.latex} onChange={(l) => onTyped(row, l)} onTyping={typing} onEnter={() => mode !== "test" && runCheck(row)} />
                )}
              </div>
              <div className="flex w-[19rem] shrink-0 flex-col items-end gap-1 text-sm" style={{ pointerEvents: "auto" }}>
                {m === "ink" && row.latex && (
                  <div className="flex max-w-full items-center gap-2">
                    <span className="truncate rounded bg-surface px-2 py-1" title="How this line was read">
                      <Tex latex={row.latex} />
                    </span>
                    {!row.confirmed && (
                      <>
                        <button type="button" className="min-h-11 rounded-md border border-line px-2" onClick={() => pad.confirm(row.id)}>
                          Yes
                        </button>
                        <button type="button" className="min-h-11 rounded-md border border-line px-2" onClick={() => setMode(row.id, "typed")}>
                          Fix
                        </button>
                      </>
                    )}
                  </div>
                )}
                {m === "ink" && reading[row.id] === "reading" && <span className="text-muted">Reading…</span>}
                {m === "ink" && reading[row.id] === "error" && <span className="text-amber-800">Couldn&apos;t read this line.</span>}
                <div className="flex items-center gap-1">
                  {label && (
                    <span key={label.word} className={`study-enter rounded-md border px-2 py-1 ${label.tone}`}>
                      <span aria-hidden>{label.icon}</span> {label.word}
                    </span>
                  )}
                  {mode !== "test" && row.latex && (
                    <button type="button" className="min-h-11 rounded-md bg-ink px-3 text-white" onClick={() => runCheck(row)}>
                      Check this step
                    </button>
                  )}
                  <details className="relative">
                    <summary className="flex min-h-11 min-w-11 cursor-pointer list-none items-center justify-center rounded-md border border-line" aria-label={`More for line ${row.row}`}>
                      ⋯
                    </summary>
                    <div className="absolute right-0 z-10 mt-1 flex w-44 flex-col rounded-md border border-line bg-white p-1 shadow">
                      <button type="button" className="min-h-11 rounded px-2 text-left hover:bg-surface" onClick={() => setMode(row.id, m === "ink" ? "typed" : "ink")}>
                        {m === "ink" ? "Type instead" : "Write by hand"}
                      </button>
                      <button type="button" className="min-h-11 rounded px-2 text-left hover:bg-surface" onClick={() => insertBelow(row, i)}>
                        Insert a line below
                      </button>
                      {m === "ink" && (
                        <button type="button" className="min-h-11 rounded px-2 text-left hover:bg-surface" onClick={() => clearInkRow(row, i)}>
                          Clear this line
                        </button>
                      )}
                    </div>
                  </details>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <label className="mt-3 block text-sm text-muted">
        Scratch margin (not checked)
        <textarea value={scratch} onChange={(e) => setScratch(e.target.value)} rows={2} className="mt-1 block w-full rounded-md border border-line p-2 text-ink" />
      </label>
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
    </section>
  );
}

/** For tests and the Test screen: which row a pointer y falls on. */
export const rowAt = (y: number, rows: number) => rowForStroke([[0, y, 0.5]], { rowHeight: ROW_H, top: 0, rows });
