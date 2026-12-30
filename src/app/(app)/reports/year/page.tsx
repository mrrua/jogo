import { redirect } from "next/navigation";
import { recapSeasonYear } from "@/lib/year-recap";

/** The year worth opening today: in January, that's last year. */
export default function LatestYearPage() {
  const now = new Date();
  redirect(`/reports/year/${recapSeasonYear(now) ?? now.getFullYear()}`);
}
