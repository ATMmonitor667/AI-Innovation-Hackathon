import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CodeWorkspace } from "@/components/editor/CodeWorkspace";
import { PracticeWorkspace } from "@/components/pad/PracticeWorkspace";
import { Placeholder, Shell } from "@/components/ui/Shell";
import { TopicNav } from "@/components/ui/TopicNav";
import { codeProblem } from "@/lib/checker/code/problems";
import { builtTopics, findTopic } from "@/lib/content";

export async function generateStaticParams() {
  return builtTopics();
}

export default async function PracticePage({ params }: PageProps<"/courses/[courseId]/[topicId]/practice">) {
  const { courseId, topicId } = await params;
  const found = findTopic(courseId, topicId);
  if (!found) notFound();
  const code = codeProblem(topicId);
  const sessionId = `practice-${courseId}-${topicId}`;

  return (
    <Shell wide>
      <p className="text-sm text-muted">{found.course.name} / {found.unit.name}</p>
      <h1 className="mb-4 text-3xl font-semibold">{found.topic.name}</h1>
      <TopicNav courseId={courseId} topicId={topicId} active="practice" />
      {code ? (
        <CodeWorkspace sessionId={sessionId} problem={code} />
      ) : topicId === "integration-by-parts" ? (
        <Suspense fallback={<p className="text-sm text-muted">Loading the pad…</p>}>
          <PracticeWorkspace sessionId={sessionId} />
        </Suspense>
      ) : (
        <Placeholder title="Practice">
          <p>Practice is built for integration by parts and heapsort so far.</p>
        </Placeholder>
      )}
    </Shell>
  );
}
