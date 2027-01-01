"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/form-message";

/** A join link as a QR code to scan across the table, and a button to send it. */
export function JoinShare({ token, origin }: { token: string; origin: string }) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function share() {
    setError(null);
    const url = `${origin || window.location.origin}/join/${token}`;
    if (navigator.share) {
      try {
        await navigator.share({ url, title: "Join my group on Jogo" });
        return;
      } catch (e) {
        // Closing the share sheet isn't asking for a copy.
        if (e instanceof DOMException && e.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Couldn’t copy the link. It’s on the Members page to copy by hand.");
    }
  }

  return (
    <div className="flex flex-col items-center gap-3 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element -- generated SVG */}
      <img
        src={`/join/${token}/qr.svg`}
        alt="QR code to join this group"
        width={208}
        height={208}
        className="rounded-2xl bg-white p-2"
      />
      <p className="text-sm text-[var(--color-muted)]">
        Friends point their phone’s camera here to join.
      </p>
      <Button type="button" onClick={share}>
        {copied ? "Link copied" : "Share link"}
      </Button>
      <p role="status" className="sr-only">
        {copied ? "Link copied" : ""}
      </p>
      <FormError>{error}</FormError>
    </div>
  );
}
