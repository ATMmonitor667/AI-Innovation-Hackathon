"use client";

import { useEffect, useRef, useState } from "react";
import { EventLog } from "@/components/session/EventLog";
import { LANGUAGES, type LanguageId } from "@/lib/i18n/languages";
import { clearEvents } from "@/lib/session/store";
import { useSession } from "@/lib/session/use-session";
import { createVoiceClient, type MicStatus, type VoiceClient } from "@/lib/tutor/voice-client";

const SESSION_ID = "dev-voice";

const SCRIPTED: Record<LanguageId, string> = {
  en: "You've got u and v right. What sign goes in front of the integral on line 3?",
  es: "Tienes bien u y v. ¿Qué signo va delante de la integral en la línea 3?",
  fr: "Tu as bien u et v. Quel signe va devant l'intégrale à la ligne 3 ?",
};

interface Caption {
  who: "student" | "tutor";
  text: string;
  final: boolean;
}

/**
 * R1.2 voice spike. Done when: in a 5-minute test the tutor never speaks
 * unless "Speak" is pressed, and captions match speech both ways.
 * Unprompted audio (tutor audio with no pending turn) is counted on screen.
 */
export function VoiceSpike() {
  const { bus, events, loaded } = useSession(SESSION_ID);
  const clientRef = useRef<VoiceClient | null>(null);
  const awaitingReply = useRef(false);
  const [status, setStatus] = useState<MicStatus>("text-mode");
  const [connected, setConnected] = useState(false);
  const [language, setLanguage] = useState<LanguageId>("en");
  const [captions, setCaptions] = useState<Caption[]>([]);
  const [studentSpeaking, setStudentSpeaking] = useState(false);
  const [unprompted, setUnprompted] = useState(0);
  const [errors, setErrors] = useState<string[]>([]);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);

  useEffect(() => {
    if (startedAt === null) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [startedAt]);

  useEffect(() => () => clientRef.current?.disconnect(), []);

  function setupClient(): VoiceClient {
    const client = createVoiceClient();
    client.onStatus(setStatus);
    client.onError((message) => setErrors((e) => [...e.slice(-4), message]));
    client.onSpeechActivity((speaking) => {
      setStudentSpeaking(speaking);
      bus.emit(speaking ? "speech_started" : "speech_stopped");
    });
    client.onTutorAudio((playing, cleared) => {
      if (playing && !awaitingReply.current) {
        setUnprompted((n) => n + 1);
        bus.emit("gate_decision", { action: "unprompted_tutor_audio" });
      }
      if (playing) awaitingReply.current = false;
      if (cleared) bus.emit("tutor_interrupted", {});
    });
    client.onTranscript((who, text, final) => {
      setCaptions((list) => {
        const last = list.at(-1);
        const next = { who, text, final };
        return last && last.who === who && !last.final ? [...list.slice(0, -1), next] : [...list, next];
      });
      if (!final) return;
      if (who === "student") bus.emit("transcript_final", { text, language });
      else bus.emit("tutor_spoke", { text, language });
    });
    return client;
  }

  async function connect() {
    const client = clientRef.current ?? (clientRef.current = setupClient());
    setErrors([]);
    if (!(await client.connect(language))) return;
    bus.emit("session_started", { kind: "voice_spike", language });
    setConnected(true);
    setStartedAt(Date.now());
    setNow(Date.now());
    setUnprompted(0);
  }

  function disconnect() {
    clientRef.current?.disconnect();
    setConnected(false);
    setStartedAt(null);
  }

  function speak() {
    const sentence = SCRIPTED[language];
    awaitingReply.current = true;
    bus.emit("gate_decision", { action: "speak", purpose: "question_about_line", source: "button" });
    clientRef.current?.sendTurn(`Say exactly this sentence, and nothing else: "${sentence}"`);
  }

  function stopAudio() {
    clientRef.current?.stopAudio();
  }

  const elapsed = startedAt ? Math.max(0, Math.floor((now - startedAt) / 1000)) : 0;
  const voiceUp = connected && status !== "text-mode";

  return (
    <div className="grid gap-4">
      <section className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface p-4">
        <label className="flex items-center gap-2 text-sm">
          Language
          <select
            value={language}
            disabled={connected}
            onChange={(e) => setLanguage(e.target.value as LanguageId)}
            className="rounded-lg border border-line bg-surface px-2 py-1"
          >
            {LANGUAGES.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
        </label>
        {connected ? (
          <Button onClick={disconnect}>Disconnect</Button>
        ) : (
          <Button onClick={connect} primary>
            Connect mic and voice
          </Button>
        )}
        <Button onClick={speak} disabled={!voiceUp} primary>
          Speak scripted sentence
        </Button>
        <Button onClick={stopAudio} disabled={!voiceUp}>
          Stop audio
        </Button>
      </section>

      <section className="grid gap-2 rounded-xl border border-line bg-surface p-4 text-sm sm:grid-cols-4" aria-live="polite">
        <Stat label="Mic status" value={statusLabel(status)} />
        <Stat label="Student" value={studentSpeaking ? "Talking" : "Quiet"} />
        <Stat label="Test time" value={`${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, "0")}`} />
        <Stat label="Unprompted tutor replies" value={String(unprompted)} warn={unprompted > 0} />
      </section>

      {errors.length > 0 && (
        <ul className="rounded-xl border border-revise bg-revise-bg p-3 text-sm text-revise">
          {errors.map((e, i) => (
            <li key={i}>{e}</li>
          ))}
        </ul>
      )}

      <section className="rounded-xl border border-line bg-surface p-4" aria-label="Captions">
        <h2 className="mb-2 text-sm font-semibold">Captions</h2>
        <ol className="max-h-72 space-y-2 overflow-y-auto text-sm">
          {captions.length === 0 && <li className="text-muted">Nothing said yet.</li>}
          {captions.map((c, i) => (
            <li key={i} className={c.final ? "" : "text-muted"}>
              <span className="font-semibold">{c.who === "tutor" ? "Tutor" : "You"}:</span> {c.text}
            </li>
          ))}
        </ol>
      </section>

      <EventLog
        events={events}
        loaded={loaded}
        onClear={async () => {
          await clearEvents(SESSION_ID);
          window.location.reload();
        }}
      />
    </div>
  );
}

function statusLabel(s: MicStatus): string {
  return { connecting: "Connecting", listening: "Listening", speaking: "Speaking", muted: "Muted", reconnecting: "Reconnecting", "text-mode": "Text mode" }[s];
}

function Stat({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div>
      <div className="text-xs text-muted">{label}</div>
      <div className={`font-semibold ${warn ? "text-revise" : ""}`}>{value}</div>
    </div>
  );
}

function Button({ children, onClick, disabled, primary }: { children: React.ReactNode; onClick: () => void; disabled?: boolean; primary?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`rounded-lg px-3 py-2 text-sm disabled:opacity-40 ${primary ? "bg-primary text-white" : "border border-line hover:bg-paper"}`}
    >
      {children}
    </button>
  );
}
