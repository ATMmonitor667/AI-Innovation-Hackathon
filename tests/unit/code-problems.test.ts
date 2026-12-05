import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CODE_PROBLEMS, codeSkillForReason } from "@/lib/checker/code/problems";
import { builtTopics } from "@/lib/content";
import { leaksAnswer } from "@/lib/tutor/leak-check";
import { verdictFromTestRun } from "@/lib/tutor/code-tutor";

/** The contract a new code topic must meet before it can be added. */
describe.each(Object.values(CODE_PROBLEMS))("code problem $topicId", (p) => {
  it("is a built topic in its course, with its checker in public/", () => {
    expect(builtTopics()).toContainEqual({ courseId: p.courseId, topicId: p.topicId });
    expect(existsSync(join("public", p.harnessUrl))).toBe(true);
  });

  it("every test's reason code is defined, maps to a skill, and has three vetted hints", () => {
    for (const t of p.tests) {
      if (!t.reasonCode) continue;
      expect(p.reasonCodes, t.name).toHaveProperty(t.reasonCode);
    }
    for (const code of Object.keys(p.reasonCodes)) {
      expect(codeSkillForReason(code), code).toBeDefined();
      expect(p.hints[code], code).toHaveLength(3);
    }
  });

  it("hint levels 1 and 2 never give away a forbidden fix", () => {
    for (const [code, levels] of Object.entries(p.hints)) {
      for (const hint of levels!.slice(0, 2)) expect(leaksAnswer(hint, p.forbidden), `${code}: ${hint}`).toBe(false);
    }
  });

  it("the starter defines every required function", () => {
    for (const fn of p.requiredFunctions) expect(p.starter).toContain(`def ${fn.split("(")[0]}(`);
  });

  it("a failing test becomes a verdict with its skill", () => {
    const t = p.tests.find((x) => x.reasonCode)!;
    expect(verdictFromTestRun([{ name: t.name, passed: false, reasonCode: t.reasonCode, message: "m" }], 1)).toMatchObject({
      status: "needs-revision",
      reasonCode: t.reasonCode,
      skillId: codeSkillForReason(t.reasonCode),
    });
  });
});
