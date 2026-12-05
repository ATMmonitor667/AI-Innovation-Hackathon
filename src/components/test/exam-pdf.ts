import katex from "katex";
import "katex/dist/katex.min.css";
import { TEST_LEVEL_INFO, type Method, type TestLevel } from "@/lib/scoring/ibp-test";

/**
 * Printable PDF of a Test (US Letter), built in the browser.
 *
 * It holds exactly the questions on screen, with space to work and no
 * answers: answers never reach the browser during a Test. Text is drawn as
 * PDF text; each integral is typeset with KaTeX and placed as a sharp image,
 * since PDF fonts can't draw math. A question is never split across pages.
 * jsPDF and html2canvas-pro load only when a PDF is asked for.
 */
export type ExamQuestion =
  | { id: string; kind: "ibp"; role: string; latex: string }
  | { id: string; kind: "which-method"; latex: string; choices: Method[] };

export interface ExamPdfInput {
  topicName: string;
  courseName?: string;
  level: TestLevel;
  questions: ExamQuestion[];
}

const PAGE = { width: 612, height: 792, margin: 50 };
const INK: [number, number, number] = [24, 43, 36];
const MUTED: [number, number, number] = [83, 99, 90];
const RULE: [number, number, number] = [200, 208, 198];
/** CSS px → PDF pt. */
const PX = 0.75;
/** Rows of working space, matching the on-screen pad. */
const workRows = (q: ExamQuestion) => (q.kind === "ibp" ? (q.role === "two-rounds" ? 10 : 8) : 0);
const LINE_GAP = 24;

const METHOD_NAME: Record<Method, string> = { "integration-by-parts": "Integration by parts", "u-substitution": "u-substitution" };

/** Points per question, as the online Test marks them: one per skill on an integration-by-parts question. */
const pointsFor = (q: ExamQuestion) => (q.kind === "ibp" ? 6 : 1);

export function examFileName(topicName: string, level: TestLevel): string {
  const slug = topicName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `${slug || "test"}-test-${level}.pdf`;
}

/** Typesets one integral off-screen and returns it as a PNG with its size in points. */
async function renderMath(latex: string, html2canvas: typeof import("html2canvas-pro").default) {
  const holder = document.createElement("div");
  holder.setAttribute("aria-hidden", "true");
  Object.assign(holder.style, {
    position: "fixed",
    left: "-10000px",
    top: "0",
    padding: "6px 2px",
    background: "#ffffff",
    color: "#182b24",
    fontSize: "26px",
    lineHeight: "1.2",
    display: "inline-block",
    whiteSpace: "nowrap",
  });
  katex.render(latex, holder, { displayMode: false, throwOnError: false, strict: "ignore" });
  document.body.appendChild(holder);
  try {
    await document.fonts?.ready;
    const canvas = await html2canvas(holder, { scale: 3, backgroundColor: "#ffffff", logging: false });
    return { data: canvas.toDataURL("image/png"), width: holder.offsetWidth * PX, height: holder.offsetHeight * PX };
  } finally {
    holder.remove();
  }
}

export async function buildExamPdf(input: ExamPdfInput) {
  const [{ jsPDF }, { default: html2canvas }] = await Promise.all([import("jspdf"), import("html2canvas-pro")]);
  const doc = new jsPDF({ unit: "pt", format: "letter" });
  const { width, height, margin } = PAGE;
  const right = width - margin;
  const bottom = height - margin;
  const level = TEST_LEVEL_INFO[input.level];
  const possible = input.questions.reduce((n, q) => n + pointsFor(q), 0);

  const text = (s: string | string[], x: number, y: number, opts: { size?: number; bold?: boolean; color?: [number, number, number]; align?: "left" | "right" } = {}) => {
    doc.setFont("helvetica", opts.bold ? "bold" : "normal");
    doc.setFontSize(opts.size ?? 11);
    doc.setTextColor(...(opts.color ?? INK));
    doc.text(s, x, y, { align: opts.align ?? "left" });
  };

  // Header
  let y = margin + 8;
  text(`${input.topicName}: Test`, margin, y, { size: 20, bold: true });
  text(`${level.label} level`, right, y, { size: 12, bold: true, align: "right" });
  y += 18;
  const sub = [input.courseName, `${input.questions.length} questions`, `${possible} points`].filter(Boolean).join("  ·  ");
  text(sub, margin, y, { size: 10, color: MUTED });
  y += 30;
  text("Name", margin, y, { size: 10, color: MUTED });
  doc.setDrawColor(...RULE);
  doc.line(margin + 34, y + 2, margin + 290, y + 2);
  text("Date", margin + 310, y, { size: 10, color: MUTED });
  doc.line(margin + 338, y + 2, right, y + 2);
  y += 26;
  const instructions = doc.splitTextToSize(
    "Write one step per line and show your work. Each integration-by-parts question is worth 6 points, one for each step of the method; the method question is worth 1 point. Remember + C on indefinite integrals.",
    right - margin,
  );
  text(instructions, margin, y, { size: 10, color: MUTED });
  y += instructions.length * 13 + 14;

  const maths = await Promise.all(input.questions.map((q) => renderMath(q.latex, html2canvas)));

  input.questions.forEach((q, i) => {
    const math = maths[i];
    const scale = Math.min(1, (right - margin) / math.width);
    const mathH = math.height * scale;
    const body = q.kind === "ibp" ? workRows(q) * LINE_GAP : 3 * LINE_GAP;
    const blockH = 10 + mathH + 8 + body + 14;
    if (y + blockH > bottom) {
      doc.addPage();
      y = margin + 8;
    }

    text(`Question ${i + 1}`, margin, y, { size: 12, bold: true });
    text(q.kind === "which-method" ? "Which method fits this integral? Tick one." : "Evaluate the integral.", margin + 78, y, { size: 11, color: MUTED });
    text(`${pointsFor(q)} ${pointsFor(q) === 1 ? "point" : "points"}`, right, y, { size: 10, color: MUTED, align: "right" });
    y += 10;
    doc.addImage(math.data, "PNG", margin, y, math.width * scale, mathH);
    y += mathH + 8;

    if (q.kind === "ibp") {
      doc.setDrawColor(...RULE);
      for (let r = 1; r <= workRows(q); r++) doc.line(margin, y + r * LINE_GAP, right, y + r * LINE_GAP);
    } else {
      q.choices.forEach((choice, c) => {
        const cy = y + 18 + c * LINE_GAP;
        doc.setDrawColor(...INK);
        doc.rect(margin + 4, cy - 10, 12, 12);
        text(METHOD_NAME[choice], margin + 26, cy, { size: 11 });
      });
    }
    y += body + 22;
  });

  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    text(`${input.topicName}  ·  ${level.label}`, margin, height - 28, { size: 9, color: MUTED });
    text(`Page ${p} of ${pages}`, right, height - 28, { size: 9, color: MUTED, align: "right" });
  }
  return doc;
}

/** Builds the PDF and starts the download. */
export async function downloadExamPdf(input: ExamPdfInput): Promise<void> {
  const doc = await buildExamPdf(input);
  doc.save(examFileName(input.topicName, input.level));
}
