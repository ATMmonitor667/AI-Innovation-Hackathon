"use client";

import { motion } from "motion/react";
import { useState, type KeyboardEvent } from "react";
import { footprint, lerp, noise, pts, up, type Pt } from "./iso";
import { CAMPUS, STATUS_COLOR } from "./palette";
import { STATUS_INFO, type CampusTopic } from "./topic-state";

type Kind = "hall" | "library" | "tower" | "lab";
const KINDS: Kind[] = ["hall", "library", "tower", "lab"];

/** The same topic always gets the same building, even after reordering. */
function kindOf(id: string): Kind {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) | 0;
  return KINDS[Math.floor(noise(h, 7) * KINDS.length)];
}

const SHAPE: Record<Kind, { a: number; h: number; roof: number }> = {
  hall: { a: 0.8, h: 40, roof: 34 },
  library: { a: 0.8, h: 46, roof: 26 },
  tower: { a: 0.52, h: 74, roof: 36 },
  lab: { a: 0.82, h: 34, roof: 14 },
};

/** Small window rectangles laid on a wall face running from `from` to `to`. */
function windows(from: Pt, to: Pt, cols: number[], floors: number[], fill: string, key: string) {
  return floors.flatMap((y0, fi) =>
    cols.map((t0, ci) => {
      const a = lerp(from, to, t0);
      const b = lerp(from, to, t0 + 0.12);
      return <polygon key={`${key}${fi}-${ci}`} points={pts(up(a, y0), up(b, y0), up(b, y0 + 9), up(a, y0 + 9))} fill={fill} opacity={0.92} />;
    }),
  );
}

const short = (s: string, n = 20) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

export function Building({
  ct,
  at,
  selected,
  isNext,
  appear,
  reduceMotion,
  onSelect,
}: {
  ct: CampusTopic;
  at: Pt;
  selected: boolean;
  isNext: boolean;
  appear: number;
  reduceMotion: boolean;
  onSelect: () => void;
}) {
  const [focused, setFocused] = useState(false);
  const kind = kindOf(ct.topic.id);
  const { a, h, roof } = SHAPE[kind];
  const f = footprint(a);
  const dim = ct.status === "locked" || ct.status === "skipped";
  // Locked buildings keep the warm stone, just quieter: darker windows and a grey roof.
  const wallL = dim ? "#cfc8ba" : CAMPUS.wallLight;
  const wallR = dim ? "#aea696" : CAMPUS.wallShade;
  const roofTint = dim ? "#6d6c70" : CAMPUS.roofs[ct.unitIndex % CAMPUS.roofs.length];
  const glass = dim ? CAMPUS.windowOff : CAMPUS.window;
  const status = STATUS_INFO[ct.status];
  const color = STATUS_COLOR[ct.status];
  const top = up({ x: 0, y: 0 }, h);
  const apex = up(top, roof);
  const markerY = apex.y - (kind === "library" ? 4 : 12);
  const tested = ct.score !== undefined;
  const floors = kind === "tower" ? [10, 28, 46] : kind === "lab" ? [12] : [10, 26];
  const cols = kind === "tower" ? [0.3, 0.58] : [0.14, 0.42, 0.7];

  const label = [
    ct.topic.name,
    `Unit ${ct.unitIndex + 1}: ${ct.unitName}`,
    status.label + (tested ? `, latest Test ${Math.round(ct.score! * 100)}%` : ""),
    isNext ? "Recommended next" : "",
  ]
    .filter(Boolean)
    .join(". ");

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelect();
    }
  };

  const lift = selected ? -7 : 0;

  return (
    <g transform={`translate(${at.x} ${at.y})`} data-building={ct.topic.id}>
      {/* Plaza and status glow stay on the ground. */}
      <polygon points={pts(...Object.values(footprint(a + 0.38)))} fill={CAMPUS.plaza} opacity={dim ? 0.45 : 0.9} />
      {!dim && <ellipse cx={0} cy={4} rx={64} ry={30} fill={color} opacity={selected ? 0.55 : 0.32} filter="url(#campus-glow)" />}
      {ct.status === "mastered" && !reduceMotion && (
        <motion.ellipse cx={0} cy={4} rx={40} ry={20} fill="none" stroke={color} strokeWidth={2} initial={{ scale: 0.6, opacity: 0.9 }} animate={{ scale: 1.8, opacity: 0 }} transition={{ duration: 1.6, delay: 0.6 + appear * 0.06, repeat: 2, repeatDelay: 1.2 }} />
      )}
      {(focused || selected) && <ellipse cx={0} cy={4} rx={70} ry={34} fill="none" stroke={CAMPUS.lavender} strokeWidth={2.5} strokeDasharray={selected ? undefined : "6 5"} />}

      <motion.g
        role="button"
        tabIndex={0}
        aria-label={label}
        aria-pressed={selected}
        onClick={onSelect}
        onKeyDown={onKey}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={{ cursor: "pointer", outline: "none" }}
        opacity={ct.status === "skipped" ? 0.5 : 1}
        initial={reduceMotion ? false : { opacity: 0, y: -28 }}
        animate={{ opacity: ct.status === "skipped" ? 0.5 : 1, y: lift }}
        whileHover={reduceMotion ? undefined : { y: lift - 6 }}
        transition={{ type: "spring", stiffness: 260, damping: 20, delay: reduceMotion ? 0 : appear * 0.06 }}
      >
        <title>{label}</title>
        {/* Soft shadow, walls, then roof. */}
        <polygon points={pts(f.n, f.e, { x: f.s.x + 10, y: f.s.y + 6 }, { x: f.w.x + 10, y: f.w.y + 6 })} fill="#000" opacity={0.16} />
        <polygon points={pts(f.w, f.s, up(f.s, h), up(f.w, h))} fill={wallL} />
        <polygon points={pts(f.s, f.e, up(f.e, h), up(f.s, h))} fill={wallR} />
        <polyline points={pts(up(f.w, h), up(f.s, h), up(f.e, h))} fill="none" stroke={CAMPUS.wallTrim} strokeWidth={1.2} />
        {windows(f.w, f.s, cols, floors, glass, "l")}
        {windows(f.s, f.e, cols, floors, glass, "r")}
        {/* Door on the front-left wall. */}
        <polygon points={pts(lerp(f.w, f.s, 0.56), lerp(f.w, f.s, 0.7), up(lerp(f.w, f.s, 0.7), 14), up(lerp(f.w, f.s, 0.56), 14))} fill={dim ? "#6e675c" : "#7a6650"} />

        {kind === "library" && (
          <>
            {[0.08, 0.3, 0.52, 0.74, 0.94].map((t) => (
              <line key={t} x1={lerp(f.w, f.s, t).x} y1={lerp(f.w, f.s, t).y} x2={lerp(f.w, f.s, t).x} y2={lerp(f.w, f.s, t).y - h} stroke={CAMPUS.wallTrim} strokeWidth={2} opacity={0.7} />
            ))}
          </>
        )}

        {kind === "hall" || kind === "tower" ? (
          <>
            <polygon points={pts(up(f.w, h), up(f.s, h), apex)} fill={roofTint} />
            <polygon points={pts(up(f.s, h), up(f.e, h), apex)} fill={roofTint} style={{ filter: "brightness(0.8)" }} />
            {kind === "tower" && !dim && (
              <>
                <line x1={apex.x} y1={apex.y} x2={apex.x} y2={apex.y - 16} stroke={CAMPUS.wallTrim} strokeWidth={1.5} />
                <polygon points={pts({ x: apex.x, y: apex.y - 16 }, { x: apex.x + 11, y: apex.y - 12.5 }, { x: apex.x, y: apex.y - 9 })} fill={color} />
              </>
            )}
          </>
        ) : (
          <>
            <polygon points={pts(up(f.n, h), up(f.e, h), up(f.s, h), up(f.w, h))} fill={roofTint} />
            {kind === "library" ? (
              <>
                <ellipse cx={top.x} cy={top.y} rx={19} ry={9.5} fill={dim ? "#aea696" : CAMPUS.wallShade} />
                <path d={`M ${top.x - 19} ${top.y} A 19 ${roof} 0 0 1 ${top.x + 19} ${top.y} Z`} fill={dim ? "#cfc8ba" : CAMPUS.wallLight} />
              </>
            ) : (
              <>
                <polygon points={pts(up({ x: -14, y: -2 }, h), up({ x: 2, y: -10 }, h), up({ x: 18, y: -2 }, h), up({ x: 2, y: 6 }, h))} fill={glass} opacity={0.8} />
                <rect x={-30} y={top.y - roof - 6} width={8} height={roof + 6} fill={dim ? "#aea696" : CAMPUS.wallShade} />
              </>
            )}
          </>
        )}

        {/* Status marker floating above the building. */}
        {ct.status !== "skipped" && (
          <motion.g
            animate={isNext && !reduceMotion ? { y: [0, -6, 0] } : undefined}
            transition={isNext ? { duration: 1.8, repeat: Infinity, ease: "easeInOut" } : undefined}
          >
            <g transform={`translate(0 ${markerY - 20}) scale(${isNext ? 1.25 : ct.status === "locked" ? 0.8 : 1})`} opacity={ct.status === "locked" ? 0.75 : 1}>
              <path d="M 0 16 C -5 9 -11 5 -11 -2 A 11 11 0 1 1 11 -2 C 11 5 5 9 0 16 Z" fill={isNext ? CAMPUS.lavender : color} stroke="#ffffff" strokeOpacity={0.55} strokeWidth={1.2} />
              <text x={0} y={2} textAnchor="middle" fontSize={ct.status === "locked" ? 9 : 11} fontWeight={700} fill={ct.status === "locked" || isNext ? "#1d1b2e" : "#2a2a2a"} aria-hidden>
                {isNext && ct.status === "not-started" ? "▶" : status.icon}
              </text>
            </g>
            {isNext && (
              <g transform={`translate(0 ${markerY - 52})`}>
                <rect x={-28} y={-10} width={56} height={17} rx={8.5} fill={CAMPUS.lavenderDeep} />
                <text x={0} y={2.5} textAnchor="middle" fontSize={9.5} fontWeight={600} fill="#fff" aria-hidden>
                  Next up
                </text>
              </g>
            )}
          </motion.g>
        )}
      </motion.g>

    </g>
  );
}

/** Name plate with a small progress bar, drawn in a layer above every building so it's never hidden. */
export function NamePlate({ ct, at, onSelect }: { ct: CampusTopic; at: Pt; onSelect: () => void }) {
  const f = footprint(SHAPE[kindOf(ct.topic.id)].a);
  const status = STATUS_INFO[ct.status];
  const color = STATUS_COLOR[ct.status];
  const tested = ct.score !== undefined;
  return (
    // Mouse shortcut only: the building itself is the keyboard target.
    <g transform={`translate(${at.x} ${at.y + f.s.y + 10})`} aria-hidden opacity={ct.status === "skipped" ? 0.6 : 1} onClick={onSelect} style={{ cursor: "pointer" }}>
      {/* A small pointer up to its own building. */}
      <polygon points="-6,0.5 6,0.5 0,-6" fill="#0d1220" opacity={0.8} />
      <rect x={-72} y={0} width={144} height={38} rx={9} fill="#0d1220" opacity={0.8} />
      <text x={0} y={14.5} textAnchor="middle" fontSize={12} fontWeight={600} fill={CAMPUS.text} style={{ textDecoration: ct.status === "skipped" ? "line-through" : undefined }}>
        {short(ct.topic.name, 21)}
      </text>
      <rect x={-52} y={21} width={104} height={4} rx={2} fill="#ffffff" opacity={0.15} />
      {tested && <rect x={-52} y={21} width={104 * ct.score!} height={4} rx={2} fill={color} />}
      <text x={0} y={34} textAnchor="middle" fontSize={9.5} fill={CAMPUS.textMuted}>
        {`Unit ${ct.unitIndex + 1} · ${status.label}${tested ? ` · ${Math.round(ct.score! * 100)}%` : ""}`}
      </text>
    </g>
  );
}
