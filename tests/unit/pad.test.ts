import { describe, expect, it } from "vitest";
import type { SessionEvent } from "@/lib/contracts";
import { createBus } from "@/lib/session/bus";
import { acceptPointer, addStroke, emptyInk, rowForStroke, rowStrokesLocal, shiftRowsDown, undoStroke, type Ruling, type Stroke } from "@/lib/pad/ink";
import { PadController } from "@/lib/pad/pad-controller";

const RULING: Ruling = { rowHeight: 80, top: 20, rows: 6 };
const line = (y0: number, y1: number): Stroke => [[10, y0, 0.5], [40, (y0 + y1) / 2, 0.5], [70, y1, 0.5]];

describe("ink canvas geometry (M1.1)", () => {
  it("strokes on 3 lines land on the right lines", () => {
    expect(rowForStroke(line(30, 90), RULING)).toBe(0);
    expect(rowForStroke(line(110, 170), RULING)).toBe(1);
    expect(rowForStroke(line(200, 250), RULING)).toBe(2);
  });

  it("a tall integral sign or a limit above the line goes by its middle", () => {
    expect(rowForStroke(line(85, 185), RULING)).toBe(1); // middle 135
    expect(rowForStroke(line(102, 112), RULING)).toBe(1); // small upper limit near the top of row 2
  });

  it("clamps strokes outside the ruled area", () => {
    expect(rowForStroke(line(-50, -10), RULING)).toBe(0);
    expect(rowForStroke(line(900, 950), RULING)).toBe(5);
  });

  it("undo removes strokes one at a time, newest first", () => {
    let s = emptyInk();
    s = addStroke(s, line(30, 90), RULING).state;
    s = addStroke(s, line(110, 170), RULING).state;
    s = addStroke(s, line(30, 60), RULING).state;
    const u = undoStroke(s);
    expect(u.row).toBe(0);
    expect(u.state.strokes.get(0)).toHaveLength(1);
    expect(undoStroke(undoStroke(u.state).state).state.strokes.size).toBe(0);
    expect(undoStroke(emptyInk()).row).toBeUndefined();
  });

  it("gives the recognizer row-local coordinates, and shifts rows on insert", () => {
    const s = addStroke(emptyInk(), line(110, 170), RULING).state;
    expect(rowStrokesLocal(s, 1, RULING)[0][0][1]).toBe(10);
    expect([...shiftRowsDown(s, 1).strokes.keys()]).toEqual([2]);
  });

  it("palm rejection ignores touches once a pen is used, and big contact areas", () => {
    expect(acceptPointer({ pointerType: "pen" }, false)).toBe(true);
    expect(acceptPointer({ pointerType: "touch", width: 10, height: 10 }, false)).toBe(true);
    expect(acceptPointer({ pointerType: "touch", width: 10, height: 10 }, true)).toBe(false);
    expect(acceptPointer({ pointerType: "touch", width: 80, height: 60 }, false)).toBe(false);
  });
});

function setup() {
  const bus = createBus("pad");
  const log: SessionEvent[] = [];
  bus.subscribe("*", (e) => log.push(e));
  const pad = new PadController({ bus, problemLatex: "\\int x e^{2x}\\,dx", rows: 4 });
  const ids = () => pad.getRows().map((r) => r.id);
  return { pad, log, ids, types: () => log.map((e) => e.type) };
}

describe("typed pad rows (M2.1)", () => {
  it("typed lines check against the checker, with the rows above as context", () => {
    const { pad, ids } = setup();
    const [a, b, c, d] = ids();
    pad.setTyped(a, "u = x,\\ dv = e^{2x}\\,dx");
    pad.setTyped(b, "du = dx,\\ v = 2e^{2x}");
    pad.setTyped(c, "= \\tfrac12 x e^{2x} - \\int \\tfrac12 e^{2x}\\,dx");
    expect(pad.checkRow(a)?.status).toBe("verified");
    expect(pad.checkRow(b)).toMatchObject({ status: "needs-revision", reasonCode: "ibp_v" });
    expect(pad.checkRow(c)?.status).toBe("verified");
    pad.setTyped(d, "= \\tfrac12 x e^{2x} - \\tfrac14 e^{2x} + C");
    expect(pad.checkRow(d)?.status).toBe("verified");
  });

  it("editing a line clears its label and every label below it", () => {
    const { pad, ids } = setup();
    const [a, b, c] = ids();
    pad.setTyped(a, "u = x,\\ dv = e^{2x}\\,dx");
    pad.setTyped(b, "du = dx,\\ v = \\tfrac12 e^{2x}");
    pad.setTyped(c, "= \\tfrac12 x e^{2x} - \\int \\tfrac12 e^{2x}\\,dx");
    [a, b, c].forEach((id) => pad.checkRow(id));
    expect(pad.getRows().slice(0, 3).map((r) => r.status)).toEqual(["verified", "verified", "verified"]);
    pad.setTyped(b, "du = dx,\\ v = e^{2x}");
    expect(pad.getRows().slice(0, 3).map((r) => r.status)).toEqual(["verified", undefined, undefined]);
  });

  it("publishes pad events the tutor can use, and marks the final line", () => {
    const { pad, ids, log, types } = setup();
    const [a] = ids();
    pad.setTyped(a, "= \\tfrac12 x e^{2x} - \\tfrac14 e^{2x} + C");
    pad.checkRow(a);
    pad.setTyped(a, "= \\tfrac12 x e^{2x} - \\tfrac14 e^{2x}");
    expect(types()).toEqual(["line_committed", "check_requested", "verdict", "line_edited", "line_committed"]);
    expect(log[2].payload).toMatchObject({ status: "verified", final: true, revision: 0 });
    expect(log[4].payload).toMatchObject({ revision: 1, source: "typed", confirmed: true });
  });
});

describe("handwritten rows (M2.2)", () => {
  it("a reading isn't checked until confirmed, and a fix replaces it in one step", () => {
    const { pad, ids, log } = setup();
    const [a] = ids();
    pad.setReading(a, "u = x,\\ dv = e^{x}\\,dx", 0.62);
    expect(pad.checkRow(a)).toBeUndefined();
    expect(log.at(-1)).toMatchObject({ type: "verdict", payload: { status: "cant-read", readingConfirmed: false } });
    pad.confirm(a, "u = x,\\ dv = e^{2x}\\,dx");
    expect(pad.getRows()[0]).toMatchObject({ source: "typed", confirmed: true, latex: "u = x,\\ dv = e^{2x}\\,dx" });
    expect(pad.checkRow(a)?.status).toBe("verified");
  });

  it("confirming without a fix keeps the reading", () => {
    const { pad, ids, types } = setup();
    const [a] = ids();
    pad.setReading(a, "u = x", 0.9);
    pad.confirm(a);
    expect(pad.getRows()[0]).toMatchObject({ source: "ink", confirmed: true });
    expect(types()).toContain("line_confirmed");
  });
});

describe("pad hardening (M3.2)", () => {
  it("inserting a line clears labels below it and renumbers rows", () => {
    const { pad, ids } = setup();
    const [a, b] = ids();
    pad.setTyped(a, "u = x,\\ dv = e^{2x}\\,dx");
    pad.setTyped(b, "du = dx,\\ v = \\tfrac12 e^{2x}");
    pad.checkRow(a);
    pad.checkRow(b);
    pad.insertRowAfter(a);
    const rows = pad.getRows();
    expect(rows.map((r) => r.row)).toEqual([1, 2, 3, 4, 5]);
    expect(rows[0].status).toBe("verified");
    expect(rows[2]).toMatchObject({ id: b, status: undefined });
  });

  it("adds a spare row when the last one is used, and hands confirmed lines to the Test", () => {
    const { pad, ids } = setup();
    const all = ids();
    pad.setTyped(all[3], "= 1");
    pad.ensureSpareRow();
    expect(pad.getRows()).toHaveLength(5);
    pad.setReading(all[0], "u = x", 0.5);
    expect(pad.answerLines()).toEqual([{ id: all[3], latex: "= 1" }]);
  });
});
