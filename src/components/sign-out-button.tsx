"use client";

import { useRouter } from "next/navigation";
import { signOut } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";

export function SignOutButton({
  label = "Sign out",
  href = "/",
  variant = "ghost",
  className,
}: {
  label?: string;
  /** Where to go once signed out. */
  href?: string;
  variant?: "ghost" | "secondary";
  className?: string;
}) {
  const router = useRouter();

  return (
    <Button
      type="button"
      variant={variant}
      className={className}
      onClick={async () => {
        await signOut();
        router.push(href);
        router.refresh();
      }}
    >
      {label}
    </Button>
  );
}
