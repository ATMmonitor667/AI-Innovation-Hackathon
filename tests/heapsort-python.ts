import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import path from "node:path";
import { HEAPSORT_TESTS, parseOutcomes, type TestOutcome } from "@/lib/checker/code/heapsort";

/**
 * Runs public/checkers/heapsort.py on the known versions in
 * tests/fixtures/heapsort with local Python (the same code Pyodide runs).
 */
const ROOT = path.resolve(__dirname, "..");
const HARNESS = path.join(ROOT, "public/checkers/heapsort.py");
const VERSIONS = path.join(ROOT, "tests/fixtures/heapsort");

export function findPython(): string | undefined {
  for (const cmd of ["python3", "python"]) {
    try {
      const v = execFileSync(cmd, ["--version"], { encoding: "utf8" });
      if (/Python 3\.(1[0-9]|[89])/.test(v)) return cmd;
    } catch {
      // try the next name
    }
  }
  return undefined;
}

export function runVersions(python: string): Map<string, TestOutcome[]> {
  const out = new Map<string, TestOutcome[]>();
  for (const file of readdirSync(VERSIONS).filter((f) => f.endsWith(".py")).sort()) {
    const json = execFileSync(python, [HARNESS, path.join(VERSIONS, file)], { encoding: "utf8", timeout: 60_000 });
    out.set(file.replace(/^buggy_|\.py$/g, ""), parseOutcomes(json));
  }
  return out;
}

/** For each targeted test (keyed by its reason code): the versions it fails on. */
export function failureMatrix(results: Map<string, TestOutcome[]>): Map<string, string[]> {
  const matrix = new Map<string, string[]>();
  for (const test of HEAPSORT_TESTS) {
    if (!test.reasonCode) continue;
    const failing = [...results].filter(([, outcomes]) => outcomes.some((o) => o.name === test.name && !o.passed)).map(([v]) => v);
    matrix.set(test.reasonCode, failing);
  }
  return matrix;
}
