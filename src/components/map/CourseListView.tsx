"use client";

import Link from "next/link";
import { useState } from "react";
import type { Course, Topic } from "@/lib/contracts";
import { renameTopic, scoreOf, setOnExam, type CourseEdits, type TopicAttempts } from "@/lib/study/plan";
import { BUILT_HOME } from "./built-home";

/**
 * The course map as a list (F2.1, F5.1): units and topics in syllabus order,
 * each topic's citations and status. Drag (or the arrow buttons) to reorder
 * within a unit, rename, and mark a topic Not on my exam.
 */
export function CourseListView({
  base,
  course,
  edits,
  attempts,
  sourceName,
  update,
  move,
}: {
  base: Course;
  course: Course;
  edits: CourseEdits;
  attempts: Record<string, TopicAttempts | undefined>;
  sourceName: Map<string, string>;
  update: (next: CourseEdits, message: string) => void;
  move: (unitId: string, t: Topic, to: number) => void;
}) {
  const [renaming, setRenaming] = useState<string | null>(null);
  const [dragging, setDragging] = useState<{ unitId: string; topicId: string } | null>(null);

  return (
    <ol className="space-y-6">
      {course.units.map((unit, ui) => (
        <li key={unit.id} className="rounded-xl border border-line bg-surface p-5">
          <h2 className="mb-3 font-semibold">
            {ui + 1}. {unit.name}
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
                  className={`flex flex-wrap items-start gap-3 py-3 ${dragging?.topicId === t.id ? "opacity-50" : ""} ${t.onExam ? "" : "text-muted"}`}
                  data-topic={t.id}
                >
                  <span aria-hidden className="mt-2 cursor-grab select-none text-muted" title="Drag to reorder">
                    ⋮⋮
                  </span>
                  <div className="min-w-0 flex-1">
                    {renaming === t.id ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const name = String(new FormData(e.currentTarget).get("name") ?? "");
                          update(renameTopic(edits, t.id, name), `Renamed to ${name || base.units[ui].topics.find((x) => x.id === t.id)?.name}.`);
                          setRenaming(null);
                        }}
                        className="flex gap-2"
                      >
                        <label className="sr-only" htmlFor={`rename-${t.id}`}>
                          New name for {t.name}
                        </label>
                        <input id={`rename-${t.id}`} name="name" defaultValue={t.name} autoFocus className="min-h-11 flex-1 rounded-md border border-line px-2" />
                        <button className="min-h-11 rounded-md bg-ink px-3 text-sm text-white">Save</button>
                      </form>
                    ) : t.built && t.onExam ? (
                      <Link href={`/courses/${BUILT_HOME[t.id] ?? base.id}/${t.id}/watch`} className="font-medium text-primary underline">
                        {t.name}
                      </Link>
                    ) : (
                      <span className={t.onExam ? "font-medium" : "line-through"}>{t.name}</span>
                    )}
                    <p className="mt-1 text-xs text-muted">
                      {t.coveredByMaterials ? (
                        <>Sources: {t.citations.map((c) => `${sourceName.get(c.sourceId) ?? c.sourceId}${c.page ? ` p.${c.page}` : ""}`).join("; ")}</>
                      ) : (
                        <span className="rounded bg-amber-50 px-1 text-amber-900">Not found in your materials</span>
                      )}
                    </p>
                  </div>
                  <span className={`mt-2 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${!t.onExam ? "bg-gray-100 text-gray-700" : a ? "bg-green-100 text-green-800" : t.built ? "bg-teal-100 text-teal-800" : "bg-gray-100 text-gray-700"}`}>
                    {!t.onExam ? (<><span aria-hidden>⏭</span> Skipped</>) : a ? (<><span aria-hidden>✅</span> Tested {Math.round(scoreOf(a.latest) * 100)}%</>) : t.built ? (<><span aria-hidden>▶</span> Start</>) : (<><span aria-hidden>🔒</span> Coming soon</>)}
                  </span>
                  <div className="flex items-center gap-1">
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
  );
}
