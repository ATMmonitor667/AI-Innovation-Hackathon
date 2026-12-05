import Link from "next/link";
import { Placeholder, Shell } from "@/components/ui/Shell";
import { COURSES } from "@/lib/content";

export default function Home() {
  return (
    <Shell>
      <h1 className="mb-2 text-4xl font-semibold">Upload your class. Know what to study first.</h1>
      <p className="mb-8 max-w-2xl text-muted">
        Course Cram turns your syllabus, notes and problem sets into a study path: see how a concept works,
        practice it with a tutor that checks every step, then prove you can do it on your own.
      </p>
      <div className="mb-8">
        <Placeholder title="Upload materials (not built yet)">
          <p>Syllabus, slides, notes, problem sets and open textbook links go here. Each source will show Read, Partly read or Couldn&apos;t read.</p>
        </Placeholder>
      </div>
      <h2 className="mb-3 text-lg font-semibold">Sample courses</h2>
      <ul className="grid gap-4 sm:grid-cols-2">
        {Object.values(COURSES).map((c) => (
          <li key={c.id}>
            <Link href={`/courses/${c.id}`} className="block rounded-xl border border-line bg-surface p-5 hover:border-primary">
              <span className="font-semibold">{c.name}</span>
              <span className="mt-1 block text-sm text-muted">{c.units.length} units</span>
            </Link>
          </li>
        ))}
      </ul>
    </Shell>
  );
}
