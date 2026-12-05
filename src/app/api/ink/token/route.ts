import { LIMITS, withRateLimit } from "@/lib/server/rate-limit";

/**
 * POST /api/ink/token  →  { appToken, strokesSessionId, expiresAt }
 *
 * Issues a short-lived Mathpix app token so the browser can send one line's
 * strokes straight to Mathpix (M1.2). The app key stays on the server. Check
 * the request shape against the Mathpix docs (v3/app-tokens) when keys are
 * available; with no keys this returns 503 and the pad offers typing.
 */
const MATHPIX_TOKEN_URL = "https://api.mathpix.com/v3/app-tokens";
const TOKEN_SECONDS = 300;

async function handle() {
  const appId = process.env.MATHPIX_APP_ID;
  const appKey = process.env.MATHPIX_APP_KEY;
  if (!appId || !appKey) return Response.json({ error: "missing_key" }, { status: 503 });

  try {
    const res = await fetch(MATHPIX_TOKEN_URL, {
      method: "POST",
      headers: { app_id: appId, app_key: appKey, "content-type": "application/json" },
      body: JSON.stringify({ include_strokes_session_id: true, expires: TOKEN_SECONDS }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`mathpix ${res.status}`);
    const body = (await res.json()) as { app_token?: string; strokes_session_id?: string; app_token_expires_at?: number | string };
    if (!body.app_token) throw new Error("no app_token");
    return Response.json({
      appToken: body.app_token,
      strokesSessionId: body.strokes_session_id,
      expiresAt: body.app_token_expires_at ?? Date.now() + TOKEN_SECONDS * 1000,
    });
  } catch (err) {
    console.error("[ink/token]", err);
    return Response.json({ error: "token_failed" }, { status: 502 });
  }
}

export const POST = withRateLimit(LIMITS.inkToken, handle);
