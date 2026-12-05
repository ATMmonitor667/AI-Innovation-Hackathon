import { Modality, type LiveConnectConfig } from "@google/genai";
import { LANGUAGES, type LanguageId } from "@/lib/i18n/languages";

/**
 * Gemini Live setup for the voice tutor, shared by the token route (which locks
 * it into the short-lived token) and the browser client.
 *
 * Silence control (decision in R1.2, option B of the team plan): the Live
 * session never receives microphone audio. It only gets text turns that the
 * Response Gate has approved, sent with sendClientContent, so it has nothing
 * to reply to on its own. Student speech is transcribed separately by
 * /api/transcribe. Automatic activity detection is also turned off, so even
 * stray audio could not start a reply.
 */

/** Model names change often: set them in .env.local. Defaults are only a starting point. */
export const DEFAULT_LIVE_MODEL = "gemini-live-2.5-flash-preview";
export const DEFAULT_TEXT_MODEL = "gemini-2.5-flash";

export function liveModel(): string {
  return process.env.GEMINI_LIVE_MODEL || DEFAULT_LIVE_MODEL;
}

export function textModel(): string {
  return process.env.GEMINI_TEXT_MODEL || DEFAULT_TEXT_MODEL;
}

export function isLanguageId(value: unknown): value is LanguageId {
  return LANGUAGES.some((l) => l.id === value);
}

export function languageLabel(id: LanguageId): string {
  return LANGUAGES.find((l) => l.id === id)?.label ?? "English";
}

export function tutorSystemInstruction(language: LanguageId): string {
  return [
    "You are the voice of a tutor for calculus and algorithms inside a study app.",
    "You speak only when the app sends you an instruction message. Each message says exactly what to say or ask.",
    "Follow the instruction and say nothing else: no greetings, no follow-up offers, no extra explanation.",
    "Reply in two sentences or fewer. Ask at most one question.",
    "Never state a corrected line or the final answer, even if asked.",
    `Speak ${languageLabel(language)}. Read math aloud in words, but keep standard math notation unchanged.`,
  ].join(" ");
}

export function tutorLiveConfig(language: LanguageId): LiveConnectConfig {
  return {
    responseModalities: [Modality.AUDIO],
    systemInstruction: tutorSystemInstruction(language),
    outputAudioTranscription: {},
    realtimeInputConfig: { automaticActivityDetection: { disabled: true } },
  };
}

/** A voice session's length cap (R5.2): the token expires then, and the client stops it first. */
export const VOICE_SESSION_MINUTES = 15;

/** Audio formats used by the Live API. */
export const LIVE_OUTPUT_SAMPLE_RATE = 24_000;
export const TRANSCRIBE_SAMPLE_RATE = 16_000;
