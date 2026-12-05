import { notFound } from "next/navigation";
import { Shell } from "@/components/ui/Shell";
import { CodeTutorDevPanel } from "@/components/tutor/CodeTutorDevPanel";

/** Development-only check for the heapsort code tutor (ticket R6.1). */
export default function CodeTutorDevPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <Shell>
      <h1 className="mb-1 text-2xl font-semibold">Code tutor</h1>
      <p className="mb-4 text-sm text-muted">
        Scripted test runs stand in for the sandbox. The first failing test is treated like a checked line; typing
        counts as busy.
      </p>
      <CodeTutorDevPanel />
    </Shell>
  );
}
