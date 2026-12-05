"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Course, Source, Topic } from "@/lib/contracts";
import { applyEdits, moveTopic, NO_EDITS, renameTopic, scoreOf, setOnExam, type CourseEdits, type TopicAttempts } from "@/lib/study/plan";
import { loadAttempts, loadEdits, saveEdits } from "@/lib/study/store";
import { SourceList } from "./SourceList";

/** Where a built topic's pages live (an uploaded map reuses the sample course's built topics). */
export const BUILT_HOME: Record<string, string> = { "integration-by-parts": "calc2", heapsort: "dsa" };

/**
 * Course map (F2.1, F5.1): units and topics in syllabus order, each topic's
 * citations, and every source's status. The student can drag (or move with
 * the arrow buttons) to reorder within a unit, rename, and mark a topic Not
 * on my exam; edits are saved in the browser and survive a reload.
 */
export function CourseMapView({ base, links = [], note }: { base: Course; links?: string[]; note?: string }) {
  const [edits, setEdits] = useState<CourseEdits>(NO_EDITS);
  const [attempts, setAttempts] = useState<Record<string, TopicAttempts | undefined>>({});
  const [linkSources, setLinkSources] = useState<Source[] | null>(links.length ? null : []);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [dragging, setDragging] = useState<{ unitId: string; topicId: string } | null>(null);
  const [announce, setAnnounce] = useState("");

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

  const update = (next: CourseEdits, message: string) => {
    setEdits(next);
    setAnnounce(message);
    void saveEdits(base.id, next);
  };
  const move = (unitId: string, t: Topic, to: number) => update(moveTopic(base, edits, unitId, t.id, to), `${t.name} moved to position ${to + 1}.`);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0 space-y-6">
        {note && <p className="rounded-md border border-line bg-surface px-3 py-2 text-sm text-muted">{note}</p>}
        <p className="sr-only" aria-live="polite">
          {announce}
        </p>
        <ol className="space-y-6">
          {course.units.map((unit, ui) => (
            <li key={unit.id} className="study-surface p-4 sm:p-5">
              <h2 className="map-unit-title text-lg font-semibold">
                <span className="map-unit-name mb-1 block">Unit {ui + 1}</span>
                {unit.name}
              </h2>
              <ul className="divide-y divide-line">
                {unit.topics.map((t, ti) => {
                  const a = attempts[t.id];
                  return (
                    <li
                      key={t.id}
                      draggable={renaming !== t.id}
                      onDragStart={() => setDragging({ unitId: unit.id, topicId: t.id })}
                      onDragEnd={() => setDragging(null)}
                      onDragOver={(e) => dragging?.unitId === unit.id && e.preventDefault()}
                      onDrop={() => {
                        if (dragging?.unitId === unit.id && dragging.topicId !== t.id) {
                          const moved = unit.topics.find((x) => x.id === dragging.topicId)!;
                          move(unit.id, moved, ti);
                        }
                        setDragging(null);
                      }}
                      className={`map-topic flex flex-wrap items-start gap-x-3 gap-y-1 py-3 ${dragging?.topicId === t.id ? "opacity-50" : ""} ${t.onExam ? "" : "text-muted"}`}
                      data-topic={t.id}
                    >
                      <span aria-hidden className="mt-2 cursor-grab select-none text-muted" title="Drag to reorder">
                        ⋮⋮
                      </span>
                      <div className="min-w-0 flex-1 basis-[calc(100%-2rem)] sm:basis-[40%]">
                        {renaming === t.id ? (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              const name = String(new FormData(e.currentTarget).get("name") ?? "");
                              update(renameTopic(edits, t.id, name), `Renamed to ${name || base.units[ui].topics.find((x) => x.id === t.id)?.name}.`);
                              setRenaming(null);
                            }}
                            className="flex min-w-0 gap-2"
                          >
                            <label className="sr-only" htmlFor={`rename-${t.id}`}>
                              New name for {t.name}
                            </label>
                            <input id={`rename-${t.id}`} name="name" defaultValue={t.name} autoFocus className="min-h-11 min-w-0 flex-1 rounded-md border border-line px-2" />
                            <button className="min-h-11 rounded-md bg-ink px-3 text-sm text-white">Save</button>
                          </form>
                        ) : t.built && t.onExam ? (
                          <Link href={`/courses/${BUILT_HOME[t.id] ?? base.id}/${t.id}/watch`} className="font-medium text-primary underline">
                            {t.name}
                          </Link>
                        ) : (
                          <span className={t.onExam ? "font-medium" : "line-through"}>{t.name}</span>
                        )}
                        <p className="mt-1 text-xs break-words text-muted">
                          {t.coveredByMaterials ? (
                            <>Sources: {t.citations.map((c) => `${sourceName.get(c.sourceId) ?? c.sourceId}${c.page ? ` p.${c.page}` : ""}`).join("; ")}</>
                          ) : (
                            <span className="rounded bg-amber-50 px-1 text-amber-900">Not found in your materials</span>
                          )}
                        </p>
                      </div>
                      <span className="mt-2 text-xs text-muted">
                        {!t.onExam ? "Not on my exam" : a ? `Tested: ${Math.round(scoreOf(a.latest) * 100)}%` : t.built ? "Not started" : "Lesson coming soon"}
                      </span>
                      <div className="flex flex-wrap items-center gap-1">
                        <button type="button" aria-label={`Move ${t.name} up`} disabled={ti === 0} onClick={() => move(unit.id, t, ti - 1)} className="min-h-11 min-w-11 rounded-md border border-line disabled:opacity-30">
                          ↑
                        </button>
                        <button
                          type="button"
                          aria-label={`Move ${t.name} down`}
                          disabled={ti === unit.topics.length - 1}
                          onClick={() => move(unit.id, t, ti + 1)}
                          className="min-h-11 min-w-11 rounded-md border border-line disabled:opacity-30"
                        >
                          ↓
                        </button>
                        <button type="button" onClick={() => setRenaming(renaming === t.id ? null : t.id)} className="min-h-11 rounded-md border border-line px-2 text-xs">
                          Rename
                        </button>
                        <label className="flex min-h-11 items-center gap-1 px-1 text-xs">
                          <input
                            type="checkbox"
                            checked={!t.onExam}
                            onChange={(e) => update(setOnExam(edits, t.id, !e.target.checked), `${t.name} ${e.target.checked ? "marked not on your exam" : "back on your exam"}.`)}
                          />
                          Not on my exam
                        </label>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ol>
      </div>
      <aside className="space-y-3">
        <section className="study-surface p-4">
          <h2 className="mb-3 text-base font-semibold">Your materials</h2>
          <SourceList sources={[...base.sources, ...(linkSources ?? [])]} checking={linkSources ? [] : links} />
        </section>
      </aside>
    </div>
  );
}
