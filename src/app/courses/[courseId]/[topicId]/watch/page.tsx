import Link from "next/link";
import { notFound } from "next/navigation";
import { LessonPlayer } from "@/components/lesson/LessonPlayer";
import { OutsideLinks } from "@/components/lesson/OutsideLinks";
import { TopicSummaryView } from "@/components/lesson/TopicSummaryView";
import { WarmUp } from "@/components/lesson/WarmUp";
import { Placeholder, Shell } from "@/components/ui/Shell";
import { TopicNav } from "@/components/ui/TopicNav";
import { builtTopics, findTopic } from "@/lib/content";
import { getSampleSummary } from "@/lib/ingest/sample-cached";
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
  const summary = await getSampleSummary(courseId, found.topic.name);

  return (
    <Shell>
      <p className="text-sm text-muted">{found.course.name} / {found.unit.name}</p>
      <h1 className="mb-4 text-3xl font-semibold">{found.topic.name}</h1>
      <TopicNav courseId={courseId} topicId={topicId} active="watch" />
      <div className="grid gap-4" data-subject={isCode ? "code" : "math"}>
        {isIbp && <WarmUp topicId={topicId} />}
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

        {summary && <TopicSummaryView summary={summary.summary} sources={summary.sources} />}
        <OutsideLinks topicId={topicId} topicName={found.topic.name} courseName={found.course.name} />
      </div>
    </Shell>
  );
}
