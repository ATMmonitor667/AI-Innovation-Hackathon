"use client";

import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Course } from "@/lib/contracts";
import type { TopicAttempts } from "@/lib/study/plan";
import { topicHref } from "../built-home";
import { CampusScene } from "./CampusScene";
import { CAMPUS, STATUS_COLOR } from "./palette";
import { TopicPanel } from "./TopicPanel";
import { campusProgress, campusTopics, nextRecommended, STATUS_INFO, type CampusStatus } from "./topic-state";

const LEGEND: CampusStatus[] = ["mastered", "needs-practice", "struggling", "not-started", "locked", "skipped"];
const ZOOMS = [1, 1.35, 1.75];

/** True on large screens, where the details card floats over the map. */
function useWide() {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia("(min-width: 1024px)");
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia("(min-width: 1024px)").matches,
    () => true,
  );
}

/**
 * The course map as a small isometric campus: one building per topic along
 * a footpath, coloured by the student's real Test results.
 */
export function CampusView({
  course,
  attempts,
  sourcesFor,
  onMove,
  onToggleExam,
  onRename,
}: {
  course: Course;
  attempts: Record<string, TopicAttempts | undefined>;
  sourcesFor: (topicId: string) => string;
  onMove: (unitId: string, topicId: string, to: number) => void;
  onToggleExam: (topicId: string, onExam: boolean) => void;
  onRename: (topicId: string, name: string) => void;
}) {
  const reduceMotion = useReducedMotion() ?? false;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(0);
  const wide = useWide();
  const topics = campusTopics(course, attempts);
  const next = nextRecommended(topics);
  const progress = campusProgress(topics);
  const selected = topics.find((t) => t.topic.id === selectedId);
  const pct = progress.onExam ? progress.tested / progress.onExam : 0;

  const panel = selected && (
    <TopicPanel
      key={selected.topic.id}
      ct={selected}
      courseId={course.id}
      sources={sourcesFor(selected.topic.id)}
      isNext={next?.topic.id === selected.topic.id}
      reduceMotion={reduceMotion}
      onClose={() => setSelectedId(null)}
      onMove={(to) => onMove(selected.unitId, selected.topic.id, to)}
      onToggleExam={(on) => onToggleExam(selected.topic.id, on)}
      onRename={(name) => onRename(selected.topic.id, name)}
    />
  );

  const select = (id: string) => setSelectedId((cur) => (cur === id ? null : id));

  // Bring a building into view inside the scrolling map (small screens, or zoomed in).
  const scroller = useRef<HTMLDivElement>(null);
  const centerOn = useCallback(
    (id: string | undefined, smooth = true) => {
      const box = scroller.current;
      const el = id ? box?.querySelector(`[data-building="${CSS.escape(id)}"]`) : null;
      if (!box) return;
      const b = box.getBoundingClientRect();
      const r = el?.getBoundingClientRect();
      const left = r ? box.scrollLeft + r.left - b.left - (b.width - r.width) / 2 : (box.scrollWidth - box.clientWidth) / 2;
      const top = r ? box.scrollTop + r.top - b.top - (b.height - r.height) / 2 : 0;
      box.scrollTo({ left, top, behavior: smooth && !reduceMotion ? "smooth" : "auto" });
    },
    [reduceMotion],
  );
  const nextId = next?.topic.id;
  useEffect(() => {
    centerOn(nextId, false);
  }, [nextId, zoom, centerOn]);

  return (
    <section
      aria-label="Your learning journey"
      className="relative overflow-hidden rounded-3xl text-[#ece7f6] shadow-xl"
      style={{ background: `radial-gradient(120% 90% at 50% 20%, #1e2742 0%, ${CAMPUS.night} 60%, #0b0f1c 100%)` }}
    >
      {/* Header: welcome, course progress and the next recommended topic. */}
      <div className="relative z-10 flex flex-wrap items-start justify-between gap-4 p-5 sm:p-6">
        <div className="flex items-center gap-4">
          <svg viewBox="0 0 44 44" className="h-14 w-14 shrink-0" role="img" aria-label={`${progress.tested} of ${progress.onExam} topics tested`}>
            <circle cx={22} cy={22} r={18} fill="none" stroke="#ffffff" strokeOpacity={0.12} strokeWidth={5} />
            <motion.circle
              cx={22}
              cy={22}
              r={18}
              fill="none"
              stroke={CAMPUS.lavender}
              strokeWidth={5}
              strokeLinecap="round"
              transform="rotate(-90 22 22)"
              strokeDasharray={2 * Math.PI * 18}
              initial={reduceMotion ? false : { strokeDashoffset: 2 * Math.PI * 18 }}
              animate={{ strokeDashoffset: 2 * Math.PI * 18 * (1 - pct) }}
              transition={{ duration: 1.2, ease: "easeOut", delay: 0.3 }}
            />
            <text x={22} y={26} textAnchor="middle" fontSize={11} fontWeight={700} fill="#ece7f6" aria-hidden>
              {Math.round(pct * 100)}%
            </text>
          </svg>
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-[#aab0c4]">{course.name}</p>
            <h2 className="text-2xl font-semibold">Your learning journey</h2>
            <p className="mt-1 text-sm text-[#cfd3e2]">
              {progress.tested} of {progress.onExam} topics tested · {progress.mastered} mastered · {progress.available} {progress.available === 1 ? "lesson" : "lessons"} ready
            </p>
          </div>
        </div>

        <div className="w-full rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur sm:w-72" aria-live="polite">
          <p className="mb-1 flex items-center gap-2 text-xs uppercase tracking-wide text-[#b3a4e0]">
            <span aria-hidden>📍</span> Next up
          </p>
          {next ? (
            <>
              <p className="font-semibold">{next.topic.name}</p>
              <p className="mb-3 text-xs text-[#aab0c4]">{next.score === undefined ? "Ready to learn, no Test yet" : `Latest Test ${Math.round(next.score * 100)}%: worth another round`}</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedId(next.topic.id);
                    centerOn(next.topic.id);
                  }}
                  className="min-h-11 flex-1 rounded-xl border border-white/15 px-3 text-sm hover:bg-white/10"
                >
                  Show on map
                </button>
                <Link href={topicHref(course.id, next.topic.id, "watch")} className="flex min-h-11 flex-1 items-center justify-center rounded-xl bg-[#b3a4e0] px-3 text-sm font-semibold text-[#1d1b2e] hover:bg-[#c4b8ea]">
                  Start →
                </Link>
              </div>
            </>
          ) : (
            <p className="text-sm text-[#cfd3e2]">{progress.available ? "Every ready topic is mastered. More lessons are on the way." : "No lessons are ready yet for this course."}</p>
          )}
        </div>
      </div>

      {/* The campus. Scrolls when zoomed or on small screens. */}
      <div className="relative">
        <div ref={scroller} className="max-h-[75vh] overflow-auto px-2 [scrollbar-width:thin]">
          <div style={{ width: `${ZOOMS[zoom] * 100}%`, minWidth: 820 }} className="mx-auto">
            <CampusScene topics={topics} selectedId={selectedId} nextId={next?.topic.id} reduceMotion={reduceMotion} onSelect={select} />
          </div>
        </div>
        <div className="absolute bottom-3 left-3 flex flex-col gap-1">
          <button type="button" aria-label="Zoom in" disabled={zoom === ZOOMS.length - 1} onClick={() => setZoom((z) => Math.min(z + 1, ZOOMS.length - 1))} className="min-h-11 min-w-11 rounded-xl border border-white/15 bg-[#1b2238]/90 text-lg hover:bg-white/10 disabled:opacity-30">
            +
          </button>
          <button type="button" aria-label="Zoom out" disabled={zoom === 0} onClick={() => setZoom((z) => Math.max(z - 1, 0))} className="min-h-11 min-w-11 rounded-xl border border-white/15 bg-[#1b2238]/90 text-lg hover:bg-white/10 disabled:opacity-30">
            −
          </button>
        </div>
        <p className="pointer-events-none absolute bottom-4 right-3 rounded-full bg-black/30 px-3 py-1 text-xs text-[#aab0c4] sm:hidden">Swipe to explore · tap a building</p>

        {wide && (
          <div className="absolute right-5 top-2">
            <AnimatePresence>{panel}</AnimatePresence>
          </div>
        )}
      </div>

      {/* On smaller screens the details card sits under the map instead of over it. */}
      {!wide && (
        <div className="px-4 pb-2">
          <AnimatePresence>{panel}</AnimatePresence>
        </div>
      )}

      {/* Legend. */}
      <ul className="relative z-10 flex flex-wrap gap-x-5 gap-y-2 px-5 pb-5 pt-2 text-xs text-[#cfd3e2] sm:px-6" aria-label="Map legend">
        {LEGEND.map((s) => (
          <li key={s} className="flex items-center gap-1.5" title={STATUS_INFO[s].meaning}>
            <span aria-hidden className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold text-[#1d1b2e]" style={{ background: STATUS_COLOR[s], opacity: s === "skipped" ? 0.55 : 1 }}>
              {STATUS_INFO[s].icon}
            </span>
            <span>
              {STATUS_INFO[s].label} <span className="text-[#8d93a8]">({STATUS_INFO[s].meaning})</span>
            </span>
          </li>
        ))}
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="inline-flex h-4 w-4 rounded-full" style={{ background: CAMPUS.lavender }} />
          Next up
        </li>
      </ul>
    </section>
  );
}
