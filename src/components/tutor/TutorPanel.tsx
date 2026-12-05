"use client";

import { useEffect, useRef, useState } from "react";
import type { Mode, SessionEvent } from "@/lib/contracts";
import { LANGUAGES, type LanguageId } from "@/lib/i18n/languages";
import { getStudyLanguage, setStudyLanguage, subscribeStudyLanguage } from "@/lib/i18n/study-language";
import type { SessionBus } from "@/lib/session/bus";
import { classifyTurn } from "@/lib/tutor/classifier";
import type { GroundingSentence } from "@/lib/tutor/context";
import { createTutorController, type TutorController, type TutorProblem } from "@/lib/tutor/controller";
import { requestTutorReply } from "@/lib/tutor/tutor-client";
import { createVoiceClient, type MicStatus } from "@/lib/tutor/voice-client";
import { createVoiceTutor, type VoiceTutor } from "@/lib/tutor/voice-tutor";
import { RecapCard } from "./RecapCard";

interface Entry {
  who: "student" | "tutor";
  text: string;
  note?: string;
}

/** The transcript is built from the session log, so chat and voice share one list. */
function transcript(events: SessionEvent[]): Entry[] {
  return events.flatMap((e): Entry[] => {
    const text = typeof e.payload.text === "string" ? e.payload.text : "";
    if (!text) return [];
    if (e.type === "transcript_final") return [{ who: "student", text, note: e.payload.source === "voice" ? "spoken" : undefined }];
    if (e.type === "tutor_spoke") {
      const notes = [e.payload.fallback ? "offline reply" : "", e.payload.leak ? "leak flagged" : ""].filter(Boolean);
      return [{ who: "tutor", text, note: notes.join(", ") || undefined }];
    }
    return [];
  });
}

const STATUS_LABEL: Record<MicStatus, string> = {
  connecting: "Connecting",
  listening: "Listening",
  speaking: "Speaking",
  muted: "Muted",
  reconnecting: "Reconnecting",
  "text-mode": "Text mode",
};

/** Sessions whose opening line was already given (survives React's dev double-mount). */
const startedSessions = new Set<string>();

/**
 * Tutor panel: transcript, chat box and voice. The Response Gate decides
 * whether the tutor replies; in a Test the tutor is off and voice never starts.
 */
export function TutorPanel({
  bus,
  events,
  problem,
  language: initialLanguage = "en",
  mode = "practice",
  subject = "calculus",
  grounding,
  showLanguages = true,
  onPracticeAction,
}: {
  bus: SessionBus;
  events: SessionEvent[];
  problem: TutorProblem;
  language?: LanguageId;
  mode?: Mode;
  subject?: "calculus" | "algorithms";
  grounding?: GroundingSentence[];
  /** Show the English | Español | Français switch. On by default now that the study language is a setting. */
  showLanguages?: boolean;
  onPracticeAction?: (action: "next-problem" | "start-test" | "replay-lesson") => void;
}) {
  const [draft, setDraft] = useState("");
  const [micStatus, setMicStatus] = useState<MicStatus>("text-mode");
  const [voiceOn, setVoiceOn] = useState(false);
  const [liveCaption, setLiveCaption] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [language, setLanguage] = useState<LanguageId>(initialLanguage);
  const languageRef = useRef(language);
  const groundingRef = useRef(grounding);
  const problemRef = useRef(problem);
  const controllerRef = useRef<TutorController | null>(null);
  const voiceRef = useRef<VoiceTutor | null>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const entries = transcript(events);
  const complete = events.findLast((e) => e.type === "practice_complete");

  useEffect(() => {
    languageRef.current = language;
    groundingRef.current = grounding;
  }, [language, grounding]);

  useEffect(() => {
    // The study language chosen before the lesson video (or earlier here) is
    // where the tutor starts, so its first message is already in that language.
    const stored = getStudyLanguage();
    if (stored) languageRef.current = stored;
    const controller = createTutorController({
      bus,
      problem: problemRef.current,
      mode,
      language: () => languageRef.current,
      subject,
      grounding: () => groundingRef.current ?? [],
      classify: classifyTurn,
      reply: requestTutorReply,
    });
    controllerRef.current = controller;
    if (mode === "practice" && !startedSessions.has(bus.sessionId)) {
      startedSessions.add(bus.sessionId);
      controller.start();
    }
    const timer = setInterval(() => controller.tick(), 1000);
    // R5.1: the menu and spoken requests both publish language_changed; the
    // tutor's next turn and the voice session follow it. The pad stays as it is.
    const offLanguage = bus.subscribe("language_changed", (e) => {
      const to = e.payload.to;
      if (to !== "en" && to !== "es" && to !== "fr") return;
      languageRef.current = to;
      setLanguage(to);
      setStudyLanguage(to);
      void voiceRef.current?.switchLanguage(to);
    });
    // Bring the panel's own state in line with the stored choice, and follow
    // it if it changes elsewhere (the video's language picker, another tab).
    const follow = (to: LanguageId | null) => {
      if (to && to !== language) bus.emit("language_changed", { from: language, to, source: "settings" });
    };
    follow(stored);
    const offStored = subscribeStudyLanguage(() => {
      const to = getStudyLanguage();
      if (to && to !== languageRef.current) bus.emit("language_changed", { from: languageRef.current, to, source: "settings" });
    });
    return () => {
      offLanguage();
      offStored();
      clearInterval(timer);
      voiceRef.current?.stop();
      voiceRef.current = null;
      controller.dispose();
      controllerRef.current = null;
    };
    // subject is fixed for a page; the controller is rebuilt only for a new bus or mode.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bus, mode]);

  // A new problem keeps the session (hint counts, solved problems) and resets the rest.
  useEffect(() => {
    const id = (p: TutorProblem) => p.id ?? p.latex;
    if (id(problem) === id(problemRef.current)) return;
    problemRef.current = problem;
    controllerRef.current?.nextProblem(problem);
  }, [problem]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [entries.length, liveCaption]);

  async function toggleVoice() {
    const controller = controllerRef.current;
    if (!controller || mode === "test") return;
    if (voiceOn) {
      voiceRef.current?.stop();
      voiceRef.current = null;
      setVoiceOn(false);
      setLiveCaption(null);
      return;
    }
    setVoiceError(null);
    const voice = createVoiceTutor({
      bus,
      controller,
      client: createVoiceClient(),
      onStatus: setMicStatus,
      onError: setVoiceError,
      onCaption: (who, text, final) => setLiveCaption(who === "tutor" && !final ? text : null),
    });
    voiceRef.current = voice;
    const ok = await voice.start(languageRef.current);
    setVoiceOn(ok);
    if (!ok) voiceRef.current = null;
  }

  function send(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || mode === "test") return;
    bus.emit("transcript_final", { text, source: "chat", language });
    setDraft("");
  }

  if (mode === "test") {
    return (
      <section className="rounded-xl border border-line bg-surface p-4 text-sm text-muted" aria-label="Tutor">
        The tutor is off during the Test.
      </section>
    );
  }

  return (
    <section className="study-surface flex min-w-0 flex-col p-4" aria-label="Tutor">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">Tutor</h2>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {showLanguages && (
            <div role="group" aria-label="Tutor language" className="flex overflow-hidden rounded-lg border border-line">
              {LANGUAGES.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  aria-pressed={language === l.id}
                  onClick={() => language !== l.id && bus.emit("language_changed", { from: language, to: l.id, source: "menu" })}
                  className={`px-2 py-1.5 ${language === l.id ? "bg-primary text-white" : "hover:bg-paper"}`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          )}
          <span className="text-muted" aria-live="polite">
            Mic: {STATUS_LABEL[micStatus]}
          </span>
          <button
            type="button"
            onClick={toggleVoice}
            disabled={micStatus === "connecting" || micStatus === "reconnecting"}
            aria-pressed={voiceOn}
            className={`rounded-lg px-3 py-1.5 disabled:opacity-40 ${voiceOn ? "border border-line" : "bg-primary text-white"}`}
          >
            {voiceOn ? "Stop voice" : "Start voice"}
          </button>
        </div>
      </div>
      {voiceError && <p className="mb-2 rounded-lg bg-revise-bg px-3 py-2 text-xs text-revise">{voiceError}</p>}
      <ol ref={listRef} className="mb-3 max-h-80 min-h-32 space-y-2 overflow-y-auto text-sm" aria-live="polite">
        {entries.length === 0 && !liveCaption && <li className="text-muted">Check a line or ask a question.</li>}
        {entries.map((entry, i) => (
          <li key={i} className={entry.who === "tutor" ? "" : "text-right"}>
            <span className={`inline-block rounded-lg px-3 py-2 ${entry.who === "tutor" ? "bg-paper" : "bg-primary text-white"}`}>
              {entry.text}
            </span>
            {entry.note && <span className="ml-2 text-xs text-muted">({entry.note})</span>}
          </li>
        ))}
        {liveCaption && (
          <li>
            <span className="inline-block rounded-lg bg-paper px-3 py-2 text-muted">{liveCaption}</span>
          </li>
        )}
      </ol>
      {complete && <RecapCard payload={complete.payload} onAction={onPracticeAction} />}
      <form onSubmit={send} className="flex gap-2">
        <label className="sr-only" htmlFor="tutor-chat">
          Message the tutor
        </label>
        <input
          id="tutor-chat"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Ask the tutor…"
          className="flex-1 rounded-lg border border-line bg-surface px-3 py-2 text-sm"
        />
        <button type="submit" disabled={!draft.trim()} className="rounded-lg bg-primary px-3 py-2 text-sm text-white disabled:opacity-40">
          Send
        </button>
      </form>
    </section>
  );
}
