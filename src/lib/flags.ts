/**
 * Feature flags for the stretch wave. Off by default on main; cutting a
 * feature means flipping a flag, not reverting code. NEXT_PUBLIC_ values are
 * inlined at build time, so change them in the host's settings and rebuild.
 */
export const FEATURES = {
  /** Spanish and French for the tutor (R5.1, P5.2). */
  langs: process.env.NEXT_PUBLIC_FEATURE_LANGS === "1",
  /** Algorithms course: heapsort Practice and the code tutor (R6.1, M5.x, P5.1). */
  dsa: process.env.NEXT_PUBLIC_FEATURE_DSA === "1",
} as const;
