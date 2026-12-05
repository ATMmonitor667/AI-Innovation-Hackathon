"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Course, Source } from "@/lib/contracts";
import { saveCourse, saveEdits } from "@/lib/study/store";
import { NO_EDITS } from "@/lib/study/plan";
import { SourceList } from "./SourceList";

export const MY_COURSE_ID = "mine";

/**
 * Upload (F1.1 → F1.2): files and links go to /api/ingest, which reports
 * each source's status; the readable text goes to /api/map. The finished map
 * is kept in this browser only.
 */
export function UploadMaterials() {
  const router = useRouter();
  const [stage, setStage] = useState<"idle" | "reading" | "mapping" | "error">("idle");
  const [sources, setSources] = useState<Source[]>([]);
  const [message, setMessage] = useState("");

  const submit = async (form: FormData) => {
    setStage("reading");
    setMessage("");
    try {
      const ingest = await fetch("/api/ingest", { method: "POST", body: form });
      if (!ingest.ok) throw new Error(ingest.status === 413 ? "Up to 8 files and 10 links at a time." : "The materials couldn't be uploaded.");
      const { sources: read, pages } = (await ingest.json()) as { sources: Source[]; pages: unknown[] };
      setSources(read);
      setStage("mapping");
      const examDate = String(form.get("examDate") ?? "") || undefined;
      const map = await fetch("/api/map", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ courseId: MY_COURSE_ID, sources: read, pages, examDate }),
      });
      const body = (await map.json()) as { course?: Course; mode?: string; message?: string };
      if (!map.ok || !body.course) throw new Error(body.message ?? "The course map couldn't be built.");
      await saveCourse(body.course);
      await saveEdits(MY_COURSE_ID, { ...NO_EDITS, examDate });
      router.push(`/my-course?mode=${body.mode ?? "model"}`);
    } catch (err) {
      setStage("error");
      setMessage((err as Error).message);
    }
  };

  const busy = stage === "reading" || stage === "mapping";
  return (
    <section className="rounded-xl border border-line bg-surface p-6">
      <h2 className="mb-1 text-base font-semibold">Upload your materials</h2>
      <p className="mb-4 text-sm text-muted">Syllabus, notes and problem sets as text PDFs, plus open textbook links. Each one will show Read, Partly read or Couldn&apos;t read.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit(new FormData(e.currentTarget));
        }}
        className="grid gap-3 text-sm"
      >
        <label className="grid gap-1">
          Files (PDF or .txt)
          <input name="files" type="file" multiple accept=".pdf,.txt,application/pdf,text/plain" className="min-h-11" />
        </label>
        <label className="grid gap-1">
          Links, one per line
          <textarea name="links" rows={2} className="rounded-md border border-line p-2" placeholder="https://openstax.org/books/calculus-volume-2/pages/3-1-integration-by-parts" />
        </label>
        <label className="grid w-fit gap-1">
          Exam date (optional)
          <input name="examDate" type="date" className="min-h-11 rounded-md border border-line px-2" />
        </label>
        <button disabled={busy} className="min-h-11 w-fit rounded-md bg-primary px-4 text-white disabled:opacity-60">
          {stage === "reading" ? "Reading your materials…" : stage === "mapping" ? "Building your course map…" : "Build my course map"}
        </button>
      </form>
      {sources.length > 0 && (
        <div className="mt-4">
          <SourceList sources={sources} />
        </div>
      )}
      {message && (
        <p role="alert" className="mt-3 text-sm text-rose-700">
          {message}
        </p>
      )}
    </section>
  );
}
