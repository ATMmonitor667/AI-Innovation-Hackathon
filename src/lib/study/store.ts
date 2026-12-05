import { get, set } from "idb-keyval";
import type { Course } from "@/lib/contracts";
import { STORAGE_KEYS } from "@/lib/session/store";
import { NO_EDITS, recordAttempt, type Attempt, type CourseEdits, type TopicAttempts } from "./plan";

/** Browser storage for the course map, edits, attempts and the warm-up (IndexedDB, no account). */
const EDITS = (courseId: string) => `edits:${courseId}`;
const WARMUP = (topicId: string) => `warmup:${topicId}`;
const TEACHBACK = (topicId: string) => `teachback:${topicId}`;

export async function loadEdits(courseId: string): Promise<CourseEdits> {
  return { ...NO_EDITS, ...((await get<CourseEdits>(EDITS(courseId))) ?? {}) };
}

export const saveEdits = (courseId: string, edits: CourseEdits) => set(EDITS(courseId), edits);

/** A map the student built from their own uploads. */
export const loadCourse = (courseId: string) => get<Course>(STORAGE_KEYS.course(courseId));
export const saveCourse = (course: Course) => set(STORAGE_KEYS.course(course.id), course);

export const loadAttempts = (topicId: string) => get<TopicAttempts>(STORAGE_KEYS.attempts(topicId));

export async function saveAttempt(topicId: string, attempt: Attempt): Promise<TopicAttempts> {
  const next = recordAttempt(await loadAttempts(topicId), attempt);
  await set(STORAGE_KEYS.attempts(topicId), next);
  return next;
}

export type WarmUpRecord = { skipped: true } | { correct: number; total: number };
export const loadWarmUp = (topicId: string) => get<WarmUpRecord>(WARMUP(topicId));
export const saveWarmUp = (topicId: string, r: WarmUpRecord) => set(WARMUP(topicId), r);
export const saveTeachBack = (topicId: string, text: string | null) => set(TEACHBACK(topicId), text);
