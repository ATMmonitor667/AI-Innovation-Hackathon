import Link from "next/link";
import { notFound } from "next/navigation";
import { Shell } from "@/components/ui/Shell";
import { COURSES, getCourse } from "@/lib/content";

export async function generateStaticParams() {
  return Object.keys(COURSES).map((courseId) => ({ courseId }));
}

export default async function CourseMapPage({ params }: PageProps<"/courses/[courseId]">) {
  const { courseId } = await params;
  const course = getCourse(courseId);
  if (!course) notFound();

  return (
    <Shell>
      <h1 className="mb-1 text-3xl font-semibold">{course.name}</h1>
      <p className="mb-6 text-sm text-muted">
        Course map. TODO(A): built by the map builder from uploaded materials, with sources on every topic; drag to reorder.
      </p>
      <ol className="space-y-6">
        {course.units.map((unit, i) => (
          <li key={unit.id} className="rounded-xl border border-line bg-surface p-5">
            <h2 className="mb-3 font-semibold">
              {i + 1}. {unit.name}
            </h2>
            <ul className="space-y-2">
              {unit.topics.map((t) => (
                <li key={t.id} className="flex items-center justify-between text-sm">
                  {t.built ? (
                    <Link href={`/courses/${course.id}/${t.id}/watch`} className="text-primary underline">
                      {t.name}
                    </Link>
                  ) : (
                    <span>{t.name}</span>
                  )}
                  <span className="text-muted">{t.built ? "Not started" : "Lesson coming soon"}</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </Shell>
  );
}
