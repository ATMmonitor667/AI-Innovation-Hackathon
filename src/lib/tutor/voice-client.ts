/**
 * Browser voice client (Gemini Live over WebSocket), following Master Leeter:
 * - short-lived credential from /api/voice/token, never the long-lived key
 * - automatic responses disabled; the tutor speaks only when the gate allows
 * - input and output transcription on, mirrored as captions
 * - barge-in: stop playback the moment the student writes or talks
 *
 * TODO(D): port from Master Leeter's voice client; check the current
 * @google/genai Live and ephemeral-token APIs before wiring.
 */
export type MicStatus = "connecting" | "listening" | "speaking" | "muted" | "reconnecting" | "text-mode";

export interface VoiceClient {
  connect(language: string): Promise<void>;
  sendTurn(text: string): void;
  stopAudio(): void;
  disconnect(): void;
  onStatus(cb: (s: MicStatus) => void): void;
  onTranscript(cb: (who: "student" | "tutor", text: string, final: boolean) => void): void;
}
