import katex from "katex";
import { describe, expect, it } from "vitest";
import lesson from "@/content/calc2/integration-by-parts/lesson.json";
import { beatForSkill } from "@/lib/evaluator/feedback";
import { verifyProblem } from "@/lib/generator/ibp";
import { LANGUAGES } from "@/lib/i18n/languages";
import { heapsortTrace, isMaxHeap } from "@/lib/lesson/heap-trace";
import { HEAP_START, HEAPSORT_STORY, type HeapVisual } from "@/lib/lesson/stories/heapsort-story";
import { IBP_STORY } from "@/lib/lesson/stories/ibp-story";
import { storyMs, type Story } from "@/lib/lesson/story";

const STORIES = [IBP_STORY, HEAPSORT_STORY] as Story<unknown>[];
const renders = (latex: string) =>
  katex.renderToString(latex, { throwOnError: true, trust: (ctx) => ctx.command === "\\htmlClass", strict: "ignore" });

describe("story videos", () => {
  it.each(STORIES.map((s) => [s.id, s] as const))("%s: every shot, title and summary line exists in every language", (_id, story) => {
    const texts = [
      story.title,
      story.tagline,
      ...story.chapters.flatMap((c) => [c.title, ...c.shots.map((s) => s.say)]),
      story.summary.heading,
      story.summary.intro,
      story.summary.keyLabel,
      story.summary.mistake,
      story.summary.tryIt,
      ...story.summary.steps.flatMap((s) => [s.title, s.body]),
    ];
    for (const t of texts) for (const l of LANGUAGES) expect(t[l.id]?.trim(), JSON.stringify(t)).toBeTruthy();
    // Narration is read aloud: no LaTeX in it.
    for (const c of story.chapters) for (const s of c.shots) for (const l of LANGUAGES) expect(s.say[l.id]).not.toMatch(/\\|[{}^]/);
    expect(new Set(story.chapters.map((c) => c.id)).size).toBe(story.chapters.length);
  });

  it.each(STORIES.map((s) => [s.id, s] as const))("%s runs 2 to 4 minutes in every language", (_id, story) => {
    for (const l of LANGUAGES) {
      const ms = storyMs(story, l.id);
      expect(ms, `${l.id}: ${Math.round(ms / 1000)}s`).toBeGreaterThanOrEqual(120_000);
      expect(ms, `${l.id}: ${Math.round(ms / 1000)}s`).toBeLessThanOrEqual(240_000);
    }
  });

  it("every formula on screen typesets", () => {
    const latex = JSON.stringify([IBP_STORY.chapters, IBP_STORY.summary.keyLatex, HEAPSORT_STORY.summary.keyLatex]).match(/"latex":"((?:[^"\\]|\\.)*)"/g) ?? [];
    expect(latex.length).toBeGreaterThan(10);
    for (const m of latex) expect(() => renders(JSON.parse(`{${m}}`).latex)).not.toThrow();
    expect(() => renders(IBP_STORY.summary.keyLatex!)).not.toThrow();
  });
});

describe("integration-by-parts story", () => {
  it("keeps every lesson beat as a chapter, so Replay links still land", () => {
    const ids = IBP_STORY.chapters.map((c) => c.id);
    for (const beat of lesson.beats) expect(ids).toContain(beat.id);
    for (const skill of ["choose-method", "choose-u-dv", "find-du-v", "apply-sign", "finish-integral", "constant-or-bounds"]) {
      expect(ids).toContain(beatForSkill(skill));
    }
  });

  it("the answer it shows passes the checker", () => {
    const answerShot = IBP_STORY.chapters.find((c) => c.id === "finish")!.shots.find((s) => s.visual.kind === "math" && s.visual.latex.includes("+ C"))!;
    const latex = (answerShot.visual as { latex: string }).latex.split("=")[1].replace(/\\tfrac/g, "\\frac").replace(/\s+/g, "");
    expect(verifyProblem({ integrandLatex: "x e^{2x}", answerLatex: latex })).toBe(true);
    expect(verifyProblem({ integrandLatex: "x e^{2x}", answerLatex: latex.replace("-", "+") })).toBe(false);
  });
});

describe("heapsort story", () => {
  const trace = heapsortTrace(HEAP_START);
  const heapShots = (ids: string[]) =>
    HEAPSORT_STORY.chapters.filter((c) => ids.includes(c.id)).flatMap((c) => c.shots.map((s) => s.visual)).filter((v): v is Extract<HeapVisual, { kind: "heap" }> => v.kind === "heap");

  it("the trace really sorts, and keeps the heap rule after each step", () => {
    expect(trace.at(-1)!.array).toEqual([...HEAP_START].sort((a, b) => a - b));
    for (const s of trace.filter((s) => s.kind !== "start")) if (s.kind === "move-to-end") expect(s.array.slice(s.heapSize)).toEqual([...s.array.slice(s.heapSize)].sort((a, b) => a - b));
  });

  it("every swap in the video is the next step of real heapsort", () => {
    const shown = heapShots(["build", "sort"]).filter((v) => v.swapped);
    const steps = trace.slice(1);
    expect(shown.map((v) => ({ array: v.array, heapSize: v.heapSize, swapped: v.swapped }))).toEqual(
      steps.map((s) => ({ array: s.array, heapSize: s.heapSize, swapped: s.swapped })),
    );
  });

  it("the rule chapter's example is the heap the build makes, and it is a max-heap", () => {
    const [ruleExample] = heapShots(["rule"]);
    const built = trace.filter((s) => s.kind !== "move-to-end").findLast((s) => s.heapSize === HEAP_START.length)!;
    expect(ruleExample.array).toEqual(built.array);
    expect(isMaxHeap(ruleExample.array)).toBe(true);
    expect(isMaxHeap(HEAP_START)).toBe(false);
  });

  it("the summary's practice answer is right", () => {
    const steps = heapsortTrace([2, 9, 7, 6, 5]);
    const built = steps[steps.findIndex((s) => s.kind === "move-to-end") - 1].array;
    expect(built).toEqual([9, 6, 7, 2, 5]);
    expect(HEAPSORT_STORY.summary.tryIt.en).toContain(JSON.stringify(built).replace(/,/g, ", "));
  });
});
