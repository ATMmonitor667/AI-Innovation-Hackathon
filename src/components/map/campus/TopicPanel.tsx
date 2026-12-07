"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { scoreOf } from "@/lib/study/plan";
import { topicHref } from "../built-home";
import { STATUS_COLOR } from "./palette";
import { STATUS_INFO, type CampusTopic } from "./topic-state";

/**
 * The card that opens when a building is chosen: progress, the Watch →
 * Practice → Test links, and the same edits the list view offers.
 */
export function TopicPanel({
  ct,
  courseId,
  sources,
  isNext,
  reduceMotion,
  onClose,
  onMove,
  onToggleExam,
  onRename,
}: {
  ct: CampusTopic;
  courseId: string;
  sources: string;
  isNext: boolean;
  reduceMotion: boolean;
  onClose: () => void;
  onMove: (to: number) => void;
  onToggleExam: (onExam: boolean) => void;
  onRename: (name: string) => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [renaming, setRenaming] = useState(false);
  const { topic, attempts, status } = ct;
  const info = STATUS_INFO[status];
  const ready = topic.built && topic.onExam;

  useEffect(() => {
    heading.current?.focus();
  }, [topic.id]);

  return (
    <motion.section
      key={topic.id}
      role="dialog"
      aria-modal={false}
      aria-labelledby="campus-panel-title"
      onKeyDown={(e) => e.key === "Escape" && onClose()}
      initial={reduceMotion ? false : { opacity: 0, x: 24, scale: 0.98 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={reduceMotion ? { opacity: 0 } : { opacity: 0, x: 24, scale: 0.98 }}
      transition={{ type: "spring", stiffness: 300, damping: 28 }}
      className="w-full rounded-2xl border border-white/10 bg-[#1b2238]/95 p-5 text-[#ece7f6] shadow-2xl backdrop-blur lg:w-80"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs uppercase tracking-wide text-[#aab0c4]">
          Unit {ct.unitIndex + 1} · {ct.unitName}
        </p>
        <button type="button" onClick={onClose} aria-label="Close topic details" className="-mr-2 -mt-2 min-h-11 min-w-11 rounded-full text-lg text-[#aab0c4] hover:bg-white/10 hover:text-white">
          ×
        </button>
      </div>
      <h3 id="campus-panel-title" ref={heading} tabIndex={-1} className="mb-3 text-xl font-semibold outline-none">
        {topic.name}
      </h3>

      <p className="mb-4 flex flex-wrap items-center gap-2 text-sm">
        <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold text-[#1d1b2e]" style={{ background: STATUS_COLOR[status] }}>
          <span aria-hidden>{info.icon}</span> {info.label}
        </span>
        {isNext && <span className="rounded-full bg-[#8c7cc6] px-2.5 py-1 text-xs font-semibold text-white">Next up</span>}
        <span className="text-xs text-[#aab0c4]">{info.meaning}</span>
      </p>

      <div className="mb-4 rounded-xl bg-white/5 p-3 text-sm">
        {attempts ? (
          <>
            <div className="mb-2 flex justify-between">
              <span>Latest Test</span>
              <span className="font-semibold">{Math.round(scoreOf(attempts.latest) * 100)}%</span>
            </div>
            <div className="mb-2 h-1.5 overflow-hidden rounded-full bg-white/10" role="img" aria-label={`Latest Test ${Math.round(scoreOf(attempts.latest) * 100)} percent`}>
              <div className="h-full rounded-full" style={{ width: `${scoreOf(attempts.latest) * 100}%`, background: STATUS_COLOR[status] }} />
            </div>
            <p className="text-xs text-[#aab0c4]">
              First try {Math.round(scoreOf(attempts.first) * 100)}% · {attempts.count} {attempts.count === 1 ? "attempt" : "attempts"}
            </p>
          </>
        ) : (
          <p className="text-[#cfd3e2]">{status === "locked" ? "This lesson isn't built yet." : status === "skipped" ? "Not on your exam, so it's left out of your progress." : "No Test yet. Watch, practice, then prove it on the Test."}</p>
        )}
      </div>

      {ready ? (
        <div className="mb-4 space-y-2">
          <Link href={topicHref(courseId, topic.id, "watch")} className="flex min-h-11 items-center justify-center rounded-xl bg-[#b3a4e0] px-4 font-semibold text-[#1d1b2e] hover:bg-[#c4b8ea]">
            {attempts ? "Review the lesson" : "Start learning"} →
          </Link>
          <div className="grid grid-cols-2 gap-2">
            <Link href={topicHref(courseId, topic.id, "practice")} className="flex min-h-11 items-center justify-center rounded-xl border border-white/15 text-sm hover:bg-white/10">
              Practice
            </Link>
            <Link href={topicHref(courseId, topic.id, "test")} className="flex min-h-11 items-center justify-center rounded-xl border border-white/15 text-sm hover:bg-white/10">
              Test
            </Link>
          </div>
        </div>
      ) : null}

      <p className="mb-4 text-xs text-[#aab0c4]">{topic.coveredByMaterials ? <>Sources: {sources}</> : <span className="rounded bg-amber-200/20 px-1 text-amber-100">Not found in your materials</span>}</p>

      <div className="flex flex-wrap items-center gap-1 border-t border-white/10 pt-3 text-xs">
        <button type="button" aria-label={`Move ${topic.name} earlier in its unit`} disabled={ct.indexInUnit === 0} onClick={() => onMove(ct.indexInUnit - 1)} className="min-h-11 min-w-11 rounded-lg border border-white/15 hover:bg-white/10 disabled:opacity-30">
          ↑
        </button>
        <button type="button" aria-label={`Move ${topic.name} later in its unit`} disabled={ct.indexInUnit === ct.unitSize - 1} onClick={() => onMove(ct.indexInUnit + 1)} className="min-h-11 min-w-11 rounded-lg border border-white/15 hover:bg-white/10 disabled:opacity-30">
          ↓
        </button>
        <button type="button" aria-expanded={renaming} onClick={() => setRenaming((r) => !r)} className="min-h-11 rounded-lg border border-white/15 px-2 hover:bg-white/10">
          Rename
        </button>
        <label className="flex min-h-11 items-center gap-1.5 px-1">
          <input type="checkbox" checked={!topic.onExam} onChange={(e) => onToggleExam(!e.target.checked)} />
          Not on my exam
        </label>
      </div>
      {renaming && (
        <form
          className="mt-2 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            onRename(String(new FormData(e.currentTarget).get("name") ?? ""));
            setRenaming(false);
          }}
        >
          <label className="sr-only" htmlFor={`campus-rename-${topic.id}`}>
            New name for {topic.name}
          </label>
          <input id={`campus-rename-${topic.id}`} name="name" defaultValue={topic.name} autoFocus className="min-h-11 min-w-0 flex-1 rounded-lg border border-white/15 bg-white/5 px-2 text-sm" />
          <button className="min-h-11 rounded-lg bg-[#b3a4e0] px-3 text-sm font-semibold text-[#1d1b2e]">Save</button>
        </form>
      )}
    </motion.section>
  );
}
