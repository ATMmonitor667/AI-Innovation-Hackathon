import { notFound } from "next/navigation";
import { CourseMapView } from "@/components/map/CourseMapView";
import { Shell } from "@/components/ui/Shell";
import { COURSES } from "@/lib/content";
import { SAMPLE_LINKS } from "@/lib/ingest/sample";
import { getSampleMap } from "@/lib/ingest/sample-cached";

export async function generateStaticParams() {
  return Object.keys(COURSES).map((courseId) => ({ courseId }));
}

export default async function CourseMapPage({ params }: PageProps<"/courses/[courseId]">) {
  const { courseId } = await params;
  const course = await getSampleMap(courseId);
  if (!course) notFound();
  const links = (SAMPLE_LINKS[courseId] ?? []).map((l) => l.url);

  return (
    <Shell wide>
      <h1 className="mb-1 text-3xl font-semibold">{course.name}</h1>
      <p className="mb-6 text-sm text-muted">Course map. Tap a building to open its topic; switch to List to drag topics into order. Rename topics and mark what isn&apos;t on your exam in either view.</p>
      <CourseMapView
        base={course}
        links={links}
        note="Sample course: built from an invented packet of PDFs. Topic list from the sample outline; every source and page reference found in the PDFs' text."
      />
    </Shell>
  );
}
