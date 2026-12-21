"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

/**
 * "Back" goes to the page the person came from. With no earlier page (a link
 * opened in a new tab), it falls back to `href`.
 */
export function BackLink({
  href,
  children,
  className,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
}) {
  const router = useRouter();
  return (
    <Link
      href={href}
      className={className}
      onClick={(event) => {
        if (window.history.length > 1) {
          event.preventDefault();
          router.back();
        }
      }}
    >
      {children}
    </Link>
  );
}
