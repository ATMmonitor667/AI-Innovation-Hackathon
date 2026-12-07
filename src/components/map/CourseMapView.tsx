"use client";

import { useEffect, useMemo, useState } from "react";
import type { Course, Source, Topic } from "@/lib/contracts";
import { applyEdits, moveTopic, NO_EDITS, renameTopic, setOnExam, type CourseEdits, type TopicAttempts } from "@/lib/study/plan";
import { loadAttempts, loadEdits, saveEdits } from "@/lib/study/store";
import { CampusView } from "./campus/CampusView";
import { CourseListView } from "./CourseListView";
import { SourceList } from "./SourceList";

export { BUILT_HOME } from "./built-home";

type View = "campus" | "list";

/**
 * Course map (F2.1, F5.1): units and topics in syllabus order, each topic's
 * citations, and every source's status. Two views of the same map: a campus
 * (one building per topic, coloured by real Test results) and a list. In both
 * the student can reorder within a unit, rename, and mark a topic Not on my
 * exam; edits are saved in the browser and survive a reload.
 */
export function CourseMapView({ base, links = [], note }: { base: Course; links?: string[]; note?: string }) {
  const [edits, setEdits] = useState<CourseEdits>(NO_EDITS);
  const [attempts, setAttempts] = useState<Record<string, TopicAttempts | undefined>>({});
  const [linkSources, setLinkSources] = useState<Source[] | null>(links.length ? null : []);
  const [announce, setAnnounce] = useState("");
  const [view, setView] = useState<View>("campus");

  useEffect(() => {
    let live = true;
    loadEdits(base.id).then((e) => live && setEdits(e));
    const built = base.units.flatMap((u) => u.topics.filter((t) => t.built).map((t) => t.id));
    Promise.all(built.map(async (id) => [id, await loadAttempts(id)] as const)).then((rows) => live && setAttempts(Object.fromEntries(rows)));
    return () => {
      live = false;
    };
  }, [base]);

  // Links are read now, on the server, so their status is current.
  useEffect(() => {
    if (!links.length) return;
    let live = true;
    fetch("/api/ingest", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ links }) })
      .then((r) => r.json())
      .then((d: { sources: Source[] }) => live && setLinkSources(d.sources))
      .catch(() => live && setLinkSources(links.map((url) => ({ id: url, kind: "textbook-link", name: url, url, status: "couldnt-read", reason: "The check didn't finish. Try again." }))));
    return () => {
      live = false;
    };
  }, [links]);

  const course = useMemo(() => applyEdits(base, edits), [base, edits]);
  const sourceName = useMemo(() => new Map([...base.sources, ...(linkSources ?? [])].map((s) => [s.id, s.name])), [base.sources, linkSources]);
  const original = (id: string) => base.units.flatMap((u) => u.topics).find((t) => t.id === id);
  const current = (id: string) => course.units.flatMap((u) => u.topics).find((t) => t.id === id);

  const update = (next: CourseEdits, message: string) => {
    setEdits(next);
    setAnnounce(message);
    void saveEdits(base.id, next);
  };
  const move = (unitId: string, t: Topic, to: number) => update(moveTopic(base, edits, unitId, t.id, to), `${t.name} moved to position ${to + 1}.`);
  const sourcesFor = (id: string) =>
    (current(id)?.citations ?? []).map((c) => `${sourceName.get(c.sourceId) ?? c.sourceId}${c.page ? ` p.${c.page}` : ""}`).join("; ");

  const materials = (
    <section className="rounded-xl border border-line bg-surface p-4">
      <h2 className="mb-3 text-base font-semibold">Your materials</h2>
      <SourceList sources={[...base.sources, ...(linkSources ?? [])]} checking={linkSources ? [] : links} />
    </section>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {note ? <p className="w-full min-w-0 rounded-md sm:w-auto sm:flex-1 border border-line bg-surface px-3 py-2 text-sm text-muted">{note}</p> : <span />}
        <div role="group" aria-label="Map view" className="inline-flex rounded-xl border border-line bg-surface p-1 text-sm">
          {(["campus", "list"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className={`min-h-11 rounded-lg px-4 font-medium ${view === v ? "bg-ink text-white" : "text-muted hover:text-ink"}`}
            >
              {v === "campus" ? "🏫 Campus" : "☰ List"}
            </button>
          ))}
        </div>
      </div>
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>

      {view === "campus" ? (
        <>
          <CampusView
            course={course}
            attempts={attempts}
            sourcesFor={sourcesFor}
            onMove={(unitId, topicId, to) => {
              const t = current(topicId);
              if (t) move(unitId, t, to);
            }}
            onToggleExam={(topicId, onExam) => update(setOnExam(edits, topicId, onExam), `${current(topicId)?.name} ${onExam ? "back on your exam" : "marked not on your exam"}.`)}
            onRename={(topicId, name) => update(renameTopic(edits, topicId, name), `Renamed to ${name || original(topicId)?.name}.`)}
          />
          {materials}
        </>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="min-w-0">
            <CourseListView base={base} course={course} edits={edits} attempts={attempts} sourceName={sourceName} update={update} move={move} />
          </div>
          <aside className="space-y-3">{materials}</aside>
        </div>
      )}
    </div>
  );
}
