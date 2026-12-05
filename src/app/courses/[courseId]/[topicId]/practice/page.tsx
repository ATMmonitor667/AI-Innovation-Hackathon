import { notFound } from "next/navigation";
import { Placeholder, Shell } from "@/components/ui/Shell";
import { TopicNav } from "@/components/ui/TopicNav";
import { builtTopics, findTopic } from "@/lib/content";

export async function generateStaticParams() {
  return builtTopics();
}

export default async function PracticePage({ params }: PageProps<"/courses/[courseId]/[topicId]/practice">) {
  const { courseId, topicId } = await params;
  const found = findTopic(courseId, topicId);
  if (!found) notFound();
  const isCode = found.course.subject === "algorithms";

  return (
    <Shell>
      <p className="text-sm text-muted">{found.course.name} / {found.unit.name}</p>
      <h1 className="mb-4 text-3xl font-semibold">{found.topic.name}</h1>
      <TopicNav courseId={courseId} topicId={topicId} active="practice" />
      <div className="grid gap-4" data-subject={isCode ? "code" : "math"}>
        <Placeholder title={isCode ? "Code editor" : "Ruled handwriting pad"}>
          <p>{isCode ? "TODO(B/C): editor, Run tests, your heap vs. the correct heap." : "TODO(C): one line per step, per-line reading, confirm or type instead, Check this step."}</p>
        </Placeholder>
        <Placeholder title="Tutor">
          <p>TODO(D): captions and chat on one transcript; the Response Gate decides when the tutor speaks.</p>
        </Placeholder>
      </div>
    </Shell>
  );
}
