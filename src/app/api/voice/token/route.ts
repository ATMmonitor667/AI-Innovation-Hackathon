import { GoogleGenAI } from "@google/genai";
import { isLanguageId, liveModel, tutorLiveConfig, VOICE_SESSION_MINUTES } from "@/lib/tutor/live-config";
import { LIMITS, withRateLimit } from "@/lib/server/rate-limit";

/**
 * POST /api/voice/token  { language?: "en" | "es" | "fr" }
 *
 * Issues a single-use, short-lived Gemini Live token. The long-lived
 * GEMINI_API_KEY never leaves the server. The tutor's model and setup are
 * locked into the token, so a browser holding it cannot change the system
 * instruction or turn automatic replies back on.
 *
 * Rate-limited per browser session and per IP (R5.2).
 */
const START_WITHIN_SECONDS = 60;

export const POST = withRateLimit(LIMITS.voiceToken, async (request: Request) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return Response.json({ error: "missing_key", message: "GEMINI_API_KEY is not set on the server." }, { status: 503 });
  }

  const body: unknown = await request.json().catch(() => ({}));
  const requested = (body as { language?: unknown })?.language ?? "en";
  if (!isLanguageId(requested)) {
    return Response.json({ error: "bad_language" }, { status: 400 });
  }

  const model = liveModel();
  const now = Date.now();
  const expireTime = new Date(now + VOICE_SESSION_MINUTES * 60_000).toISOString();

  try {
    const ai = new GoogleGenAI({ apiKey, httpOptions: { apiVersion: "v1alpha" } });
    const token = await ai.authTokens.create({
      config: {
        uses: 1,
        expireTime,
        newSessionExpireTime: new Date(now + START_WITHIN_SECONDS * 1000).toISOString(),
        liveConnectConstraints: { model, config: tutorLiveConfig(requested) },
        // Lock exactly the fields set above.
        lockAdditionalFields: [],
      },
    });
    if (!token.name) throw new Error("Token response had no name");
    return Response.json({ token: token.name, model, language: requested, expireTime });
  } catch (err) {
    console.error("[voice/token]", err);
    return Response.json({ error: "token_failed" }, { status: 502 });
  }
});
