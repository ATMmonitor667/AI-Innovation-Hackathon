/**
 * After each spoken turn, compare the output transcript against the final
 * answer and the corrected line. Leaks are logged and counted in the eval.
 * The Live API streams audio as it is generated, so this runs after the fact.
 *
 * TODO(D): normalize LaTeX/plain-text forms before comparing.
 */
export function leaksAnswer(transcript: string, forbidden: string[]): boolean {
  const t = transcript.replace(/\s+/g, "").toLowerCase();
  return forbidden.some((f) => f && t.includes(f.replace(/\s+/g, "").toLowerCase()));
}
