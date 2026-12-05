import { GoogleGenAI } from "@google/genai";
import { isLanguageId, languageLabel, textModel } from "@/lib/tutor/live-config";
import { LIMITS, withRateLimit } from "@/lib/server/rate-limit";

/**
 * POST /api/transcribe?language=en   body: one utterance as audio/wav (16 kHz mono)
 *
 * Student speech goes here instead of to the tutor's Live session (R1.2,
 * option B), so the tutor can never hear the student and reply on its own.
 * Returns { text }. Audio is never stored.
 *
 * Rate-limited per browser session and per IP (R5.2).
 */
const MAX_BYTES = 1_500_000; // about 45 seconds of 16 kHz 16-bit mono

export const POST = withRateLimit(LIMITS.transcribe, async (request: Request) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return Response.json({ error: "missing_key", message: "GEMINI_API_KEY is not set on the server." }, { status: 503 });
  }

  const language = new URL(request.url).searchParams.get("language") ?? "en";
  if (!isLanguageId(language)) return Response.json({ error: "bad_language" }, { status: 400 });

  const mimeType = request.headers.get("content-type")?.split(";")[0] ?? "";
  if (!mimeType.startsWith("audio/")) return Response.json({ error: "expected_audio" }, { status: 415 });

  const audio = Buffer.from(await request.arrayBuffer());
  if (audio.byteLength === 0) return Response.json({ text: "" });
  if (audio.byteLength > MAX_BYTES) return Response.json({ error: "too_long" }, { status: 413 });

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: textModel(),
      contents: [
        {
          role: "user",
          parts: [
            { inlineData: { mimeType, data: audio.toString("base64") } },
            {
              text:
                `Transcribe this student's speech exactly as spoken. They are most likely speaking ${languageLabel(language)}, ` +
                "possibly mixing in English math words. Write math as spoken words, e.g. \"e to the 2x\". " +
                "Return only the transcript. If there is no speech, return nothing.",
            },
          ],
        },
      ],
      config: { temperature: 0 },
    });
    return Response.json({ text: (response.text ?? "").trim() });
  } catch (err) {
    console.error("[transcribe]", err);
    return Response.json({ error: "transcribe_failed" }, { status: 502 });
  }
});
