import { Dashboard } from "@/components/dashboard/Dashboard";
import { Shell } from "@/components/ui/Shell";
import type { Course } from "@/lib/contracts";
import { COURSES } from "@/lib/content";
import { getSampleMap } from "@/lib/ingest/sample-cached";

export default async function DashboardPage() {
  const samples = (await Promise.all(Object.keys(COURSES).map((id) => getSampleMap(id)))).filter((c): c is Course => !!c);
  return (
    <Shell>
      <h1 className="mb-6 text-3xl font-semibold">Study plan</h1>
      <Dashboard samples={samples} />
    </Shell>
  );
}
