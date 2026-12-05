import { execFileSync } from "node:child_process";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { beatForSkill } from "@/lib/evaluator/feedback";
import { EXAMPLE_LINES, IBP_LESSON, verifyLessonExample } from "@/lib/lesson/ibp-script";
import { findPython } from "../heapsort-python";

describe("lesson player content (M3.1, M4.1)", () => {
  it("has 6 beats, each with frames, captions and a skill ID", () => {
    expect(IBP_LESSON).toHaveLength(6);
    for (const b of IBP_LESSON) {
      expect(b.frames.length, b.id).toBeGreaterThan(0);
      expect(b.skillIds.length, b.id).toBeGreaterThan(0);
      for (const f of b.frames) expect(f.caption.length).toBeGreaterThan(0);
    }
  });

  it("the worked example passes the checker before it is shown", () => {
    expect(verifyLessonExample()).toBe(true);
    expect(verifyLessonExample(undefined, [...EXAMPLE_LINES.slice(0, 3), "= \\tfrac12 x e^{2x} + \\tfrac14 e^{2x} + C"])).toBe(false);
  });

  it("Replay for apply-sign opens the assembly beat", () => {
    expect(beatForSkill("apply-sign")).toBe("assemble");
    for (const b of ["choose-method", "choose-u-dv", "find-du-v", "finish-integral", "constant-or-bounds"]) {
      expect(IBP_LESSON.map((x) => x.id)).toContain(beatForSkill(b));
    }
  });
});

const python = findPython();
const ROOT = path.resolve(__dirname, "../..");

function traceCompare(version: string) {
  const script = [
    "import runpy, sys",
    `ns = runpy.run_path(${JSON.stringify(path.join(ROOT, "public/checkers/heapsort.py"))})`,
    `print(ns["trace_compare"](open(${JSON.stringify(path.join(ROOT, `tests/fixtures/heapsort/${version}.py`))}).read()))`,
  ].join("\n");
  return JSON.parse(execFileSync(python!, ["-c", script], { encoding: "utf8" }));
}

describe.skipIf(!python)("heap tracer (M5.2, needs Python 3)", () => {
  it("a planted child-index bug shows the first step where the heaps differ", () => {
    const t = traceCompare("buggy_heap_child_index");
    expect(t.step).toBe(1);
    expect(t.yours).not.toEqual(t.correct);
    expect(t.line).toBeGreaterThan(0);
  });

  it("a correct heapsort never differs", () => {
    expect(traceCompare("correct").step).toBeNull();
  });
});
