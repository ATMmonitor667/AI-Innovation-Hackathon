import { Placeholder, Shell } from "@/components/ui/Shell";

export default function DashboardPage() {
  return (
    <Shell>
      <h1 className="mb-6 text-3xl font-semibold">Study plan</h1>
      <div className="grid gap-4">
        <Placeholder title="Coverage and tested performance">
          <p>TODO(A): coverage (topics assessed of required) shown apart from tested performance, with the question count behind each score.</p>
          <p>One readiness number only when coverage is complete. First attempt kept beside the latest retake.</p>
        </Placeholder>
        <Placeholder title="Daily plan">
          <p>TODO(A): with an exam date, prerequisites first, then topics ordered by weight times (1 minus score).</p>
        </Placeholder>
      </div>
    </Shell>
  );
}
