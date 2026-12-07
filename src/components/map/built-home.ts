/** Where a built topic's pages live (an uploaded map reuses the sample course's built topics). */
export const BUILT_HOME: Record<string, string> = { "integration-by-parts": "calc2", heapsort: "dsa" };

/** The Watch → Practice → Test pages of a built topic. */
export const topicHref = (courseId: string, topicId: string, step: "watch" | "practice" | "test" = "watch") =>
  `/courses/${BUILT_HOME[topicId] ?? courseId}/${topicId}/${step}`;
