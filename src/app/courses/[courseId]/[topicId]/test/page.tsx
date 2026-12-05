import { notFound } from "next/navigation";
import { Placeholder, Shell } from "@/components/ui/Shell";
import { TopicNav } from "@/components/ui/TopicNav";
import { TestRunner } from "@/components/test/TestRunner";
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
    <Shell wide>
      <p className="text-sm text-muted">{found.course.name} / {found.unit.name}</p>
      <h1 className="mb-4 text-3xl font-semibold">{found.topic.name}</h1>
      <TopicNav courseId={courseId} topicId={topicId} active="test" />
      <div className="grid gap-4" data-subject={isCode ? "code" : "math"}>
        {topicId === "integration-by-parts" ? (
          <TestRunner />
        ) : (
          <Placeholder title="Test">
            <p>The heapsort Test isn&apos;t built yet. Practice runs the same checks; a scored, saved Test needs the code tutor (R6.1) merged first.</p>
          </Placeholder>
        )}
      </div>
    </Shell>
  );
}
