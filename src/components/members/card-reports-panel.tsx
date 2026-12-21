"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { markCardReportReviewedAction } from "@/lib/card-report-actions";
import { CARD_REPORT_REASONS, isCardReportReason } from "@/lib/card-report";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/form-message";

export type OpenCardReport = {
  id: string;
  memberId: string;
  memberName: string;
  username: string | null;
  reason: string;
  details: string | null;
  createdAt: string;
};

/** Owners only: public card reports nobody has marked as looked at yet. */
export function CardReportsPanel({ reports: initial }: { reports: OpenCardReport[] }) {
  const [reports, setReports] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  if (reports.length === 0) return null;

  return (
    <section
      aria-labelledby="card-reports-heading"
      className="rounded-3xl border border-[var(--color-amber)]/50 bg-[var(--color-panel)] p-5 space-y-4"
    >
      <div>
        <h2 id="card-reports-heading" className="font-[family-name:var(--font-display)] text-2xl">
          Card reports
        </h2>
        <p className="mt-1 text-sm text-[var(--color-muted)]">
          People who viewed a public card sent these. Turn a card off from the
          player’s page if it shouldn’t be public.
        </p>
      </div>
      <FormError>{error}</FormError>
      <ul className="divide-y divide-[var(--color-divider)]">
        {reports.map((report) => (
          <li key={report.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 space-y-1">
              <p className="font-semibold">
                <Link href={`/players/${report.memberId}`} className="hover:text-[var(--color-cyan)]">
                  {report.memberName}
                </Link>{" "}
                <span className="text-sm font-normal text-[var(--color-muted)]">
                  · {isCardReportReason(report.reason) ? CARD_REPORT_REASONS[report.reason] : "Report"} ·{" "}
                  {new Date(report.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                </span>
              </p>
              {report.details && (
                <p className="text-sm text-[var(--color-ink-soft)] break-words">{report.details}</p>
              )}
              {report.username && (
                <Link
                  href={`/u/${report.username}`}
                  className="text-sm text-[var(--color-teal)] underline underline-offset-4"
                >
                  View /u/{report.username}
                </Link>
              )}
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={pendingId === report.id}
              onClick={() => {
                setError(null);
                setPendingId(report.id);
                startTransition(async () => {
                  const result = await markCardReportReviewedAction(report.id);
                  setPendingId(null);
                  if ("error" in result) setError(result.error);
                  else setReports((list) => list.filter((r) => r.id !== report.id));
                });
              }}
            >
              {pendingId === report.id ? "Saving…" : "Mark as looked at"}
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
