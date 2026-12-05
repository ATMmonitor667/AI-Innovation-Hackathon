import type { Intent } from "./gate";

/**
 * Turn classifier: labels each finished transcript (or chat message) with an
 * intent and confidence. Runs after every finished turn.
 *
 * TODO(D): fast text model call with a fixed label set; add eval fixtures.
 */
export interface Classification {
  intent: Intent;
  confidence: number;
  turnEnded: boolean;
}

export async function classifyTurn(_text: string): Promise<Classification> {
  throw new Error("classifyTurn: not implemented yet");
}
