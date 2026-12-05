import Link from "next/link";

const STAGES = ["watch", "practice", "test"] as const;

export function TopicNav({ courseId, topicId, active }: { courseId: string; topicId: string; active: (typeof STAGES)[number] }) {
  return (
    <nav className="mb-6 flex gap-2 text-sm">
      {STAGES.map((s) => (
        <Link
          key={s}
          href={`/courses/${courseId}/${topicId}/${s}`}
          className={`rounded-lg border px-3 py-1 capitalize ${s === active ? "border-primary bg-primary text-white" : "border-line bg-surface"}`}
        >
          {s}
        </Link>
      ))}
    </nav>
  );
}
