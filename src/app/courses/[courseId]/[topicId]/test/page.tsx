import { notFound } from "next/navigation";
import { Placeholder, Shell } from "@/components/ui/Shell";
import { TopicNav } from "@/components/ui/TopicNav";
import { builtTopics, findTopic } from "@/lib/content";

export async function generateStaticParams() {
  return builtTopics();
}

export default async function TestPage({ params }: PageProps<"/courses/[courseId]/[topicId]/test">) {
  const { courseId, topicId } = await params;
  const found = findTopic(courseId, topicId);
  if (!found) notFound();
  const isCode = found.course.subject === "algorithms";

  return (
    <Shell>
      <p className="text-sm text-muted">{found.course.name} / {found.unit.name}</p>
      <h1 className="mb-4 text-3xl font-semibold">{found.topic.name}</h1>
      <TopicNav courseId={courseId} topicId={topicId} active="test" />
      <div className="grid gap-4" data-subject={isCode ? "code" : "math"}>
        <Placeholder title="Test">
          <p>TODO(A/B): fresh questions, tutor and hints off, reading review before submit, rubric scored by the checker.</p>
          <p>Result: score, skills, one-sentence fix, Replay that step, Try one problem, Retake.</p>
        </Placeholder>
      </div>
    </Shell>
  );
}
