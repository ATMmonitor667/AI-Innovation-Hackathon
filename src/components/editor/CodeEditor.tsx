"use client";

import { useRef } from "react";

/**
 * A small Python editor (M5.1): line numbers, Tab indents by 4 spaces, and
 * one highlighted line (the line the heap tracer points at). Every keystroke
 * calls onTyping, so the tutor treats typing as busy.
 */
export function CodeEditor({
  value,
  onChange,
  onTyping,
  highlightLine,
  label = "Your code",
}: {
  value: string;
  onChange: (v: string) => void;
  onTyping?: () => void;
  highlightLine?: number | null;
  label?: string;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);
  const lines = value.split("\n").length;

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== "Tab" || e.shiftKey) return;
    e.preventDefault();
    const el = e.currentTarget;
    const { selectionStart: a, selectionEnd: b } = el;
    const next = value.slice(0, a) + "    " + value.slice(b);
    onChange(next);
    requestAnimationFrame(() => el.setSelectionRange(a + 4, a + 4));
  };

  return (
    <div className="flex overflow-hidden rounded-lg border border-line bg-white font-mono text-sm leading-6">
      <div ref={gutterRef} aria-hidden className="select-none overflow-hidden bg-surface py-2 text-right text-muted">
        {Array.from({ length: lines }, (_, i) => (
          <div key={i} className={`px-2 ${highlightLine === i + 1 ? "bg-amber-200 font-semibold text-ink" : ""}`}>
            {i + 1}
          </div>
        ))}
      </div>
      <textarea
        ref={ref}
        aria-label={label}
        value={value}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        onChange={(e) => {
          onChange(e.target.value);
          onTyping?.();
        }}
        onKeyDown={onKeyDown}
        onScroll={(e) => {
          if (gutterRef.current) gutterRef.current.scrollTop = e.currentTarget.scrollTop;
        }}
        rows={Math.max(18, lines + 1)}
        className="min-h-96 flex-1 resize-y whitespace-pre p-2 outline-none"
      />
    </div>
  );
}
