"use client";

import { EventLog } from "@/components/session/EventLog";
import { HEAPSORT_PROBLEM } from "@/lib/checker/code/problems";
import { clearEvents } from "@/lib/session/store";
import { useSession } from "@/lib/session/use-session";
import type { TutorProblem } from "@/lib/tutor/controller";
import { TutorPanel } from "./TutorPanel";

const SESSION_ID = "dev-code-tutor";

const PROBLEM: TutorProblem = {
  id: HEAPSORT_PROBLEM.topicId,
  latex: HEAPSORT_PROBLEM.prompt,
  // The fixes the tutor must not hand over (leak check).
  forbidden: HEAPSORT_PROBLEM.forbidden,
  opening: HEAPSORT_PROBLEM.opening,
};

const fail = (name: string, reasonCode: string, message: string) => ({ name, passed: false, reasonCode, message });
const pass = (name: string) => ({ name, passed: true, message: "" });

/**
 * R6.1 dev check, before the sandbox and tracer (M5.1, M5.2) and the heapsort
 * tests (P5.1) merge: scripted editor events and test runs drive the tutor.
 * Expected: typing keeps the tutor quiet; the first failing test gets one
 * question at hint level 1; all tests passing gets a recap.
 */
export function CodeTutorDevPanel() {
  const { bus, events, loaded } = useSession(SESSION_ID);

  const steps = [
    { label: "Type in the editor", run: () => bus.emit("typing", { surface: "editor" }) },
    {
      label: "Run tests: child index bug",
      run: () =>
        bus.emit("tests_run", {
          outcomes: [
            pass("sorts a small list"),
            fail("left child of node 1", "heap_child_index", "After build-heap, index 1 should hold 9 but holds 4."),
            fail("random lists", "heap_child_index", "3 of 200 random lists came back unsorted."),
          ],
        }),
    },
    {
      label: "Run tests: left-only node",
      run: () =>
        bus.emit("tests_run", {
          outcomes: [pass("sorts a small list"), fail("node with only a left child", "heap_left_only", "[2, 1] came back as [2, 1].")],
        }),
    },
    {
      label: "Run tests: all pass",
      run: () => bus.emit("tests_run", { outcomes: [pass("sorts a small list"), pass("left child of node 1"), pass("random lists")] }),
    },
  ];

  return (
    <div className="grid gap-4">
      <section className="rounded-xl border border-line bg-surface p-4">
        <h2 className="mb-1 text-sm font-semibold">Scripted editor</h2>
        <p className="mb-2 text-xs text-muted">{PROBLEM.latex}</p>
        <div className="flex flex-wrap gap-2">
          {steps.map((s) => (
            <button key={s.label} type="button" onClick={s.run} className="rounded-lg border border-line px-3 py-2 text-sm hover:bg-paper">
              {s.label}
            </button>
          ))}
        </div>
      </section>
      <TutorPanel bus={bus} events={events} problem={PROBLEM} subject="algorithms" />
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
