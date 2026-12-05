/**
 * Builds new integration-by-parts problems per skill from templates with a
 * known answer, then verifies them with the checker before display.
 * Templates: x^n e^{ax}, x^n sin(ax), x^n cos(ax), x^n ln x, ln x, definite.
 * TODO(B): seeded randomness for repeatable tests; never show the answer
 * before the student's first independent attempt.
 */
export interface GeneratedProblem {
  id: string;
  skillIds: string[];
  latex: string;
  answerLatex: string;
  mode: "practice" | "test";
}
