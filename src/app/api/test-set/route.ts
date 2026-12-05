import { randomInt } from "node:crypto";
import { buildTestSet, publicTestSet } from "@/lib/scoring/ibp-test";
import { LIMITS, withRateLimit } from "@/lib/server/rate-limit";

/**
 * POST /api/test-set (F3.2)  →  { seed, set }
 * A fresh integration-by-parts Test. Answers stay on the server; the seed
 * comes back with the submission to /api/evaluate, which rebuilds the set.
 */
async function handle() {
  const seed = randomInt(1, 2 ** 31 - 1);
  return Response.json({ seed, set: publicTestSet(buildTestSet(seed)) });
}

export const POST = withRateLimit(LIMITS.testSet, handle);
