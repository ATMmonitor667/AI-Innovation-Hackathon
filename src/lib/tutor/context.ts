import type { LanguageId } from "@/lib/i18n/languages";
import type { Line, Verdict } from "@/lib/contracts";
import type { GateDecision } from "./gate";

/**
 * Builds the short text turn sent to the voice model for one permitted reply.
 * The model gets the checker's verdict and vetted hint text, never page images,
 * drafts or every stroke.
 */
export interface TutorContext {
  problemLatex: string;
  confirmedLines: Pick<Line, "row" | "latex">[];
  target?: { line: Pick<Line, "row" | "latex">; verdict: Verdict };
  vettedHint?: string;
  language: LanguageId;
  decision: Extract<GateDecision, { action: "speak" }>;
}

export function buildTutorTurn(ctx: TutorContext): string {
  // TODO(D): finalize wording with real sessions; keep it short.
  const lines = ctx.confirmedLines.map((l) => `${l.row}) ${l.latex}`).join("  ");
  const parts = [
    `problem: ${ctx.problemLatex}`,
    `confirmed lines: ${lines || "none"}`,
    ctx.target
      ? `target line ${ctx.target.line.row}: ${ctx.target.line.latex} | verdict: ${ctx.target.verdict.status} | reason: ${ctx.target.verdict.reasonCode ?? "none"} | skill: ${ctx.target.verdict.skillId ?? "none"}`
      : "",
    `purpose: ${ctx.decision.purpose} | hint level: ${ctx.decision.hintLevel}`,
    ctx.vettedHint ? `vetted hint: ${ctx.vettedHint}` : "",
    `language: ${ctx.language}`,
    "instruction: Reply in two sentences or fewer. Ask at most one question. Never state the corrected line or the final answer.",
  ];
  return parts.filter(Boolean).join("\n");
}
