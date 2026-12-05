import type { LanguageId } from "@/lib/i18n/languages";
import type { SessionBus } from "@/lib/session/bus";
import type { TutorController } from "./controller";
import type { MicStatus, VoiceClient } from "./voice-client";

/**
 * Voice tutor (R3.1): ties one Live voice session to the tutor controller.
 * - The gate's permitted turns are spoken instead of typed.
 * - Student speech goes through the same classifier and gate as chat.
 * - Writing, typing or talking stops the tutor's audio at once.
 * - Tutor captions are logged as tutor_spoke (with the leak check).
 * - If the connection drops, it reconnects once with a short summary;
 *   if that fails, or the mic is blocked, it stays in Text mode.
 */
export interface VoiceTutor {
  start(language: LanguageId): Promise<boolean>;
  stop(): void;
}

export interface VoiceTutorOptions {
  bus: SessionBus;
  controller: TutorController;
  client: VoiceClient;
  onStatus?: (status: MicStatus) => void;
  onCaption?: (who: "student" | "tutor", text: string, final: boolean) => void;
  onError?: (message: string) => void;
  /** Wait before the single automatic reconnect. */
  reconnectDelayMs?: number;
}

export function createVoiceTutor(opts: VoiceTutorOptions): VoiceTutor {
  const { bus, controller, client } = opts;
  const delay = opts.reconnectDelayMs ?? 1500;
  let language: LanguageId = "en";
  let wanted = false;
  let reconnects = 0;

  const output = {
    sendTurn: (turn: string) => client.sendTurn(turn),
    stopAudio: () => client.stopAudio(),
  };

  client.onStatus((s) => opts.onStatus?.(s));
  client.onError((m) => opts.onError?.(m));
  client.onSpeechActivity((speaking) => bus.emit(speaking ? "speech_started" : "speech_stopped", { source: "voice" }));
  client.onTutorAudio((playing, cleared) => {
    controller.setTutorSpeaking(playing);
    if (cleared) bus.emit("tutor_interrupted", { source: "voice" });
  });
  client.onTranscript((who, text, final) => {
    opts.onCaption?.(who, text, final);
    if (!final) return;
    if (who === "student") bus.emit("transcript_final", { text, source: "voice", language });
    else controller.recordVoiceCaption(text);
  });
  client.onConnectionLost(() => {
    controller.attachVoice(null);
    controller.setTutorSpeaking(false);
    if (!wanted || reconnects >= 1) return;
    reconnects++;
    opts.onStatus?.("reconnecting");
    setTimeout(async () => {
      if (!wanted) return;
      if (await client.connect(language)) {
        client.primeContext(controller.summary());
        controller.attachVoice(output);
      } else {
        opts.onError?.("Voice unavailable. Continue in text.");
      }
    }, delay);
  });

  return {
    async start(lang) {
      if (controller.state.mode === "test") {
        opts.onError?.("Voice is off during the Test.");
        return false;
      }
      language = lang;
      wanted = true;
      reconnects = 0;
      const ok = await client.connect(lang);
      if (ok && wanted) controller.attachVoice(output);
      return ok;
    },
    stop() {
      wanted = false;
      controller.attachVoice(null);
      controller.setTutorSpeaking(false);
      client.disconnect();
    },
  };
}
