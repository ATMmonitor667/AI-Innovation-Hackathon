import heapHints from "@/content/dsa/heapsort/hints.en.json";
import heapMistakes from "@/content/dsa/heapsort/mistakes.json";
import { HEAPSORT_HARNESS_URL, HEAPSORT_REASON_CODES, HEAPSORT_REQUIRED_FUNCTIONS, HEAPSORT_TESTS } from "./heapsort";

/**
 * Code problems: everything the editor, sandbox, tutor and Test need to know
 * about one programming topic. The editor, Run tests panel and tutor are
 * general; a new topic (binary search, BFS, merge sort...) is one more entry
 * here plus its authored content:
 *
 *   - a Python checker at harnessUrl defining run_checks(source) -> JSON list
 *     of { name, passed, reasonCode?, message } (see public/checkers/heapsort.py),
 *     with targeted tests each confirmed against a known buggy version;
 *   - src/content/<course>/<topic>/: skills.json, mistakes.json (reason code ->
 *     skill) and hints.en.json (three vetted levels per reason code).
 *
 * Correctness always comes from running those tests, never from a model.
 * The optional trace (a trace_compare(source) function in the same harness)
 * drives a side-by-side view; only heapsort has one so far.
 */
export interface CodeProblem {
  topicId: string;
  courseId: string;
  /** What the student is asked to write; also the tutor's problem text. */
  prompt: string;
  starter: string;
  requiredFunctions: readonly string[];
  /** Shown under the prompt, e.g. which built-ins are off limits. */
  rules: string;
  harnessUrl: string;
  tests: readonly { name: string; reasonCode?: string }[];
  reasonCodes: Record<string, string>;
  /** reason code -> skill, from mistakes.json. */
  mistakes: readonly { reasonCode: string; skillId: string }[];
  /** Vetted hints, English: reason code -> three levels. */
  hints: Record<string, string[] | undefined>;
  /** Fixes the tutor must never say (leak check). */
  forbidden: string[];
  /** The tutor's opening question when the model can't be reached. */
  opening: string;
  /** A side-by-side trace view, if the harness defines trace_compare. */
  trace?: { view: "heap" };
}

export const HEAPSORT_PROBLEM: CodeProblem = {
  topicId: "heapsort",
  courseId: "dsa",
  prompt: "Write heapsort(a) that sorts the list a in place, without sorted() or heapq.",
  starter: `def sift_down(a, i, n):
    """Move a[i] down until the subtree rooted at i (within a[:n]) is a max-heap."""
    pass


def build_heap(a):
    """Turn a into a max-heap."""
    pass


def heapsort(a):
    """Sort a in place, smallest first."""
    pass
`,
  requiredFunctions: HEAPSORT_REQUIRED_FUNCTIONS,
  rules: "No sorted(), .sort() or heapq.",
  harnessUrl: HEAPSORT_HARNESS_URL,
  tests: HEAPSORT_TESTS,
  reasonCodes: HEAPSORT_REASON_CODES,
  mistakes: heapMistakes.mistakes,
  hints: heapHints.hints,
  forbidden: ["2 * i + 1", "2 * i + 2", "n // 2 - 1"],
  opening: "Where will you start: building the heap, or the extract loop?",
  trace: { view: "heap" },
};

export const CODE_PROBLEMS: Record<string, CodeProblem> = { heapsort: HEAPSORT_PROBLEM };

export function codeProblem(topicId: string): CodeProblem | undefined {
  return CODE_PROBLEMS[topicId];
}

/** Skill for a failing test's reason code, across every code problem. */
export function codeSkillForReason(reasonCode: string | undefined): string | undefined {
  if (!reasonCode) return undefined;
  for (const p of Object.values(CODE_PROBLEMS)) {
    const m = p.mistakes.find((x) => x.reasonCode === reasonCode);
    if (m) return m.skillId;
  }
  return undefined;
}
