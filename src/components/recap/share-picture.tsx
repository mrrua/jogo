"use client";

import { useEffect, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/form-message";

type Picture = { file: File; url: string };

/**
 * Makes a picture, shows it, then shares or saves it. Seeing it first tells
 * people whose names are on it, and phones only open the share sheet straight
 * from a tap, so it has to be ready by then.
 */
export function SharePicture({
  src,
  filename,
  label,
  alt,
}: {
  src: string;
  filename: string;
  label: string;
  alt: string;
}) {
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const [picture, setPicture] = useState<Picture | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (picture) return () => URL.revokeObjectURL(picture.url);
  }, [picture]);

  async function load() {
    setError(null);
    setLoading(true);
    try {
      const response = await fetch(src);
      // Signed out, this answers with the sign-in page instead.
      if (!response.ok || !response.headers.get("content-type")?.startsWith("image/")) {
        throw new Error("Not a picture");
      }
      const file = new File([await response.blob()], filename, { type: "image/png" });
      setPicture({ file, url: URL.createObjectURL(file) });
    } catch {
      setError("Couldn’t make the picture. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  async function share(file: File) {
    setError(null);
    try {
      await navigator.share({ files: [file] });
    } catch (e) {
      // Closing the share sheet isn't a problem to report.
      if (e instanceof DOMException && e.name === "AbortError") return;
      setError("Couldn’t open sharing. Save the picture instead.");
    }
  }

  const canShare =
    picture != null &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [picture.file] });

  return (
    <div>
      <Button
        type="button"
        variant="secondary"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          if (!open && !picture && !loading) void load();
          setOpen(!open);
        }}
      >
        {open ? "Close picture" : label}
      </Button>
      <div
        id={panelId}
        hidden={!open}
        className="mt-3 max-w-sm space-y-3 rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4"
      >
        <p role="status" className="text-sm text-[var(--color-muted)]">
          {loading
            ? "Making the picture…"
            : picture
              ? "It shows people’s names, and only goes where you send it."
              : null}
        </p>
        {picture && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- made in the browser */}
            <img
              src={picture.url}
              alt={alt}
              width={1080}
              height={1350}
              className="h-auto w-full rounded-2xl"
            />
            <div className="flex flex-wrap gap-2">
              {canShare && (
                <Button type="button" onClick={() => share(picture.file)}>
                  Share picture
                </Button>
              )}
              <a
                href={picture.url}
                download={filename}
                className="inline-flex h-11 items-center rounded-xl border border-[var(--color-cyan)]/40 px-4 text-sm font-medium hover:border-[var(--color-cyan)]"
              >
                Save picture
              </a>
            </div>
          </>
        )}
        <FormError>{error}</FormError>
        {!picture && !loading && error && (
          <Button type="button" variant="secondary" onClick={load}>
            Try again
          </Button>
        )}
      </div>
    </div>
  );
}
