import { randomInt } from "node:crypto";
import { buildTestSet, publicTestSet } from "@/lib/scoring/ibp-test";

/**
 * POST /api/test-set (F3.2)  →  { seed, set }
 * A fresh integration-by-parts Test. Answers stay on the server; the seed
 * comes back with the submission to /api/evaluate, which rebuilds the set.
 */
export async function POST() {
  const seed = randomInt(1, 2 ** 31 - 1);
  return Response.json({ seed, set: publicTestSet(buildTestSet(seed)) });
}
