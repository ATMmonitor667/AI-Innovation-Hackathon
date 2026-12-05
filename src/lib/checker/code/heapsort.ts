import { z } from "zod";
import mistakes from "@/content/dsa/heapsort/mistakes.json";

/**
 * Heapsort checker (P5.1). Correctness comes from running code, never from a
 * model's opinion. The checks themselves are Python, in
 * public/checkers/heapsort.py, and run inside Pyodide in a browser worker
 * (Megabean's sandbox, M5.1) with a hard time limit. Student code never runs
 * on the app server.
 *
 * Worker side:
 *   const harness = await (await fetch(HEAPSORT_HARNESS_URL)).text();
 *   pyodide.runPython(harness);
 *   const json = pyodide.globals.get("run_checks")(studentSource);
 *   postMessage(parseOutcomes(json));
 *
 * Order of the outcomes: rule check, targeted tests (each confirmed to fail
 * only on its own known buggy version, see tests/fixtures/heapsort), random
 * tests against a reference sort, the heap property after build, and growth
 * of comparison counts at 1,000, 2,000 and 4,000 items. The tutor talks about
 * the first failure, so targeted tests come before the general ones.
 */
export const HEAPSORT_HARNESS_URL = "/checkers/heapsort.py";

/** Python 3.11 on Pyodide; the student must define these. */
export const HEAPSORT_REQUIRED_FUNCTIONS = ["sift_down(a, i, n)", "build_heap(a)", "heapsort(a)"] as const;

export const HEAPSORT_REASON_CODES = {
  heap_child_index: "child index computed as 2i instead of 2i+1",
  heap_build_start: "build-heap starts from the wrong index",
  heap_sift_stops_early: "sift-down stops after one swap",
  heap_left_only: "a node with only a left child is mishandled",
  heap_boundary_off_by_one: "the shrinking heap boundary is off by one",
  heap_not_in_place: "the sort is not in place",
  forbidden_builtin: "uses sorted() or heapq when not allowed",
  too_slow: "comparison count grows like n^2",
} as const;

export type HeapsortReasonCode = keyof typeof HEAPSORT_REASON_CODES;

/** The test names, in the order the harness reports them. */
export const HEAPSORT_TESTS = [
  { name: "no built-in sorting", reasonCode: "forbidden_builtin" },
  { name: "child indexes", reasonCode: "heap_child_index" },
  { name: "node with only a left child", reasonCode: "heap_left_only" },
  { name: "sift-down keeps going", reasonCode: "heap_sift_stops_early" },
  { name: "build-heap start index", reasonCode: "heap_build_start" },
  { name: "shrinking heap boundary", reasonCode: "heap_boundary_off_by_one" },
  { name: "sorts in place", reasonCode: "heap_not_in_place" },
  { name: "random arrays", reasonCode: undefined },
  { name: "heap property after build", reasonCode: undefined },
  { name: "n log n comparisons", reasonCode: "too_slow" },
] as const satisfies readonly { name: string; reasonCode: HeapsortReasonCode | undefined }[];

export interface TestOutcome {
  name: string;
  passed: boolean;
  reasonCode?: HeapsortReasonCode;
  message: string;
}

const outcomeSchema = (reasonCodes: readonly string[]) =>
  z.object({
    name: z.string(),
    passed: z.boolean(),
    reasonCode: z.enum(reasonCodes as [string, ...string[]]).optional(),
    message: z.string(),
  });

/**
 * Parses a harness's JSON. Anything malformed, or a reason code the problem
 * doesn't define, becomes one failing outcome, never a pass. Defaults to
 * heapsort's codes; other code problems pass their own.
 */
export function parseOutcomes(json: string, reasonCodes: readonly string[] = Object.keys(HEAPSORT_REASON_CODES)): TestOutcome[] {
  try {
    return z.array(outcomeSchema(reasonCodes)).min(1).parse(JSON.parse(json)) as TestOutcome[];
  } catch {
    return [{ name: "checker", passed: false, message: "The checker couldn't read the test results. Run the tests again." }];
  }
}

const SKILL_FOR_REASON = new Map(mistakes.mistakes.map((m) => [m.reasonCode, m.skillId]));

export function skillForReason(code: HeapsortReasonCode | undefined): string | undefined {
  return code ? SKILL_FOR_REASON.get(code) : undefined;
}

/** Passed and failed counts per skill, for the Test score (heapsort Test is later; Practice uses the first failure). */
export function outcomesBySkill(outcomes: TestOutcome[]): Record<string, { passed: number; total: number }> {
  const out: Record<string, { passed: number; total: number }> = {};
  for (const o of outcomes) {
    const meta = HEAPSORT_TESTS.find((t) => t.name === o.name);
    const skill = skillForReason(meta?.reasonCode);
    if (!skill) continue;
    const s = (out[skill] ??= { passed: 0, total: 0 });
    s.total++;
    if (o.passed) s.passed++;
  }
  return out;
}
