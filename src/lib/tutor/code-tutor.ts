import heapMistakes from "@/content/dsa/heapsort/mistakes.json";

/**
 * Code tutor helpers (R6.1). A test run in the code editor is turned into the
 * same verdict event the handwriting pad produces, so the gate and the hint
 * ladder work unchanged. The student's code itself never goes into a verdict
 * or a tutor turn: it stays in the browser worker. Only the failing test's
 * name, reason code and plain-language message do.
 */

/** The single "line" of a code problem: the student's program as a whole. */
export const CODE_LINE_ID = "code";

/** Shape of one test result from the sandbox (P5.1 / M5.1's TestOutcome). */
export interface TestOutcomeLike {
  name: string;
  passed: boolean;
  reasonCode?: string;
  message?: string;
}

const SKILL_FOR_REASON = new Map(heapMistakes.mistakes.map((m) => [m.reasonCode, m.skillId]));

/**
 * The verdict for one test run: the first failing test, or "verified" (and
 * final, which solves the problem) when every test passed. `run` numbers the
 * runs so an older run's result is never applied after a newer one.
 */
export function verdictFromTestRun(outcomes: TestOutcomeLike[], run: number) {
  if (outcomes.length === 0) return undefined;
  const failing = outcomes.find((o) => !o.passed);
  if (!failing) {
    return { lineId: CODE_LINE_ID, revision: run, status: "verified" as const, final: true, source: "tests" };
  }
  return {
    lineId: CODE_LINE_ID,
    revision: run,
    status: "needs-revision" as const,
    reasonCode: failing.reasonCode ?? "unsupported_form",
    skillId: failing.reasonCode ? SKILL_FOR_REASON.get(failing.reasonCode) : undefined,
    failingTest: failing.name,
    message: failing.message ?? "",
    source: "tests",
  };
}

/** What the tutor turn says about the code problem's target, without the code. */
export function describeFailingTest(name: string, message: string): string {
  return `failing test "${name}"${message ? `: ${message}` : ""}`;
}
