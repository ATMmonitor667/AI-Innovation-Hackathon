/**
 * Session state lives in the browser for the demo (IndexedDB via idb-keyval)
 * plus server memory. No accounts, no database. Audio is never stored.
 * TODO(A/D): course, lines, verdicts, event log, Test attempts (first and latest).
 */
export const STORAGE_KEYS = {
  course: (courseId: string) => `course:${courseId}`,
  session: (sessionId: string) => `session:${sessionId}`,
  attempts: (topicId: string) => `attempts:${topicId}`,
} as const;
