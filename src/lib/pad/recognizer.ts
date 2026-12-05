import type { Stroke } from "./ink";

/**
 * Handwriting recognition for one pad row (M1.2), browser side. Gets a
 * short-lived token from /api/ink/token, then sends the row's strokes to
 * Mathpix's strokes endpoint. Check the payload against the Mathpix docs
 * (v3/strokes) once keys are available. Time per line is returned so the
 * spike can record it.
 */
const MATHPIX_STROKES_URL = "https://api.mathpix.com/v3/strokes";

export interface Reading {
  latex: string;
  confidence: number;
  ms: number;
}

export class RecognizerUnavailable extends Error {}

interface Token {
  appToken: string;
  strokesSessionId?: string;
  expiresAt: number;
}

let token: Token | null = null;

async function getToken(): Promise<Token> {
  if (token && token.expiresAt - Date.now() > 20_000) return token;
  const res = await fetch("/api/ink/token", { method: "POST", signal: AbortSignal.timeout(8000) });
  if (res.status === 503) throw new RecognizerUnavailable("Handwriting needs a Mathpix key. Type this line instead.");
  if (!res.ok) throw new Error(`token ${res.status}`);
  const t = (await res.json()) as Token;
  token = { ...t, expiresAt: typeof t.expiresAt === "string" ? Date.parse(t.expiresAt) : t.expiresAt };
  return token;
}

/** Mathpix wants parallel x and y arrays per stroke. */
export function toMathpixStrokes(strokes: Stroke[]) {
  return {
    strokes: {
      x: strokes.map((s) => s.map(([x]) => Math.round(x))),
      y: strokes.map((s) => s.map(([, y]) => Math.round(y))),
    },
  };
}

export async function recognizeRow(strokes: Stroke[]): Promise<Reading> {
  const started = performance.now();
  const t = await getToken();
  const res = await fetch(MATHPIX_STROKES_URL, {
    method: "POST",
    headers: {
      app_token: t.appToken,
      ...(t.strokesSessionId ? { strokes_session_id: t.strokesSessionId } : {}),
      "content-type": "application/json",
    },
    body: JSON.stringify({ strokes: toMathpixStrokes(strokes), formats: ["latex_styled"] }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`strokes ${res.status}`);
  const body = (await res.json()) as { latex_styled?: string; confidence?: number; error?: string };
  if (body.error || !body.latex_styled) throw new Error(body.error ?? "no reading");
  return { latex: body.latex_styled, confidence: body.confidence ?? 0, ms: Math.round(performance.now() - started) };
}
