"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { Course } from "@/lib/contracts";
import { loadCourse } from "@/lib/study/store";
import { CourseMapView } from "./CourseMapView";
import { MY_COURSE_ID } from "./UploadMaterials";

const NOTES: Record<string, string> = {
  model: "Built by the model from your materials. Every page reference was checked against the page's text; topics with none say so.",
  outline: "Built without a model, from the Unit and Week lines of your syllabus. Page references were found by searching your materials' text.",
};

/** The map built from the student's own uploads, kept in this browser. */
export function MyCourse() {
  const mode = useSearchParams().get("mode") ?? "model";
  const [course, setCourse] = useState<Course | null | undefined>(undefined);

  useEffect(() => {
    loadCourse(MY_COURSE_ID).then((c) => setCourse(c ?? null));
  }, []);

  if (course === undefined) return <p className="text-sm text-muted">Loading your course…</p>;
  if (course === null)
    return (
      <p className="text-sm">
        No course yet. <Link href="/" className="text-primary underline">Upload your materials</Link> first.
      </p>
    );
  return (
    <>
      <h1 className="mb-1 text-3xl font-semibold">{course.name}</h1>
      <p className="mb-6 text-sm text-muted">Your course map. Tap a building to open its topic; switch to List to drag topics into order. Rename topics and mark what isn&apos;t on your exam in either view.</p>
      <CourseMapView base={course} note={NOTES[mode] ?? NOTES.model} />
    </>
  );
}
