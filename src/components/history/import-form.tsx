"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { LOAD_FAILED, attempt } from "@/lib/attempt";
import { Button } from "@/components/ui/button";
import { importSessionsAction, type ImportSummary } from "@/lib/import-actions";
import { FormError } from "@/components/ui/form-message";
import { ArrowRight } from "@/components/ui/icons";

export function ImportForm() {
  const [csv, setCsv] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [addGuests, setAddGuests] = useState(true);
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [done, setDone] = useState<ImportSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function run(dryRun: boolean, text = csv, guests = addGuests) {
    if (!text) return;
    setError(null);
    startTransition(async () => {
      const result = await attempt(
        () => importSessionsAction({ csv: text, addUnknownAsGuests: guests, dryRun }),
        dryRun
          ? LOAD_FAILED
          : "Couldn’t confirm the import finished. Try again: games already imported are skipped.",
      );
      if ("error" in result) {
        setError(result.error);
        return;
      }
      if (dryRun) setSummary(result.summary);
      else {
        setDone(result.summary);
        setSummary(null);
      }
    });
  }

  async function onFile(file: File | undefined) {
    setSummary(null);
    setDone(null);
    if (!file) return;
    const text = await file.text();
    setCsv(text);
    setFileName(file.name);
    run(true, text);
  }

  if (done) {
    return (
      <div className="neon-panel rounded-3xl p-5 space-y-3">
        <p className="font-[family-name:var(--font-display)] text-2xl text-[var(--color-teal)]">
          Imported {done.imported} game{done.imported === 1 ? "" : "s"}
        </p>
        <p className="text-sm text-[var(--color-muted)]">
          {done.newGuests.length > 0 &&
            `Added ${done.newGuests.length} guest${done.newGuests.length === 1 ? "" : "s"}. `}
          {done.newGames.length > 0 &&
            `Added ${done.newGames.length} game${done.newGames.length === 1 ? "" : "s"} to the catalog. `}
          Achievements aren’t awarded for imported games.
        </p>
        <Link href="/history" className="inline-flex min-h-11 items-center font-semibold text-[var(--color-teal)]">
          See history<ArrowRight />
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <label className="block rounded-3xl border border-dashed border-[var(--color-border)] bg-[var(--color-panel)] p-6 text-center cursor-pointer hover:border-[var(--color-teal)]/60 transition focus-within:ring-2 focus-within:ring-[var(--color-teal)] focus-within:ring-offset-2 focus-within:ring-offset-[var(--color-sand)]">
        <span className="block font-semibold">
          {fileName || "Choose a .csv file"}
        </span>
        <span className="block text-sm text-[var(--color-muted)] mt-1">
          Nothing is saved until you confirm.
        </span>
        <input
          type="file"
          accept=".csv,text/csv"
          className="sr-only"
          onChange={(e) => onFile(e.target.files?.[0])}
        />
      </label>

      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="h-5 w-5 shrink-0 accent-[var(--color-teal)]"
          checked={addGuests}
          onChange={(e) => {
            setAddGuests(e.target.checked);
            run(true, csv, e.target.checked);
          }}
        />
        Add players who aren’t in the group as guests
      </label>

      {pending && <p className="text-sm text-[var(--color-muted)]">Checking…</p>}
      <FormError>{error}</FormError>
      {error && csv && !summary && !pending && (
        <Button type="button" variant="secondary" onClick={() => run(true)}>
          Check the file again
        </Button>
      )}

      {summary && (
        <div className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-5 space-y-3 text-sm">
          <p className="font-[family-name:var(--font-display)] text-xl">
            {summary.ready} game{summary.ready === 1 ? "" : "s"} ready to import
          </p>
          <ul className="space-y-1 text-[var(--color-ink-soft)]">
            {summary.duplicates > 0 && (
              <li>{summary.duplicates} already logged (skipped)</li>
            )}
            {summary.newGames.length > 0 && (
              <li>New catalog games: {summary.newGames.join(", ")}</li>
            )}
            {summary.newGuests.length > 0 && (
              <li>New guests: {summary.newGuests.join(", ")}</li>
            )}
          </ul>
          {summary.errors.length > 0 && (
            <div>
              <p className="font-semibold text-[var(--color-amber)]">
                {summary.errors.length} row{summary.errors.length === 1 ? "" : "s"} can’t be imported
              </p>
              <ul className="mt-1 max-h-48 overflow-y-auto space-y-0.5 text-[var(--color-muted)]">
                {summary.errors.map((e, i) => (
                  <li key={`${e.line}-${i}`}>
                    Line {e.line}: {e.message}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <Button
            type="button"
            disabled={pending || summary.ready === 0}
            onClick={() => run(false)}
          >
            {pending ? "Importing…" : `Import ${summary.ready} game${summary.ready === 1 ? "" : "s"}`}
          </Button>
        </div>
      )}
    </div>
  );
}
