import type { RubricItem } from "@/lib/contracts";
import { applyLine, checkIbpLine, contextForProblem } from "@/lib/checker/calculus/ibp";
import type { CheckResult } from "@/lib/checker/types";
import { seededRandom } from "@/lib/checker/calculus/numeric";
import { ProblemGenerator, verifyProblem, type GeneratedProblem } from "@/lib/generator/ibp";

/**
 * Integration-by-parts Test sets and scoring (P3.2).
 *
 * A set has 4 questions: the basic pattern, two rounds of the method, a
 * definite integral, and a "which method?" question where u-substitution is
 * right. Every rubric point comes from a checker result on the student's
 * confirmed lines, never from a model. Rules:
 *   - Each skill on a question is worth 1 point, earned by a verified line for it.
 *   - A correct final answer (derivative matches) earns every earlier skill too,
 *     since it can't be reached without them; + C or the bounds is still its own item.
 *   - Lines the checker can't read or check earn nothing and cost nothing.
 */
export type Method = "integration-by-parts" | "u-substitution";

export type TestQuestion =
  | { id: string; kind: "ibp"; role: "basic" | "two-rounds" | "definite" | "ln"; problem: GeneratedProblem }
  | {
      id: string;
      kind: "which-method";
      latex: string;
      integrandLatex: string;
      choices: Method[];
      answer: Method;
      /** Kept server-side, like GeneratedProblem.answerLatex. */
      answerLatex: string;
    };

export interface TestSet {
  id: string;
  seed: number;
  questions: TestQuestion[];
}

export interface AnswerLine {
  id: string;
  latex: string;
}

export type QuestionAnswer = { lines: AnswerLine[] } | { method: Method };

/** Skills scored on an integration-by-parts question, in the order of the method. */
export const IBP_RUBRIC_SKILLS = ["choose-method", "choose-u-dv", "find-du-v", "apply-sign", "finish-integral", "constant-or-bounds"] as const;
type IbpSkill = (typeof IBP_RUBRIC_SKILLS)[number];

const WHICH_METHOD: { integrand: string; answer: string }[] = [
  { integrand: "x e^{x^{2}}", answer: "\\frac{1}{2}e^{x^{2}}+C" },
  { integrand: "x\\cos(x^{2})", answer: "\\frac{1}{2}\\sin(x^{2})+C" },
  { integrand: "x\\sin(x^{2})", answer: "-\\frac{1}{2}\\cos(x^{2})+C" },
  { integrand: "2x e^{x^{2}}", answer: "e^{x^{2}}+C" },
  { integrand: "\\frac{\\ln x}{x}", answer: "\\frac{1}{2}(\\ln x)^{2}+C" },
];

/** Builds a fresh, verified 4-question set. The same seed gives the same set. */
export function buildTestSet(seed: number): TestSet {
  const gen = new ProblemGenerator(seed);
  const rand = seededRandom(seed ^ 0x5eed);
  const id = `test-${seed}`;

  const basic = gen.next({ mode: "test", template: "x^n e^ax" });
  let twoRounds = gen.next({ mode: "test", template: rand() < 0.5 ? "x^n sin" : "x^n cos" });
  for (let i = 0; i < 50 && !twoRounds.integrandLatex.includes("x^{2}"); i++) {
    twoRounds = gen.next({ mode: "test", template: twoRounds.template });
  }
  const definite = gen.next({ mode: "test", template: "definite" });

  const wm = WHICH_METHOD[Math.floor(rand() * WHICH_METHOD.length)];
  if (!verifyProblem({ integrandLatex: wm.integrand, answerLatex: wm.answer })) throw new Error(`which-method answer fails: ${wm.integrand}`);

  return {
    id,
    seed,
    questions: [
      { id: `${id}-q1`, kind: "ibp", role: "basic", problem: basic },
      { id: `${id}-q2`, kind: "ibp", role: "two-rounds", problem: twoRounds },
      { id: `${id}-q3`, kind: "ibp", role: "definite", problem: definite },
      {
        id: `${id}-q4`,
        kind: "which-method",
        latex: `\\int ${wm.integrand}\\,dx`,
        integrandLatex: wm.integrand,
        choices: ["integration-by-parts", "u-substitution"],
        answer: "u-substitution",
        answerLatex: wm.answer,
      },
    ],
  };
}

/** Strips answers so a set can be sent to the browser during the Test. */
export function publicTestSet(set: TestSet) {
  return {
    id: set.id,
    questions: set.questions.map((q) =>
      q.kind === "ibp"
        ? { id: q.id, kind: q.kind, role: q.role, latex: q.problem.latex }
        : { id: q.id, kind: q.kind, latex: q.latex, choices: q.choices },
    ),
  };
}

export interface LineCheck {
  lineId: string;
  result: CheckResult;
}

/** Runs the checker down the student's lines, carrying u, dv, du and v forward. */
export function checkLines(problemLatex: string, lines: AnswerLine[]): LineCheck[] {
  let ctx = contextForProblem(problemLatex);
  return lines.map((line) => {
    const result = checkIbpLine(ctx, line.latex);
    ctx = applyLine(ctx, line.latex);
    return { lineId: line.id, result };
  });
}

function scoreIbp(questionId: string, problem: GeneratedProblem, lines: AnswerLine[]): RubricItem[] {
  const checks = checkLines(problem.latex, lines);
  const evidence = new Map<IbpSkill, string>();
  const earn = (skill: IbpSkill, why: string) => {
    if (!evidence.has(skill)) evidence.set(skill, why);
  };

  for (const { lineId, result } of checks) {
    const { status, skillId, reasonCode } = result;
    if (status === "verified" && skillId) {
      if (skillId === "choose-u-dv" || skillId === "find-du-v" || skillId === "apply-sign") {
        earn("choose-method", `line ${lineId} verified (${skillId})`);
        earn(skillId, `line ${lineId} verified`);
      }
      if (skillId === "finish-integral") {
        earn("finish-integral", `line ${lineId}: derivative matches the integrand`);
        if (!problem.definite) earn("constant-or-bounds", `line ${lineId}: + C present`);
      }
      if (skillId === "constant-or-bounds") {
        earn("finish-integral", `line ${lineId}: value matches the definite integral`);
        earn("constant-or-bounds", `line ${lineId}: value matches the definite integral`);
      }
    }
    if (status === "needs-revision" && reasonCode === "ibp_missing_constant") {
      earn("finish-integral", `line ${lineId}: derivative matches the integrand (missing + C)`);
    }
  }

  // A correct final answer can't be reached without the earlier steps.
  if (evidence.has("finish-integral")) {
    const why = `implied by ${evidence.get("finish-integral")}`;
    for (const s of ["choose-method", "choose-u-dv", "find-du-v", "apply-sign"] as const) earn(s, why);
  }

  return IBP_RUBRIC_SKILLS.map((skillId) => ({
    questionId,
    skillId,
    points: 1,
    earned: evidence.has(skillId) ? 1 : 0,
    evidence: evidence.get(skillId) ?? "no verified line for this skill",
  }));
}

export function scoreQuestion(question: TestQuestion, answer: QuestionAnswer | undefined): RubricItem[] {
  if (question.kind === "which-method") {
    const chosen = answer && "method" in answer ? answer.method : undefined;
    const right = chosen === question.answer;
    return [
      {
        questionId: question.id,
        skillId: "choose-method",
        points: 1,
        earned: right ? 1 : 0,
        evidence: chosen ? `chose ${chosen}; ${question.answer} fits this integral` : "no method chosen",
      },
    ];
  }
  const lines = answer && "lines" in answer ? answer.lines : [];
  return scoreIbp(question.id, question.problem, lines);
}

export interface TestScore {
  items: RubricItem[];
  earned: number;
  possible: number;
  bySkill: Record<string, { earned: number; possible: number }>;
  /** The skill with the most points lost (ties: earliest in the method), or undefined if nothing was lost. */
  weakestSkill?: string;
}

export function scoreTest(set: TestSet, answers: Record<string, QuestionAnswer | undefined>): TestScore {
  const items = set.questions.flatMap((q) => scoreQuestion(q, answers[q.id]));
  const bySkill: TestScore["bySkill"] = {};
  for (const item of items) {
    const s = (bySkill[item.skillId] ??= { earned: 0, possible: 0 });
    s.earned += item.earned;
    s.possible += item.points;
  }
  let weakestSkill: string | undefined;
  let worst = 0;
  for (const skill of IBP_RUBRIC_SKILLS) {
    const s = bySkill[skill];
    if (s && s.possible - s.earned > worst) {
      worst = s.possible - s.earned;
      weakestSkill = skill;
    }
  }
  return {
    items,
    earned: items.reduce((n, i) => n + i.earned, 0),
    possible: items.reduce((n, i) => n + i.points, 0),
    bySkill,
    weakestSkill,
  };
}
