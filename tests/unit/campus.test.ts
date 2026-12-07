import { describe, expect, it } from "vitest";
import type { Course, Topic } from "@/lib/contracts";
import { campusProgress, campusTopics, layoutPlots, nextRecommended, pathCells, statusOf } from "@/components/map/campus/topic-state";
import type { Attempt, TopicAttempts } from "@/lib/study/plan";

const topic = (id: string, over: Partial<Topic> = {}): Topic => ({ id, name: id, skills: [], citations: [], coveredByMaterials: true, built: true, onExam: true, prerequisites: [], ...over });
const attempt = (earned: number, possible = 10): Attempt => ({ at: "2026-12-01", seed: 1, earned, possible, questions: 4, bySkill: {} });
const tried = (earned: number): TopicAttempts => ({ first: attempt(earned), latest: attempt(earned), count: 1 });

describe("campus status", () => {
  it("uses only real data: built, on exam and the latest Test", () => {
    expect(statusOf(topic("a", { onExam: false }), tried(10))).toBe("skipped");
    expect(statusOf(topic("a", { built: false }), undefined)).toBe("locked");
    expect(statusOf(topic("a"), undefined)).toBe("not-started");
    expect(statusOf(topic("a"), tried(8))).toBe("mastered");
    expect(statusOf(topic("a"), tried(6))).toBe("needs-practice");
    expect(statusOf(topic("a"), tried(3))).toBe("struggling");
  });

  const course: Course = {
    id: "c",
    name: "C",
    subject: "calculus",
    sources: [],
    units: [
      { id: "u1", name: "U1", topics: [topic("a"), topic("b"), topic("x", { built: false })] },
      { id: "u2", name: "U2", topics: [topic("c")] },
    ],
  };

  it("recommends the first untested topic, then the weakest one", () => {
    expect(nextRecommended(campusTopics(course, { a: tried(9) }))?.topic.id).toBe("b");
    expect(nextRecommended(campusTopics(course, { a: tried(9), b: tried(6), c: tried(2) }))?.topic.id).toBe("c");
    expect(nextRecommended(campusTopics(course, { a: tried(9), b: tried(9), c: tried(9) }))).toBeUndefined();
  });

  it("counts progress over on-exam topics only", () => {
    expect(campusProgress(campusTopics(course, { a: tried(9), b: tried(4) }))).toEqual({ onExam: 4, available: 3, tested: 2, mastered: 1 });
  });

  it("lays buildings on a winding path whose steps never skip a cell", () => {
    const plots = layoutPlots(7, 3);
    expect(plots[2]).toEqual({ gx: 10, gy: 2 });
    expect(plots[3]).toEqual({ gx: 10, gy: 6 });
    expect(plots[5]).toEqual({ gx: 2, gy: 6 });
    const cells = pathCells(plots[2], plots[3]);
    expect(cells).toEqual([{ gx: 10, gy: 3 }, { gx: 10, gy: 4 }, { gx: 10, gy: 5 }]);
  });
});
