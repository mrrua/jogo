import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight } from "@/components/ui/icons";

/** Centered card for the no-login pages reached from emails. */
export function PublicCard({ children }: { children: ReactNode }) {
  return (
    <main className="flex-1 hero-atmosphere relative flex items-center justify-center px-4 py-12">
      <div className="absolute inset-0 arcade-grid opacity-40 pointer-events-none" />
      <div className="relative w-full max-w-md neon-panel rounded-3xl p-6 space-y-5">
        {children}
      </div>
    </main>
  );
}

export function PublicLinkProblem({ title, body }: { title: string; body: string }) {
  return (
    <PublicCard>
      <h1 className="font-[family-name:var(--font-display)] text-3xl">{title}</h1>
      <p className="text-[var(--color-muted)]">{body}</p>
      <Link
        href="/login"
        className="inline-flex min-h-11 items-center text-sm font-semibold text-[var(--color-teal)]"
      >
        Go to Jogo<ArrowRight />
      </Link>
    </PublicCard>
  );
}
