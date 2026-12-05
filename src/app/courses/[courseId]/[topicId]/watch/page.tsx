import Link from "next/link";
import { notFound } from "next/navigation";
import { LessonPlayer } from "@/components/lesson/LessonPlayer";
import { Placeholder, Shell } from "@/components/ui/Shell";
import { TopicNav } from "@/components/ui/TopicNav";
import { builtTopics, findTopic } from "@/lib/content";
import { beatForSkill } from "@/lib/evaluator/feedback";
import { IBP_LESSON, verifyLessonExample } from "@/lib/lesson/ibp-script";
import skills from "@/content/calc2/integration-by-parts/skills.json";

export async function generateStaticParams() {
  return builtTopics();
}

export default async function WatchPage({ params }: PageProps<"/courses/[courseId]/[topicId]/watch">) {
  const { courseId, topicId } = await params;
  const found = findTopic(courseId, topicId);
  if (!found) notFound();
  const isCode = found.course.subject === "algorithms";
  const isIbp = topicId === "integration-by-parts";

  return (
    <Shell>
      <p className="text-sm text-muted">{found.course.name} / {found.unit.name}</p>
      <h1 className="mb-4 text-3xl font-semibold">{found.topic.name}</h1>
      <TopicNav courseId={courseId} topicId={topicId} active="watch" />
      <div className="grid gap-4" data-subject={isCode ? "code" : "math"}>
        {isIbp ? (
          <LessonPlayer beats={IBP_LESSON} verified={verifyLessonExample()} />
        ) : (
          <Placeholder title="Lesson player">
            <p>{isCode ? "TODO(M5.2): the heap animation from a traced run of a correct heapsort." : "Lessons are built for integration by parts only."}</p>
          </Placeholder>
        )}

        {isIbp && (
          <section aria-labelledby="replay-links" className="rounded-xl border border-line bg-white p-5">
            <h2 id="replay-links" className="mb-2 text-base font-semibold">
              Jump to a step
            </h2>
            <ul className="flex flex-wrap gap-2 text-sm">
              {skills.skills.map((s) => (
                <li key={s.id}>
                  <Link href={`#beat-${beatForSkill(s.id)}`} className="flex min-h-11 items-center rounded-md border border-line px-3" data-skill={s.id}>
                    {s.name}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <Placeholder title="Topic summary">
          <p>TODO(F2.2): about 250 words from the student&apos;s own materials, a source on every sentence.</p>
        </Placeholder>
        <Placeholder title="Outside links">
          <p>TODO(F3.1): 3 to 5 links from a real search of trusted open sites, each opened once to confirm it works. Never a URL from model memory.</p>
        </Placeholder>
      </div>
    </Shell>
  );
}
