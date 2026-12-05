import { notFound } from "next/navigation";
import { Placeholder, Shell } from "@/components/ui/Shell";
import { TopicNav } from "@/components/ui/TopicNav";
import { builtTopics, findTopic } from "@/lib/content";

export async function generateStaticParams() {
  return builtTopics();
}

export default async function WatchPage({ params }: PageProps<"/courses/[courseId]/[topicId]/watch">) {
  const { courseId, topicId } = await params;
  const found = findTopic(courseId, topicId);
  if (!found) notFound();
  const isCode = found.course.subject === "algorithms";

  return (
    <Shell>
      <p className="text-sm text-muted">{found.course.name} / {found.unit.name}</p>
      <h1 className="mb-4 text-3xl font-semibold">{found.topic.name}</h1>
      <TopicNav courseId={courseId} topicId={topicId} active="watch" />
      <div className="grid gap-4" data-subject={isCode ? "code" : "math"}>
        <Placeholder title="Lesson player">
          <p>TODO(C): 4 to 6 narrated beats with captions, pause and replay. Calc II uses the authored template; Algorithms animates a traced run.</p>
        </Placeholder>
        <Placeholder title="Topic summary">
          <p>TODO(A): about 250 words from the student&apos;s own materials, a source on every sentence.</p>
        </Placeholder>
        <Placeholder title="Outside links">
          <p>TODO(A): 3 to 5 links from a real search of trusted open sites, each opened once to confirm it works. Never a URL from model memory.</p>
        </Placeholder>
      </div>
    </Shell>
  );
}
