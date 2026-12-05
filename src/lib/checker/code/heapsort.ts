/**
 * Heapsort checker (Algorithms and Data Structures, Practice only for the demo).
 * Correctness comes from running code, never from a model's opinion.
 *
 * 1. Targeted tests: each failing test maps to one reason code.
 * 2. Random tests vs. a reference sort (duplicates, empty, single item).
 * 3. In-between checks: heap property after build phase; sort in place.
 * 4. Growth: count comparisons at n = 1000, 2000, 4000 (n log n vs n^2).
 * 5. Rule checks: forbid sorted() / heapq when the exercise says so.
 *
 * Runs in the browser with Pyodide inside a web worker with a hard time limit,
 * or in Judge0. Untrusted code never runs on the app server.
 * TODO(B): write each targeted test against a known buggy version first.
 */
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

export interface TestOutcome {
  name: string;
  passed: boolean;
  reasonCode?: HeapsortReasonCode;
  message: string;
}
