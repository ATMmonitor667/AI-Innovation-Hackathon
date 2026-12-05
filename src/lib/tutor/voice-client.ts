"use client";

import { GoogleGenAI, type LiveServerMessage, type Session } from "@google/genai";
import type { LanguageId } from "@/lib/i18n/languages";
import { downsample, encodeWav, pcm16Base64ToFloat32, UtteranceDetector } from "./audio";
import { LIVE_OUTPUT_SAMPLE_RATE, TRANSCRIBE_SAMPLE_RATE, tutorLiveConfig } from "./live-config";

/**
 * Browser voice client (Gemini Live over WebSocket):
 * - short-lived credential from /api/voice/token, never the long-lived key
 * - the Live session gets only text turns approved by the Response Gate and
 *   never hears the microphone, so it cannot reply on its own (R1.2, option B)
 * - student speech is cut into utterances in the browser and transcribed by
 *   /api/transcribe; speech start and end are reported for the gate
 * - tutor audio plays through a queue that stopAudio() clears at once (barge-in)
 * - output transcription is mirrored as captions
 */
export type MicStatus = "connecting" | "listening" | "speaking" | "muted" | "reconnecting" | "text-mode";

export interface VoiceClient {
  /** Resolves true when the Live session is open, false when it fell back to Text mode. */
  connect(language: LanguageId): Promise<boolean>;
  /** Sends a permitted tutor turn; the model speaks it. Returns false when not connected. */
  sendTurn(text: string): boolean;
  /** Adds context without asking for a reply (used after a reconnect). */
  primeContext(text: string): void;
  readonly connected: boolean;
  stopAudio(): void;
  disconnect(): void;
  onStatus(cb: (s: MicStatus) => void): void;
  /** `languageCode` is the language the Live API heard in the tutor's speech, when it reports one. */
  onTranscript(cb: (who: "student" | "tutor", text: string, final: boolean, languageCode?: string) => void): void;
  /** The student started or stopped talking (for the gate's studentSpeaking). */
  onSpeechActivity(cb: (speaking: boolean) => void): void;
  /** Tutor audio started or finished playing; `cleared` is true when stopAudio() cut it off. */
  onTutorAudio(cb: (playing: boolean, cleared: boolean) => void): void;
  onError(cb: (message: string) => void): void;
  /** The Live session closed without disconnect() being called. */
  onConnectionLost(cb: () => void): void;
}

interface TokenResponse {
  token: string;
  model: string;
}

export function createVoiceClient(): VoiceClient {
  let statusCb: (s: MicStatus) => void = () => {};
  let transcriptCb: (who: "student" | "tutor", text: string, final: boolean, languageCode?: string) => void = () => {};
  let speechCb: (speaking: boolean) => void = () => {};
  let tutorAudioCb: (playing: boolean, cleared: boolean) => void = () => {};
  let errorCb: (message: string) => void = () => {};
  let lostCb: () => void = () => {};

  let session: Session | null = null;
  let playerCtx: AudioContext | null = null;
  let player: AudioWorkletNode | null = null;
  let micCtx: AudioContext | null = null;
  let micStream: MediaStream | null = null;
  let language: LanguageId = "en";
  let tutorCaption = "";
  let tutorCaptionLanguage: string | undefined;
  let micOn = false;
  let closedByUs = false;
  /** After stopAudio(), the rest of the current turn's audio is dropped as it arrives. */
  let muteRestOfTurn = false;

  const setStatus = (s: MicStatus) => statusCb(s);
  const idleStatus = (): MicStatus => (micOn ? "listening" : "text-mode");

  function handleMessage(msg: LiveServerMessage) {
    // The server warns before closing (e.g. the session cap); the close then triggers one reconnect.
    if (msg.goAway) errorCb(`Voice session ending soon (${msg.goAway.timeLeft ?? "shortly"}).`);
    const content = msg.serverContent;
    if (!content) return;

    for (const part of content.modelTurn?.parts ?? []) {
      const data = part.inlineData;
      if (data?.data && data.mimeType?.startsWith("audio/pcm") && !muteRestOfTurn) {
        player?.port.postMessage({ type: "push", samples: pcm16Base64ToFloat32(data.data) });
      }
    }

    if (content.outputTranscription?.text) {
      tutorCaption += content.outputTranscription.text;
      tutorCaptionLanguage = content.outputTranscription.languageCode ?? tutorCaptionLanguage;
      transcriptCb("tutor", tutorCaption, false);
    }

    if (content.interrupted) player?.port.postMessage({ type: "clear" });

    if (content.turnComplete) {
      if (tutorCaption) transcriptCb("tutor", tutorCaption.trim(), true, tutorCaptionLanguage);
      tutorCaption = "";
      tutorCaptionLanguage = undefined;
      muteRestOfTurn = false;
    }
  }

  async function startPlayer() {
    playerCtx = new AudioContext({ sampleRate: LIVE_OUTPUT_SAMPLE_RATE });
    await playerCtx.audioWorklet.addModule("/pcm-player-worklet.js");
    player = new AudioWorkletNode(playerCtx, "pcm-player", { outputChannelCount: [1] });
    player.connect(playerCtx.destination);
    player.port.onmessage = (e: MessageEvent<{ type: string; cleared?: boolean }>) => {
      if (e.data.type === "playing") {
        setStatus("speaking");
        tutorAudioCb(true, false);
      } else if (e.data.type === "drained") {
        setStatus(idleStatus());
        tutorAudioCb(false, Boolean(e.data.cleared));
      }
    };
  }

  async function startMic(): Promise<boolean> {
    try {
      micStream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
    } catch {
      return false;
    }
    micCtx = new AudioContext();
    await micCtx.audioWorklet.addModule("/mic-capture-worklet.js");
    const source = micCtx.createMediaStreamSource(micStream);
    const capture = new AudioWorkletNode(micCtx, "mic-capture");
    const rate = micCtx.sampleRate;
    const detector = new UtteranceDetector({ sampleRate: rate });
    capture.port.onmessage = (e: MessageEvent<Float32Array>) => {
      for (const event of detector.push(e.data)) {
        if (event.type === "speech_start") speechCb(true);
        else if (event.type === "speech_discarded") speechCb(false);
        else {
          speechCb(false);
          void transcribe(downsample(event.audio, rate, TRANSCRIBE_SAMPLE_RATE));
        }
      }
    };
    source.connect(capture);
    micOn = true;
    return true;
  }

  async function transcribe(samples: Float32Array) {
    const wav = encodeWav(samples, TRANSCRIBE_SAMPLE_RATE);
    try {
      const res = await fetch(`/api/transcribe?language=${language}`, {
        method: "POST",
        signal: AbortSignal.timeout(15_000),
        headers: { "content-type": "audio/wav" },
        body: new Blob([wav.buffer as ArrayBuffer], { type: "audio/wav" }),
      });
      if (res.status === 429) throw new Error("too many requests, wait a moment");
      if (!res.ok) throw new Error(`transcribe ${res.status}`);
      const { text } = (await res.json()) as { text: string };
      if (text) transcriptCb("student", text, true);
    } catch (err) {
      errorCb(`Couldn't transcribe that: ${String(err)}`);
    }
  }

  function release() {
    session = null;
    player?.disconnect();
    player = null;
    void playerCtx?.close();
    playerCtx = null;
    micStream?.getTracks().forEach((t) => t.stop());
    micStream = null;
    void micCtx?.close();
    micCtx = null;
    micOn = false;
  }

  return {
    async connect(lang) {
      language = lang;
      closedByUs = false;
      setStatus("connecting");
      try {
        // Start audio first, while still inside the click that called connect():
        // browsers only allow audio to start from a user gesture.
        await startPlayer();

        const res = await fetch("/api/voice/token", {
          method: "POST",
          signal: AbortSignal.timeout(8_000),
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ language: lang }),
        });
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
          throw new Error(body.message ?? body.error ?? `token ${res.status}`);
        }
        const { token, model } = (await res.json()) as TokenResponse;

        const ai = new GoogleGenAI({ apiKey: token, httpOptions: { apiVersion: "v1alpha" } });
        session = await ai.live.connect({
          model,
          config: tutorLiveConfig(lang),
          callbacks: {
            onmessage: handleMessage,
            onerror: (e) => errorCb(`Voice error: ${e.message ?? "unknown"}`),
            onclose: (e) => {
              if (closedByUs) return;
              errorCb(`Voice connection lost (${e.code}${e.reason ? `: ${e.reason}` : ""}).`);
              release();
              setStatus("text-mode");
              lostCb();
            },
          },
        });

        // Mic blocked: the tutor can't hear the student, so use Text mode (plan: "Mic blocked").
        if (!(await startMic())) {
          closedByUs = true;
          session.close();
          throw new Error("microphone blocked");
        }
        setStatus(idleStatus());
        return true;
      } catch (err) {
        const reason = (err instanceof Error ? err.message : String(err)).replace(/\.$/, "");
        errorCb(`Voice unavailable: ${reason}. Continue in text.`);
        release();
        setStatus("text-mode");
        return false;
      }
    },

    get connected() {
      return session !== null;
    },

    sendTurn(text) {
      if (!session) return false;
      tutorCaption = "";
      muteRestOfTurn = false;
      session.sendClientContent({ turns: [{ role: "user", parts: [{ text }] }], turnComplete: true });
      return true;
    },

    primeContext(text) {
      session?.sendClientContent({ turns: [{ role: "user", parts: [{ text }] }], turnComplete: false });
    },

    stopAudio() {
      muteRestOfTurn = true;
      player?.port.postMessage({ type: "clear" });
    },

    disconnect() {
      closedByUs = true;
      session?.close();
      release();
      setStatus("text-mode");
    },

    onStatus(cb) {
      statusCb = cb;
    },
    onTranscript(cb) {
      transcriptCb = cb;
    },
    onSpeechActivity(cb) {
      speechCb = cb;
    },
    onTutorAudio(cb) {
      tutorAudioCb = cb;
    },
    onError(cb) {
      errorCb = cb;
    },
    onConnectionLost(cb) {
      lostCb = cb;
    },
  };
}
