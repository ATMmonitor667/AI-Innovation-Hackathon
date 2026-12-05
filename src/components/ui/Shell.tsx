import Link from "next/link";
import type { ReactNode } from "react";

export function Shell({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return (
    <div className={`mx-auto flex w-full ${wide ? "max-w-7xl" : "max-w-5xl"} flex-1 flex-col px-6 py-8`}>
      <header className="mb-8 flex items-center justify-between">
        <Link href="/" className="text-lg font-semibold text-ink">
          Course Cram
        </Link>
        <nav className="flex gap-4 text-sm text-muted">
          <Link href="/dashboard">Study plan</Link>
        </nav>
      </header>
      <main className="flex-1">{children}</main>
    </div>
  );
}

export function Placeholder({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-dashed border-line bg-surface p-6">
      <h2 className="mb-2 text-base font-semibold">{title}</h2>
      <div className="space-y-2 text-sm text-muted">{children}</div>
    </section>
  );
}
