import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionEvent } from "@/lib/contracts";
import { createBus } from "@/lib/session/bus";
import { hit, limitRequest, LIMITS, resetRateLimits, SESSION_COOKIE, withRateLimit } from "@/lib/server/rate-limit";
import { requestedLanguage } from "@/lib/tutor/classifier";
import { verdictFromTestRun } from "@/lib/tutor/code-tutor";
import { createTutorController, TYPING_BUSY_MS } from "@/lib/tutor/controller";
import { vettedHint } from "@/lib/tutor/hints";
import type { VoiceClient } from "@/lib/tutor/voice-client";
import { createVoiceTutor, languageFromCode } from "@/lib/tutor/voice-tutor";
import heapMistakes from "@/content/dsa/heapsort/mistakes.json";
import heapHints from "@/content/dsa/heapsort/hints.en.json";
import { HEAPSORT_REASON_CODES } from "@/lib/checker/code/heapsort";
import { leaksAnswer } from "@/lib/tutor/leak-check";

function setup(opts: { intent?: string; subject?: "calculus" | "algorithms" } = {}) {
  let clock = 0;
  const bus = createBus("s", () => clock);
  const log: SessionEvent[] = [];
  bus.subscribe("*", (e) => log.push(e));
  const reply = vi.fn(async (_turn: string) => "A short reply.");
  const controller = createTutorController({
    bus,
    problem: { id: "p", latex: "Write heapsort(a).", forbidden: ["2*i+1"] },
    language: () => "en",
    subject: opts.subject,
    now: () => clock,
    classify: async () => ({ intent: (opts.intent ?? "question_to_tutor") as never, confidence: 0.9, turnEnded: true, source: "model" }),
    reply,
  });
  return {
    bus,
    controller,
    reply,
    log,
    advance: (ms: number) => (clock += ms),
    ofType: (t: SessionEvent["type"]) => log.filter((e) => e.type === t),
  };
}

function request(cookie?: string, ip = "1.2.3.4") {
  const headers: Record<string, string> = { "x-forwarded-for": ip };
  if (cookie) headers.cookie = `${SESSION_COOKIE}=${cookie}`;
  return new Request("http://localhost/api/x", { method: "POST", headers });
}

describe("rate limits (R5.2)", () => {
  beforeEach(() => resetRateLimits());

  it("allows up to the limit in a window, then resets", () => {
    for (let i = 0; i < 3; i++) expect(hit("k", 3, 1000, 0).ok).toBe(true);
    expect(hit("k", 3, 1000, 500)).toEqual({ ok: false, retryAfterSeconds: 1 });
    expect(hit("k", 3, 1000, 1001).ok).toBe(true);
  });

  it("sets a session cookie on the first request", () => {
    const result = limitRequest(request(), LIMITS.voiceToken);
    expect("headers" in result && result.headers.get("set-cookie")).toMatch(new RegExp(`^${SESSION_COOKIE}=[\\w-]+; Path=/; HttpOnly`));
  });

  it("returns 429 with Retry-After once a browser session uses up its voice tokens", async () => {
    const limit = LIMITS.voiceToken;
    for (let i = 0; i < limit.perSession; i++) expect("headers" in limitRequest(request("session-aaaa"), limit)).toBe(true);
    const blocked = limitRequest(request("session-aaaa"), limit);
    expect("response" in blocked).toBe(true);
    if ("response" in blocked) {
      expect(blocked.response.status).toBe(429);
      expect(Number(blocked.response.headers.get("retry-after"))).toBeGreaterThan(0);
    }
    // Another browser on another network is unaffected.
    expect("headers" in limitRequest(request("session-bbbb", "5.6.7.8"), limit)).toBe(true);
  });

  it("also limits by IP, so dropping the cookie doesn't get around it", () => {
    const limit = { name: "t", perSession: 100, perIp: 2, windowMs: 60_000 };
    expect("headers" in limitRequest(request(), limit)).toBe(true);
    expect("headers" in limitRequest(request(), limit)).toBe(true);
    expect("response" in limitRequest(request(), limit)).toBe(true);
  });

  it("wraps a route handler and passes the cookie through", async () => {
    const handler = withRateLimit({ name: "w", perSession: 1, perIp: 10, windowMs: 60_000 }, async () => Response.json({ ok: true }));
    const first = await handler(request());
    expect(first.status).toBe(200);
    expect(first.headers.get("set-cookie")).toContain(SESSION_COOKIE);
    const cookie = first.headers.get("set-cookie")!.split(";")[0].split("=")[1];
    expect((await handler(request(cookie))).status).toBe(429);
  });
});

describe("language switching (R5.1)", () => {
  it("reads the language a student asks for", () => {
    expect(requestedLanguage("can we do this in Spanish?")).toBe("es");
    expect(requestedLanguage("switch to French please")).toBe("fr");
    expect(requestedLanguage("en español por favor")).toBe("es");
    expect(requestedLanguage("back to English")).toBe("en");
    expect(requestedLanguage("why pick u = x?")).toBeUndefined();
  });

  it("maps Live API language codes", () => {
    expect(languageFromCode("es-US")).toBe("es");
    expect(languageFromCode("fr-FR")).toBe("fr");
    expect(languageFromCode("de-DE")).toBeUndefined();
    expect(languageFromCode(undefined)).toBeUndefined();
  });

  it("switches language when the student asks aloud, and the next turn uses it", async () => {
    const { bus, controller, reply, ofType } = setup({ intent: "language_change" });
    bus.emit("transcript_final", { text: "can we do this in Spanish?", source: "voice" });
    await controller.idle();
    expect(ofType("language_changed")[0].payload).toMatchObject({ from: "en", to: "es", source: "spoken" });

    bus.emit("line_committed", { lineId: "l3", row: 3, latex: "x", revision: 0, confirmed: true });
    bus.emit("verdict", { lineId: "l3", revision: 0, status: "needs-revision", reasonCode: "ibp_sign" });
    await controller.idle();
    expect(reply.mock.calls[0][0]).toContain("language: Español");
  });

  it("keeps the pad's lines across a language switch", async () => {
    const { bus, controller, reply } = setup();
    bus.emit("line_committed", { lineId: "l1", row: 1, latex: "u = x", revision: 0, confirmed: true });
    bus.emit("language_changed", { from: "en", to: "fr", source: "menu" });
    bus.emit("transcript_final", { text: "pourquoi u = x ?", source: "chat" });
    await controller.idle();
    expect(reply.mock.calls[0][0]).toContain("confirmed lines: 1) u = x");
    expect(reply.mock.calls[0][0]).toContain("language: Français");
  });

  it("falls back to English hints when a translation is missing", () => {
    // Heapsort hints are English-only; integration-by-parts hints have Spanish drafts (P5.2).
    expect(vettedHint("heap_child_index", 1, "es")).toBe(vettedHint("heap_child_index", 1, "en"));
    expect(vettedHint("ibp_sign", 1, "es")).not.toBe(vettedHint("ibp_sign", 1, "en"));
  });
});

function fakeVoiceClient(connectResults: boolean[] = [true]) {
  const cb: Record<string, (...args: never[]) => void> = {};
  const client = {
    connected: true,
    connect: vi.fn(async (_lang: string) => connectResults.shift() ?? false),
    sendTurn: vi.fn((_text: string) => true),
    primeContext: vi.fn(),
    stopAudio: vi.fn(),
    disconnect: vi.fn(),
    onStatus: (f: never) => (cb.status = f),
    onTranscript: (f: never) => (cb.transcript = f),
    onSpeechActivity: (f: never) => (cb.speech = f),
    onTutorAudio: (f: never) => (cb.audio = f),
    onError: (f: never) => (cb.error = f),
    onConnectionLost: (f: never) => (cb.lost = f),
  };
  const fire = (name: string, ...args: unknown[]) => (cb[name] as (...a: unknown[]) => void)(...args);
  return { client: client as unknown as VoiceClient & typeof client, fire };
}

describe("voice: language switch and hardening (R5.1, R5.2)", () => {
  afterEach(() => vi.useRealTimers());

  it("moves the voice session to the new language with the problem summary", async () => {
    const { bus, controller } = setup();
    const { client } = fakeVoiceClient([true, true]);
    const voice = createVoiceTutor({ bus, controller, client });
    await voice.start("en");
    bus.emit("line_committed", { lineId: "l1", row: 1, latex: "u = x", revision: 0, confirmed: true });

    expect(await voice.switchLanguage("es")).toBe(true);
    expect(client.connect.mock.calls.map((c) => c[0])).toEqual(["en", "es"]);
    expect(client.primeContext.mock.calls[0][0]).toContain("confirmed lines: 1) u = x");
  });

  it("reconnects once if the tutor answers in the wrong language", async () => {
    const { bus, controller, ofType } = setup();
    const { client, fire } = fakeVoiceClient([true, true, true]);
    await createVoiceTutor({ bus, controller, client }).start("es");

    fire("transcript", "tutor", "What sign goes there?", true, "en-US");
    await vi.waitFor(() => expect(client.connect).toHaveBeenCalledTimes(2));
    expect(ofType("gate_decision").at(-1)?.payload).toMatchObject({ trigger: "wrong_language", expected: "es", heard: "en" });

    fire("transcript", "tutor", "Still English.", true, "en-US");
    await Promise.resolve();
    expect(client.connect).toHaveBeenCalledTimes(2);
  });

  it("stops voice at the session cap", async () => {
    vi.useFakeTimers();
    const { bus, controller } = setup();
    const { client } = fakeVoiceClient();
    const ended = vi.fn();
    await createVoiceTutor({ bus, controller, client, sessionMinutes: 15, onEnded: ended }).start("en");
    await vi.advanceTimersByTimeAsync(14 * 60_000);
    expect(client.disconnect).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(client.disconnect).toHaveBeenCalledTimes(1);
    expect(ended).toHaveBeenCalledWith("time_cap");
  });
});

describe("code tutor (R6.1)", () => {
  const outcomes = [
    { name: "sorts a small list", passed: true },
    { name: "left child of node 1", passed: false, reasonCode: "heap_child_index", message: "index 1 holds 4, expected 9" },
    { name: "random lists", passed: false, reasonCode: "heap_child_index", message: "3 unsorted" },
  ];

  it("turns the first failing test into a verdict with its skill", () => {
    expect(verdictFromTestRun(outcomes, 1)).toMatchObject({
      lineId: "code",
      revision: 1,
      status: "needs-revision",
      reasonCode: "heap_child_index",
      skillId: "heap-indexing",
      failingTest: "left child of node 1",
    });
    expect(verdictFromTestRun([{ name: "a", passed: true }], 2)).toMatchObject({ status: "verified", final: true });
    expect(verdictFromTestRun([], 3)).toBeUndefined();
  });

  it("asks about the failing test at hint level 1, using the heapsort hint and not the code", async () => {
    const { bus, controller, reply, ofType } = setup({ subject: "algorithms" });
    bus.emit("tests_run", { outcomes });
    await controller.idle();
    expect(ofType("tutor_spoke")[0].payload).toMatchObject({ purpose: "question_about_line", hintLevel: 1, lineId: "code" });
    const turn = reply.mock.calls[0][0];
    expect(turn).toContain('target the failing test: failing test "left child of node 1": index 1 holds 4, expected 9');
    expect(turn).toContain("vetted hint: Ask which array index holds the left child of the node at index i.");
    expect(turn).toContain("Ask one question about the failing test");
  });

  it("treats typing in the editor as busy for 2 seconds", async () => {
    const { bus, controller, advance, ofType } = setup({ subject: "algorithms" });
    bus.emit("typing", { surface: "editor" });
    bus.emit("tests_run", { outcomes });
    await controller.idle();
    expect(ofType("tutor_spoke")).toHaveLength(0);
    expect(ofType("gate_decision").at(-1)?.payload).toMatchObject({ action: "stay_silent", reason: "student_busy" });

    advance(TYPING_BUSY_MS + 1);
    bus.emit("tests_run", { outcomes });
    await controller.idle();
    expect(ofType("tutor_spoke")).toHaveLength(1);
  });

  it("a test run during typing is held, then asked about once typing stops", async () => {
    const { bus, controller, advance, ofType } = setup({ subject: "algorithms" });
    bus.emit("typing", { surface: "editor" });
    bus.emit("tests_run", { outcomes });
    controller.tick();
    await controller.idle();
    expect(ofType("tutor_spoke")).toHaveLength(0);

    advance(TYPING_BUSY_MS + 1);
    controller.tick();
    await controller.idle();
    expect(ofType("tutor_spoke").map((e) => e.payload.purpose)).toEqual(["question_about_line"]);
    controller.tick();
    await controller.idle();
    expect(ofType("tutor_spoke")).toHaveLength(1);
  });

  it("points to the heap comparison at hint level 3", async () => {
    const { bus, controller, reply, ofType } = setup({ subject: "algorithms", intent: "hint_request" });
    bus.emit("tests_run", { outcomes });
    bus.emit("transcript_final", { text: "hint?", source: "chat" });
    await controller.idle();
    bus.emit("transcript_final", { text: "another hint", source: "chat" });
    await controller.idle();
    expect(ofType("hint_shown")[0].payload).toMatchObject({ level: 3, show: "heap_diff" });
    expect(reply.mock.calls.at(-1)?.[0]).toContain("first step where their heap differs");
  });

  it("solves the problem when every test passes", async () => {
    const { bus, controller, ofType } = setup({ subject: "algorithms" });
    bus.emit("tests_run", { outcomes });
    bus.emit("tests_run", { outcomes: [{ name: "all", passed: true }] });
    await controller.idle();
    expect(ofType("problem_solved")[0].payload).toMatchObject({ hintsGiven: 1, skills: ["heap-indexing"] });
    expect(ofType("tutor_spoke").map((e) => e.payload.purpose)).toEqual(["question_about_line", "recap"]);
  });

  it("has three hint levels for every heapsort reason code, and levels 1-2 never contain the fix", () => {
    for (const code of Object.keys(HEAPSORT_REASON_CODES)) {
      const levels = (heapHints.hints as Record<string, string[]>)[code];
      expect(levels, code).toHaveLength(3);
      expect(levels[2]).toBe("SHOW_HEAP_DIFF");
      for (const hint of levels.slice(0, 2)) expect(leaksAnswer(hint, ["2*i+1", "2*i+2", "n // 2 - 1"]), `${code}: ${hint}`).toBe(false);
    }
    for (const m of heapMistakes.mistakes) expect(vettedHint(m.reasonCode, 1)).toBeTruthy();
  });
});
