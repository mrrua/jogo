import Link from "next/link";
import { CURRENT_VERSION } from "@/lib/version";

const linkClass =
  "inline-flex min-h-11 items-center hover:text-[var(--color-teal)] hover:underline underline-offset-4";

/**
 * On every page, under everything else. On phones it clears the app's bottom
 * menu (see .site-footer in globals.css).
 */
export function SiteFooter({ isAdmin }: { isAdmin: boolean }) {
  return (
    <footer className="site-footer relative z-10 mt-auto border-t border-[var(--color-border)] bg-[var(--color-sand)] px-4 py-4 text-sm text-[var(--color-muted)]">
      <div className="mx-auto flex max-w-6xl flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <nav aria-label="Site" className="flex flex-wrap items-center gap-x-5">
          <Link href="/releases" className={linkClass}>
            Jogo v{CURRENT_VERSION}
          </Link>
          <Link href="/privacy" className={linkClass}>
            Privacy
          </Link>
          <Link href="/terms" className={linkClass}>
            Terms
          </Link>
          <Link href="/contact" className={linkClass}>
            Contact
          </Link>
          {isAdmin && (
            <Link href="/admin" className={`${linkClass} font-semibold text-[var(--color-cyan)]`}>
              Admin
            </Link>
          )}
        </nav>
        <p>
          Game data and pictures from{" "}
          <a
            href="https://boardgamegeek.com"
            target="_blank"
            rel="noreferrer"
            className="hover:text-[var(--color-teal)] hover:underline underline-offset-4"
          >
            BoardGameGeek
          </a>
          .
        </p>
      </div>
    </footer>
  );
}
