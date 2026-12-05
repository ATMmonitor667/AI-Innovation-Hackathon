"use client";

import { Tex } from "@/components/pad/Tex";
import type { LanguageId } from "@/lib/i18n/languages";
import { HEAP_START, HEAPSORT_STORY, type HeapVisual } from "@/lib/lesson/stories/heapsort-story";
import type { Localized } from "@/lib/lesson/story";
import styles from "./story.module.css";

/**
 * Pictures for "King of the Hill". The hill (tree) and the line (array) are
 * drawn from the same array. Each number is one token that keeps its key
 * between shots, so a swap slides both tokens to their new places.
 */
const T = (en: string, es: string, fr: string): Localized => ({ en, es, fr });
const WORDS = {
  hill: T("the hill", "la colina", "la colline"),
  line: T("the line", "la fila", "la file"),
  sorted: T("sorted", "ordenado", "trié"),
  children: T("children of position i", "hijos de la posición i", "enfants de la position i"),
  rule: T("bigger than both below", "más grande que los dos de abajo", "plus grand que les deux en dessous"),
  build: T("Build the hill: biggest on top", "Construye la colina: el más grande arriba", "Construis la colline : le plus grand en haut"),
  retire: T("Retire the king to the end, let the new top sink", "Retira al rey al final, deja que la nueva cima baje", "Retire le roi au bout, laisse le nouveau sommet descendre"),
  repeat: T("Repeat until the line is sorted", "Repite hasta que la fila esté ordenada", "Recommence jusqu'à ce que la file soit triée"),
};

const W = 800;
const H = 444;
const R = 28;
const SLOT = 82;
const ROW_Y = 352;

function treePos(i: number) {
  const level = Math.floor(Math.log2(i + 1));
  const first = 2 ** level - 1;
  const slots = 2 ** level;
  return { x: 160 + ((i - first + 0.5) / slots) * 480, y: 52 + level * 92 };
}
const rowX = (i: number, n: number) => W / 2 + (i - (n - 1) / 2) * SLOT;

function Crown({ x, y }: { x: number; y: number }) {
  return (
    <path
      d={`M${x - 20} ${y} l4 -22 l10 12 l6 -16 l6 16 l10 -12 l4 22 z`}
      fill="#facc15"
      stroke="#a16207"
      strokeWidth="2"
      className={styles.token}
      style={{ transformBox: "fill-box" }}
    />
  );
}

function HeapScene({ visual, language }: { visual: Extract<HeapVisual, { kind: "line" | "heap" | "index-map" }>; language: LanguageId }) {
  const array = visual.kind === "index-map" ? HEAP_START : visual.array;
  const n = array.length;
  const lineOnly = visual.kind === "line";
  const heapSize = visual.kind === "heap" ? visual.heapSize : n;
  const focus = new Set(visual.kind === "heap" ? (visual.focus ?? []) : visual.kind === "index-map" ? [1, 3, 4] : []);
  const swapped = new Set(visual.kind === "heap" ? (visual.swapped ?? []) : []);
  const showIndex = visual.kind === "index-map" || (visual.kind === "heap" && visual.showIndex);
  const crown = visual.kind === "heap" && visual.crown;
  const rowY = lineOnly ? H / 2 : ROW_Y;
  // A hill of one is already in place: the whole line is sorted.
  const sortedFrom = heapSize <= 1 ? 0 : heapSize;

  const fill = (i: number) => (i >= sortedFrom ? "#22c55e" : swapped.has(i) ? "#fb923c" : focus.has(i) ? "#d9ef9b" : "#f6f7ef");

  return (
    <div className="relative size-full">
      <svg viewBox={`0 0 ${W} ${H}`} className={styles.heapSvg} aria-hidden="true">
        {!lineOnly && (
          <>
            <text x="24" y="34" fill="#d9ef9b" fontSize="16" fontWeight="700">
              {WORDS.hill[language]}
            </text>
            {array.map((_, i) =>
              [2 * i + 1, 2 * i + 2]
                .filter((c) => c < heapSize && i < heapSize)
                .map((c) => {
                  const a = treePos(i);
                  const b = treePos(c);
                  const hot = focus.has(i) && focus.has(c);
                  return <line key={`e${i}-${c}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={hot ? "#d9ef9b" : "#ffffff4d"} strokeWidth={hot ? 4 : 2.5} />;
                }),
            )}
          </>
        )}
        <text x="24" y={rowY - 44} fill="#d9ef9b" fontSize="16" fontWeight="700">
          {WORDS.line[language]}
        </text>

        {/* The hill: one circle per value, keyed by value so it slides on a swap. */}
        {array.map((v, i) => {
          const inHill = !lineOnly && i < heapSize;
          const p = inHill ? treePos(i) : { x: rowX(i, n), y: rowY };
          return (
            <g key={`t${v}`} className={styles.token} style={{ transform: `translate(${p.x}px, ${p.y}px)`, opacity: inHill ? 1 : 0 }}>
              <circle r={R} fill={fill(i)} stroke={focus.has(i) ? "#d9ef9b" : "#0b1d16"} strokeWidth={focus.has(i) ? 5 : 2} />
              <text textAnchor="middle" dy="8" fontSize="24" fontWeight="800" fill="#132018">
                {v}
              </text>
              {showIndex && (
                <text x={-R - 6} y={-R + 4} textAnchor="end" fontSize="14" fill="#d9ef9b">
                  {i}
                </text>
              )}
            </g>
          );
        })}
        {crown && !lineOnly && <Crown x={treePos(0).x} y={treePos(0).y - R - 4} />}

        {/* The line: the same values as boxes, in array order. */}
        {array.map((v, i) => (
          <g key={`a${v}`} className={styles.token} style={{ transform: `translate(${rowX(i, n)}px, ${rowY}px)` }}>
            <rect x={-SLOT / 2 + 5} y={-28} width={SLOT - 10} height={56} rx="10" fill={fill(i)} stroke={swapped.has(i) ? "#fb923c" : "#0b1d16"} strokeWidth="2" />
            <text textAnchor="middle" dy="8" fontSize="24" fontWeight="800" fill="#132018">
              {v}
            </text>
          </g>
        ))}
        {array.map((_, i) => (
          <text key={`i${i}`} x={rowX(i, n)} y={rowY + 48} textAnchor="middle" fontSize="14" fill="#c9d6c9">
            {i}
          </text>
        ))}
        {sortedFrom < n && (
          <g>
            <line x1={rowX(sortedFrom, n) - SLOT / 2 + 6} y1={rowY + 60} x2={rowX(n - 1, n) + SLOT / 2 - 6} y2={rowY + 60} stroke="#22c55e" strokeWidth="4" />
            <text x={(rowX(sortedFrom, n) + rowX(n - 1, n)) / 2} y={rowY + 80} textAnchor="middle" fontSize="15" fontWeight="700" fill="#86efac">
              {WORDS.sorted[language]} ✓
            </text>
          </g>
        )}
      </svg>
      {visual.kind === "index-map" && (
        <div className={`${styles.formula} ${styles.popOut}`}>
          <span className={styles.label}>{WORDS.children[language]}</span>
          <div className={`${styles.card} mt-2`}>
            <Tex latex="2i+1,\;\; 2i+2" />
          </div>
          <div className={`${styles.card} mt-2`}>
            <Tex latex="i = 1 \;\Rightarrow\; 3,\ 4" />
          </div>
        </div>
      )}
      {visual.kind === "heap" && crown && focus.size === 3 && (
        <div className={`${styles.formula} ${styles.popOut}`}>
          <span className={styles.label}>{WORDS.rule[language]}</span>
        </div>
      )}
    </div>
  );
}

export function HeapStage({ visual, language }: { visual: HeapVisual; language: LanguageId; reduced: boolean }) {
  if (visual.kind === "title") {
    return (
      <div key={`title-${visual.end}`} className={styles.scene}>
        <svg viewBox="0 0 300 150" className="w-72 max-w-[70%]" aria-hidden="true">
          <path d="M10 140 Q150 -10 290 140 Z" fill="#2f5d3f" />
          <path d="M126 50 l5 -26 l12 14 l7 -18 l7 18 l12 -14 l5 26 z" fill="#facc15" stroke="#a16207" strokeWidth="2" className={styles.bob} />
          <circle cx="150" cy="70" r="16" fill="#f6f7ef" />
          <text x="150" y="77" textAnchor="middle" fontSize="18" fontWeight="800" fill="#132018">
            {visual.end ? "n" : "10"}
          </text>
        </svg>
        <p className={styles.bigTitle}>{visual.end ? <Tex latex="O(n \log n)" /> : HEAPSORT_STORY.title[language]}</p>
        {!visual.end && (
          <div className="flex gap-2">
            {HEAP_START.map((v, i) => (
              <span key={v} className={`${styles.card} ${styles.rise} font-bold`} style={{ animationDelay: `${0.3 + i * 0.15}s` }}>
                {v}
              </span>
            ))}
          </div>
        )}
      </div>
    );
  }
  if (visual.kind === "recap") {
    return (
      <div key="recap" className={styles.scene}>
        <div className={styles.recapGrid} style={{ gridTemplateColumns: "1fr" }}>
          {[WORDS.build, WORDS.retire, WORDS.repeat].map((step, i) => (
            <div key={i} className={`${styles.recapCard} ${styles.rise}`} style={{ animationDelay: `${0.2 + i * 0.6}s` }}>
              <span className={styles.recapNum}>{i + 1}</span>
              {step[language]}
            </div>
          ))}
        </div>
      </div>
    );
  }
  return <HeapScene visual={visual} language={language} />;
}
