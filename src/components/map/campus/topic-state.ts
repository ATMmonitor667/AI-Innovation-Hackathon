import type { Course, Topic } from "@/lib/contracts";
import { NEEDS_REVIEW_BELOW, scoreOf, type TopicAttempts } from "@/lib/study/plan";

/**
 * What the campus map shows for each topic. Built only from data the app
 * already keeps: whether the topic is built, whether it's on the exam, and
 * the latest Test score. Nothing is guessed for topics without a Test.
 */
export type CampusStatus = "mastered" | "needs-practice" | "struggling" | "not-started" | "locked" | "skipped";

/** Below this latest Test score a topic shows as Struggling. Needs Practice sits between this and NEEDS_REVIEW_BELOW. */
export const STRUGGLING_BELOW = 0.5;

export const STATUS_INFO: Record<CampusStatus, { label: string; icon: string; meaning: string }> = {
  mastered: { label: "Mastered", icon: "★", meaning: `Latest Test ${Math.round(NEEDS_REVIEW_BELOW * 100)}% or more` },
  "needs-practice": { label: "Needs practice", icon: "◐", meaning: `Latest Test ${Math.round(STRUGGLING_BELOW * 100)}–${Math.round(NEEDS_REVIEW_BELOW * 100) - 1}%` },
  struggling: { label: "Struggling", icon: "!", meaning: `Latest Test below ${Math.round(STRUGGLING_BELOW * 100)}%` },
  "not-started": { label: "Not started", icon: "▶", meaning: "Ready to learn, no Test yet" },
  locked: { label: "Locked", icon: "🔒", meaning: "Lesson coming soon" },
  skipped: { label: "Skipped", icon: "⏭", meaning: "Marked not on my exam" },
};

export function statusOf(topic: Topic, attempts: TopicAttempts | undefined): CampusStatus {
  if (!topic.onExam) return "skipped";
  if (!topic.built) return "locked";
  if (!attempts) return "not-started";
  const score = scoreOf(attempts.latest);
  if (score >= NEEDS_REVIEW_BELOW) return "mastered";
  if (score >= STRUGGLING_BELOW) return "needs-practice";
  return "struggling";
}

export interface CampusTopic {
  topic: Topic;
  unitId: string;
  unitName: string;
  unitIndex: number;
  /** Position within its unit (for the move buttons). */
  indexInUnit: number;
  unitSize: number;
  /** Position along the campus path, across all units. */
  order: number;
  status: CampusStatus;
  attempts?: TopicAttempts;
  score?: number;
}

/** Topics in path order: unit by unit, in the student's chosen order. */
export function campusTopics(course: Course, attempts: Record<string, TopicAttempts | undefined>): CampusTopic[] {
  let order = 0;
  return course.units.flatMap((u, unitIndex) =>
    u.topics.map((t, indexInUnit) => {
      const a = attempts[t.id];
      return {
        topic: t,
        unitId: u.id,
        unitName: u.name,
        unitIndex,
        indexInUnit,
        unitSize: u.topics.length,
        order: order++,
        status: statusOf(t, a),
        attempts: a,
        score: a ? scoreOf(a.latest) : undefined,
      };
    }),
  );
}

/**
 * The next topic to study: the first built, on-exam topic without a Test;
 * otherwise the weakest tested topic that still needs work. None when every
 * built topic is mastered.
 */
export function nextRecommended(topics: CampusTopic[]): CampusTopic | undefined {
  const fresh = topics.find((t) => t.status === "not-started");
  if (fresh) return fresh;
  const weak = topics.filter((t) => t.status === "struggling" || t.status === "needs-practice");
  return weak.sort((a, b) => (a.score ?? 0) - (b.score ?? 0) || a.order - b.order)[0];
}

export interface CampusProgress {
  /** Topics on the exam. */
  onExam: number;
  /** On-exam topics with a lesson built. */
  available: number;
  tested: number;
  mastered: number;
}

export function campusProgress(topics: CampusTopic[]): CampusProgress {
  const on = topics.filter((t) => t.topic.onExam);
  return {
    onExam: on.length,
    available: on.filter((t) => t.topic.built).length,
    tested: on.filter((t) => t.attempts).length,
    mastered: on.filter((t) => t.status === "mastered").length,
  };
}

/** Grid layout: a winding path, `perRow` buildings per row, alternating direction. */
export interface Plot {
  gx: number;
  gy: number;
}

export const PLOT_SPACING = 4;
/** Grid margin before the first building (room for the gate). */
export const PLOT_MARGIN = 2;

export function layoutPlots(count: number, perRow: number): Plot[] {
  return Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / perRow);
    const col = row % 2 === 0 ? i % perRow : perRow - 1 - (i % perRow);
    return { gx: PLOT_MARGIN + col * PLOT_SPACING, gy: PLOT_MARGIN + row * PLOT_SPACING };
  });
}

/** Grid cells the footpath crosses from one plot to the next (an L-shaped walk, plots excluded). */
export function pathCells(a: Plot, b: Plot): Plot[] {
  const cells: Plot[] = [];
  const sx = Math.sign(b.gx - a.gx);
  const sy = Math.sign(b.gy - a.gy);
  let x = a.gx;
  let y = a.gy;
  while (x !== b.gx) {
    x += sx;
    cells.push({ gx: x, gy: y });
  }
  while (y !== b.gy) {
    y += sy;
    cells.push({ gx: x, gy: y });
  }
  return cells.filter((c) => !(c.gx === b.gx && c.gy === b.gy));
}
