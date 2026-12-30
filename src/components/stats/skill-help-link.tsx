import Link from "next/link";
import { ArrowRight } from "@/components/ui/icons";

/** To the plain explanation of Skill, wherever its numbers show. */
export function SkillHelpLink() {
  return (
    <Link
      href="/how-it-works#skill"
      // Tall enough to tap without pushing the lines of text apart.
      className="-my-3 inline-block py-3 font-semibold text-[var(--color-teal)]"
    >
      How Skill works<ArrowRight />
    </Link>
  );
}
