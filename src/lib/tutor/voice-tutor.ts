import { LANGUAGES, type LanguageId } from "@/lib/i18n/languages";
import type { SessionBus } from "@/lib/session/bus";
import type { TutorController } from "./controller";
import { VOICE_SESSION_MINUTES } from "./live-config";
import type { MicStatus, VoiceClient } from "./voice-client";

/**
 * Voice tutor: ties one Live voice session to the tutor controller.
 *
 * R3.1
 * - The gate's permitted turns are spoken instead of typed.
 * - Student speech goes through the same classifier and gate as chat.
 * - Writing, typing or talking stops the tutor's audio at once.
 * - Tutor captions are logged as tutor_spoke (with the leak check).
 * - If the connection drops, it reconnects once with a short summary;
 *   if that fails, or the mic is blocked, it stays in Text mode.
 * R5.1
 * - Switching language reconnects the voice in the new language, with the
 *   same summary, so no work is lost. (The language is locked into each
 *   voice token, so a new session is needed.)
 * - If a reply still comes back in the wrong language, it reconnects once
 *   more for that switch.
 * R5.2
 * - A session stops after VOICE_SESSION_MINUTES; the student can restart it.
 */
export interface VoiceTutor {
  start(language: LanguageId): Promise<boolean>;
  /** Moves the voice session to another language, keeping the problem's context. */
  switchLanguage(language: LanguageId): Promise<boolean>;
  stop(): void;
}

export interface VoiceTutorOptions {
  bus: SessionBus;
  controller: TutorController;
  client: VoiceClient;
  onStatus?: (status: MicStatus) => void;
  onCaption?: (who: "student" | "tutor", text: string, final: boolean) => void;
  onError?: (message: string) => void;
  /** Called when the session ends on its own (cap reached or reconnect failed). */
  onEnded?: (reason: "time_cap" | "connection_lost") => void;
  /** Wait before the single automatic reconnect. */
  reconnectDelayMs?: number;
  sessionMinutes?: number;
}

/** "es-US" → "es". Returns undefined for codes we don't support. */
export function languageFromCode(code: string | undefined): LanguageId | undefined {
  const base = code?.toLowerCase().split(/[-_]/)[0];
  return LANGUAGES.find((l) => l.id === base)?.id;
}

export function createVoiceTutor(opts: VoiceTutorOptions): VoiceTutor {
  const { bus, controller, client } = opts;
  const delay = opts.reconnectDelayMs ?? 1500;
  const capMs = (opts.sessionMinutes ?? VOICE_SESSION_MINUTES) * 60_000;
  let language: LanguageId = "en";
  let wanted = false;
  let dropReconnects = 0;
  let languageFixes = 0;
  let capTimer: ReturnType<typeof setTimeout> | undefined;
  let busy = false;

  const output = {
    sendTurn: (turn: string) => client.sendTurn(turn),
    stopAudio: () => client.stopAudio(),
  };

  function detach() {
    controller.attachVoice(null);
    controller.setTutorSpeaking(false);
  }

  function armCap() {
    clearTimeout(capTimer);
    capTimer = setTimeout(() => {
      if (!wanted) return;
      wanted = false;
      detach();
      client.disconnect();
      opts.onError?.(`Voice stopped after ${opts.sessionMinutes ?? VOICE_SESSION_MINUTES} minutes. Start it again, or continue in text.`);
      opts.onEnded?.("time_cap");
    }, capMs);
  }

  /** New session in `lang`, primed with the problem so far. */
  async function reconnect(lang: LanguageId): Promise<boolean> {
    busy = true;
    try {
      detach();
      client.disconnect();
      opts.onStatus?.("reconnecting");
      const ok = await client.connect(lang);
      if (!ok || !wanted) return false;
      language = lang;
      client.primeContext(controller.summary());
      controller.attachVoice(output);
      armCap();
      return true;
    } finally {
      busy = false;
    }
  }

  client.onStatus((s) => opts.onStatus?.(s));
  client.onError((m) => opts.onError?.(m));
  client.onSpeechActivity((speaking) => bus.emit(speaking ? "speech_started" : "speech_stopped", { source: "voice" }));
  client.onTutorAudio((playing, cleared) => {
    controller.setTutorSpeaking(playing);
    if (cleared) bus.emit("tutor_interrupted", { source: "voice" });
  });
  client.onTranscript((who, text, final, languageCode) => {
    opts.onCaption?.(who, text, final);
    if (!final) return;
    if (who === "student") {
      bus.emit("transcript_final", { text, source: "voice", language });
      return;
    }
    controller.recordVoiceCaption(text);
    const heard = languageFromCode(languageCode);
    if (heard && heard !== language && wanted && !busy && languageFixes < 1) {
      languageFixes++;
      bus.emit("gate_decision", { trigger: "wrong_language", action: "reconnect", expected: language, heard });
      void reconnect(language);
    }
  });
  client.onConnectionLost(() => {
    detach();
    if (!wanted || busy) return;
    if (dropReconnects >= 1) {
      opts.onEnded?.("connection_lost");
      return;
    }
    dropReconnects++;
    opts.onStatus?.("reconnecting");
    setTimeout(async () => {
      if (!wanted) return;
      if (!(await reconnect(language))) {
        opts.onError?.("Voice unavailable. Continue in text.");
        opts.onEnded?.("connection_lost");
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
      dropReconnects = 0;
      languageFixes = 0;
      const ok = await client.connect(lang);
      if (ok && wanted) {
        controller.attachVoice(output);
        armCap();
      }
      return ok;
    },

    async switchLanguage(lang) {
      if (!wanted || lang === language) {
        language = lang;
        return true;
      }
      languageFixes = 0;
      const ok = await reconnect(lang);
      if (!ok) opts.onError?.("Couldn't switch the voice language. Continue in text.");
      return ok;
    },

    stop() {
      wanted = false;
      clearTimeout(capTimer);
      detach();
      client.disconnect();
    },
  };
}
