import { describe, expect, it } from "vitest";
import fixture from "../fixtures/test-sheets.json";
import { contextForProblem } from "@/lib/checker/calculus/ibp";
import { buildTestSet, publicTestSet, scoreTest, type Method, type QuestionAnswer, type TestQuestion, type TestSet } from "@/lib/scoring/ibp-test";
import type { GeneratedProblem } from "@/lib/generator/ibp";

/** The fixed questions of the hand-marked sheets, as a TestSet. */
function fixtureSet(): TestSet {
  const questions: TestQuestion[] = fixture.questions.map((q) => {
    if (q.kind === "which-method") {
      return { id: q.id, kind: "which-method", latex: q.latex, integrandLatex: q.integrandLatex!, choices: ["integration-by-parts", "u-substitution"], answer: "u-substitution", answerLatex: "" };
    }
    const problem: GeneratedProblem = {
      id: q.id,
      skillIds: [],
      latex: q.latex,
      integrandLatex: contextForProblem(q.latex).integrandLatex,
      answerLatex: "",
      mode: "test",
      template: q.definite ? "definite" : "x^n e^ax",
      definite: q.definite,
    };
    return { id: q.id, kind: "ibp", role: q.role as "basic", problem };
  });
  return { id: "fixture", seed: 0, questions };
}

function answersFor(sheet: (typeof fixture.sheets)[number]): Record<string, QuestionAnswer> {
  const out: Record<string, QuestionAnswer> = {};
  for (const [qid, a] of Object.entries(sheet.answers)) {
    out[qid] = typeof a === "string" ? { method: a as Method } : { lines: a.map((latex, i) => ({ id: `${qid}-L${i + 1}`, latex })) };
  }
  return out;
}

describe("Test scoring (P3.2)", () => {
  it.each(fixture.sheets.map((s) => [s.name, s] as const))("hand-marked sheet %s scores the same", (_name, sheet) => {
    const score = scoreTest(fixtureSet(), answersFor(sheet));
    const expected = sheet.expected as Record<string, Record<string, number> | number>;
    for (const item of score.items) {
      const marks = expected[item.questionId] as Record<string, number>;
      expect(item.earned, `${item.questionId} ${item.skillId}: ${item.evidence}`).toBe(marks[item.skillId]);
    }
    expect(score.earned).toBe(expected.total);
    expect(score.possible).toBe(19);
  });

  it("every earned point cites a checker result", () => {
    const score = scoreTest(fixtureSet(), answersFor(fixture.sheets[1]));
    for (const item of score.items.filter((i) => i.earned > 0)) expect(item.evidence).toMatch(/line|chose/);
  });

  it("names the weakest skill", () => {
    expect(scoreTest(fixtureSet(), answersFor(fixture.sheets[1])).weakestSkill).toBe("constant-or-bounds");
    expect(scoreTest(fixtureSet(), answersFor(fixture.sheets[0])).weakestSkill).toBeUndefined();
  });

  it("builds a fresh 4-question set with a which-method question, repeatable from a seed", () => {
    const set = buildTestSet(11);
    expect(set.questions.map((q) => (q.kind === "ibp" ? q.role : q.kind))).toEqual(["basic", "two-rounds", "definite", "which-method"]);
    const twoRounds = set.questions[1];
    expect(twoRounds.kind === "ibp" && twoRounds.problem.integrandLatex).toContain("x^{2}");
    expect(buildTestSet(11)).toEqual(set);
    expect(buildTestSet(12).questions[0]).not.toEqual(set.questions[0]);
  });

  it("the public set carries no answers", () => {
    const text = JSON.stringify(publicTestSet(buildTestSet(5)));
    expect(text).not.toContain("answer");
  });
});
