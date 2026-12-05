"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { parseOutcomes, type TestOutcome } from "@/lib/checker/code/heapsort";
import type { CodeProblem } from "@/lib/checker/code/problems";
import { PythonRunner, SandboxLoadError, SandboxTimeout } from "@/lib/sandbox/python-runner";
import { useSession } from "@/lib/session/use-session";
import type { TutorProblem } from "@/lib/tutor/controller";
import { TutorPanel } from "@/components/tutor/TutorPanel";
import { CodeEditor } from "./CodeEditor";
import { HeapView } from "./HeapView";

/**
 * Code Practice (M5.1, M5.2, R6.1) for any code problem in
 * src/lib/checker/code/problems.ts: editor, Run tests with plain-language
 * failures, the code tutor, and, when the problem has a trace, "your heap vs.
 * the correct heap" at the first step where they differ. Code runs in the
 * Pyodide worker; only test names, reason codes and messages go on the
 * session bus (tests_run), never the code.
 */
const TYPING_EVENT_MS = 500;

interface Trace {
  step: number | null;
  previous?: number[];
  yours?: number[] | null;
  correct?: number[] | null;
  line?: number | null;
  error?: string;
}

const diffIndexes = (a?: number[] | null, b?: number[] | null) =>
  a && b ? a.map((v, i) => (v !== b[i] ? i : -1)).filter((i) => i >= 0) : [];

export function CodeWorkspace({ sessionId, problem }: { sessionId: string; problem: CodeProblem }) {
  const { bus, events } = useSession(sessionId);
  const tutorProblem = useMemo<TutorProblem>(
    () => ({ id: problem.topicId, latex: problem.prompt, forbidden: problem.forbidden, opening: problem.opening }),
    [problem],
  );
  const runner = useMemo(() => new PythonRunner(), []);
  const [code, setCode] = useState(problem.starter);
  const [status, setStatus] = useState<"idle" | "loading" | "running">("loading");
  const [outcomes, setOutcomes] = useState<TestOutcome[] | null>(null);
  const [trace, setTrace] = useState<Trace | null>(null);
  const [error, setError] = useState<string | null>(null);
  const runCount = useRef(0);
  const lastTyping = useRef(0);

  useEffect(() => {
    runner
      .warmUp()
      .then(() => setStatus("idle"))
      .catch((e: Error) => {
        setStatus("idle");
        setError(e.message);
      });
    return () => runner.reset();
  }, [runner]);

  const typing = () => {
    const now = Date.now();
    if (now - lastTyping.current > TYPING_EVENT_MS) {
      lastTyping.current = now;
      bus.emit("typing", { source: "editor" });
    }
  };

  const run = async () => {
    setStatus("running");
    setError(null);
    setTrace(null);
    const run = ++runCount.current;
    try {
      const results = parseOutcomes(await runner.call(problem.harnessUrl, "run_checks", [code]), Object.keys(problem.reasonCodes));
      setOutcomes(results);
      bus.emit("tests_run", { run, outcomes: results.map(({ name, passed, reasonCode, message }) => ({ name, passed, reasonCode, message })) });
      if (problem.trace && results.some((o) => !o.passed)) {
        const t = JSON.parse(await runner.call(problem.harnessUrl, "trace_compare", [code])) as Trace;
        setTrace(t);
      }
    } catch (e) {
      const message = e instanceof SandboxTimeout || e instanceof SandboxLoadError ? e.message : `The tests couldn't run: ${(e as Error).message}`;
      setError(message);
      const timedOut = e instanceof SandboxTimeout;
      const results: TestOutcome[] = [{ name: timedOut ? "finishes in time" : "code runs", passed: false, message }];
      setOutcomes(results);
      bus.emit("tests_run", { run, outcomes: results });
    } finally {
      setStatus("idle");
    }
  };

  const failing = outcomes?.filter((o) => !o.passed) ?? [];
  const passed = outcomes?.filter((o) => o.passed).length ?? 0;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="min-w-0 space-y-2">
        <p className="text-sm text-muted">
          Write {problem.requiredFunctions.join(", ")} in Python. {problem.rules}
        </p>
        <CodeEditor value={code} onChange={setCode} onTyping={typing} highlightLine={trace?.line ?? null} />
        <div className="flex items-center gap-2">
          <button type="button" onClick={run} disabled={status !== "idle"} className="min-h-11 rounded-md bg-ink px-4 text-white disabled:opacity-50">
            {status === "running" ? "Running…" : status === "loading" ? "Loading Python…" : "Run tests"}
          </button>
          {status === "running" && (
            <button type="button" onClick={() => runner.reset()} className="min-h-11 rounded-md border border-line px-3">
              Stop
            </button>
          )}
        </div>
      </div>

      <section aria-label="Test results" className="space-y-3">
        {error && <p className="rounded-md bg-amber-50 p-2 text-sm text-amber-900">{error}</p>}
        {outcomes && (
          <div className="rounded-lg border border-line bg-white p-3" aria-live="polite">
            <p className="mb-2 font-semibold">
              {failing.length === 0 ? "All tests passed ✓" : `${passed} of ${outcomes.length} tests passed`}
            </p>
            <ul className="space-y-1 text-sm">
              {outcomes.map((o) => (
                <li key={o.name} className={o.passed ? "text-emerald-700" : "text-amber-900"}>
                  <span aria-hidden>{o.passed ? "✓" : "✗"}</span> {o.name}
                  {!o.passed && o.message && <span className="block pl-5 text-muted">{o.message}</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
        {problem.trace?.view === "heap" && trace && trace.step !== null && trace.yours && trace.correct && (
          <div className="space-y-2">
            <p className="text-sm">
              Your array first differs from a correct heapsort at step {trace.step}
              {trace.line ? `, made by line ${trace.line} (highlighted)` : ""}.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <HeapView title="Your heap" values={trace.yours} highlight={diffIndexes(trace.yours, trace.correct)} />
              <HeapView title="The correct heap" values={trace.correct} highlight={diffIndexes(trace.yours, trace.correct)} />
            </div>
          </div>
        )}
      </section>
      <div className="lg:col-start-2">
        <TutorPanel bus={bus} events={events} problem={tutorProblem} subject="algorithms" />
      </div>
    </div>
  );
}
