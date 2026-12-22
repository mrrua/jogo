import type { Metadata } from "next";
import Link from "next/link";
import { AdminNav } from "@/components/admin/admin-nav";
import { countOpenMessages, requireAdmin } from "@/lib/admin";
import { ArrowRight } from "@/components/ui/icons";

export const metadata: Metadata = {
  title: { template: "%s · Admin · Jogo", default: "Admin · Jogo" },
  robots: { index: false, follow: false },
};

/**
 * Site admin area. Every page and action checks for an admin itself too:
 * this layout isn't re-run on every navigation, so it can't be the only check.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const openMessages = await countOpenMessages();
  return (
    <div className="flex-1 bg-[var(--color-sand)]">
      <div className="border-b border-[var(--color-border)] bg-[var(--color-panel)]">
        <div className="mx-auto max-w-6xl space-y-2 px-4 pt-4 pb-2">
          <div className="flex items-center justify-between gap-3 text-sm">
            <p>
              <span className="font-[family-name:var(--font-display)] text-xl">Jogo admin</span>
              <span className="ml-2 hidden text-[var(--color-muted)] sm:inline">{admin.email}</span>
            </p>
            <Link href="/dashboard" className="font-semibold text-[var(--color-teal)]">
              Back to Jogo<ArrowRight />
            </Link>
          </div>
          <AdminNav openMessages={openMessages} />
        </div>
      </div>
      <main className="mx-auto max-w-6xl space-y-8 px-4 py-6 pb-16">{children}</main>
    </div>
  );
}
