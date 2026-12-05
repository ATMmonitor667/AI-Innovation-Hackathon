import { failureMatrix, findPython, runVersions } from "../heapsort-python";

/** P5.1 row for docs/evidence.md: how many targeted tests fail only on their own buggy version. */
export const HEAPSORT_EVIDENCE = (): string => {
  const python = findPython();
  if (!python) return "not run (needs Python 3)";
  const results = runVersions(python);
  const matrix = failureMatrix(results);
  const own = [...matrix].filter(([code, failing]) => failing.length === 1 && failing[0] === code).length;
  const correctPasses = results.get("correct")?.every((o) => o.passed) ?? false;
  return `${own} of ${matrix.size}; the correct version passes all ${results.get("correct")?.length ?? 0} tests: ${correctPasses ? "yes" : "no"}`;
};
