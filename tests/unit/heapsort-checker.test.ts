import { describe, expect, it } from "vitest";
import { HEAPSORT_REASON_CODES, HEAPSORT_TESTS, outcomesBySkill, parseOutcomes, skillForReason, type TestOutcome } from "@/lib/checker/code/heapsort";
import { failureMatrix, findPython, runVersions } from "../heapsort-python";

const python = findPython();

describe("heapsort checker (P5.1)", () => {
  it("every reason code has a targeted test and a skill", () => {
    for (const code of Object.keys(HEAPSORT_REASON_CODES)) {
      expect(HEAPSORT_TESTS.map((t) => t.reasonCode), code).toContain(code);
      expect(skillForReason(code as keyof typeof HEAPSORT_REASON_CODES), code).toBeDefined();
    }
  });

  it("never turns malformed results into a pass", () => {
    expect(parseOutcomes("not json")[0].passed).toBe(false);
    expect(parseOutcomes("[]")[0].passed).toBe(false);
    expect(parseOutcomes('[{"name":"x","passed":true,"message":"","reasonCode":"made_up"}]')[0].passed).toBe(false);
  });

  describe.skipIf(!python)("against the known versions (needs Python 3)", () => {
    const results: Map<string, TestOutcome[]> = python ? runVersions(python) : new Map();

    it("the correct version passes every test", () => {
      expect(results.get("correct")?.filter((o) => !o.passed)).toEqual([]);
    });

    it("each targeted test fails only on its own buggy version (acceptance)", () => {
      const matrix = failureMatrix(results);
      for (const [code, failing] of matrix) expect(failing, code).toEqual([code]);
    });

    it("each buggy version's first failure is its own reason code", () => {
      for (const [version, outcomes] of results) {
        if (version === "correct") continue;
        expect(outcomes.find((o) => !o.passed)?.reasonCode, version).toBe(version);
      }
    });

    it("counts passes per skill", () => {
      const bySkill = outcomesBySkill(results.get("heap_left_only")!);
      expect(bySkill["sift-down"]).toEqual({ passed: 1, total: 2 });
    });
  });
});
